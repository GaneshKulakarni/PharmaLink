import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Response } from "@/models/Response";
import { Request } from "@/models/Request";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifyPharmacyResponse } from "@/lib/notifications";

/**
 * POST /api/pharmacy/responses/:requestId
 * Body: { items: [{ medicineId, available, availableQuantity? }] }
 *
 * Pharmacy answers a broadcast request item-by-item (PRD §9.4):
 * available / partial / not available per medicine. `availableQuantity`
 * expresses partial availability (units actually confirmable, capped at
 * the requested quantity). Fulfillment % is quantity-weighted, and the
 * response is stamped with respondedAt — availability is time-bound (§10.1).
 */

const responseItemSchema = z.object({
  medicineId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  available: z.boolean(),
  availableQuantity: z.number().int().min(0).max(100).optional(),
});

const submitResponseSchema = z.object({
  items: z.array(responseItemSchema).min(1).max(25),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { requestId: string } }
) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  const rate = checkRateLimit(`pharmacy-response:${user.id}`, 30, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "You're responding too quickly. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = submitResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json(
        { error: "Create your pharmacy profile first." },
        { status: 404 }
      );
    }
    if (
      pharmacy.verification.status !== "verified" &&
      !pharmacy.isVerified
    ) {
      return NextResponse.json(
        { error: "Your pharmacy must be verified before responding." },
        { status: 403 }
      );
    }

    const request = await Request.findById(params.requestId).lean();
    if (!request) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    if (!["broadcasting", "matched"].includes(request.status)) {
      return NextResponse.json(
        { error: "This request is no longer open." },
        { status: 409 }
      );
    }
    if (new Date(request.pickupBy).getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "This request has passed its pickup deadline." },
        { status: 410 }
      );
    }

    // Submitted items must cover exactly the request's medicines.
    const requestedMedicineIds = new Set(
      request.items.map((item) => item.medicineId.toString())
    );
    const submitted = new Set(
      parsed.data.items.map((item) => item.medicineId)
    );
    if (
      submitted.size !== requestedMedicineIds.size ||
      requestedMedicineIds.size === 0
    ) {
      return NextResponse.json(
        { error: "Response must cover every requested medicine." },
        { status: 422 }
      );
    }
    for (const medicineId of submitted) {
      if (!requestedMedicineIds.has(medicineId)) {
        return NextResponse.json(
          { error: "Response contains a medicine not in the request." },
          { status: 422 }
        );
      }
    }

    const quantityByMedicine = new Map(
      request.items.map((item) => [item.medicineId.toString(), item.quantity])
    );
    const availableById = new Map(
      parsed.data.items.map((item) => [item.medicineId, item])
    );

    // Normalise partial quantities: unavailable → 0, available without an
    // explicit quantity → full requested amount, capped at requested.
    const normalizedItems = parsed.data.items.map((item) => {
      const requestedQty = quantityByMedicine.get(item.medicineId) ?? 0;
      const qty = !item.available
        ? 0
        : Math.min(item.availableQuantity ?? requestedQty, requestedQty);
      return {
        medicineId: item.medicineId,
        available: qty > 0,
        availableQuantity: qty,
      };
    });
    void availableById;

    let availableQuantity = 0;
    let totalQuantity = 0;
    for (const [medicineId, quantity] of quantityByMedicine) {
      totalQuantity += quantity;
      const entry = normalizedItems.find((i) => i.medicineId === medicineId);
      availableQuantity += entry?.availableQuantity ?? 0;
    }
    const fulfillmentPercent =
      totalQuantity > 0
        ? Math.round((availableQuantity / totalQuantity) * 100)
        : 0;

    // Atomic update: a response can only be submitted once (pending→sent).
    // A pharmacy may revise while still "sent" (before patient confirms).
    const submittedResponse = await Response.findOneAndUpdate(
      {
        requestId: request._id,
        pharmacyId: pharmacy._id,
        status: { $in: ["pending", "sent"] },
      },
      {
        $set: {
          itemsAvailable: normalizedItems,
          fulfillmentPercent,
          status: "sent",
          respondedAt: new Date(),
        },
        $inc: { version: 1 },
      },
      { new: true }
    );

    if (!submittedResponse) {
      return NextResponse.json(
        { error: "This request is no longer available to answer." },
        { status: 409 }
      );
    }

    // Notify the patient (in-app + push best-effort; never blocks response).
    await notifyPharmacyResponse({
      patientId: request.patientId.toString(),
      pharmacyName: pharmacy.storeName,
      requestId: request._id.toString(),
      fulfillmentPercent,
    }).catch(() => undefined);

    return NextResponse.json({
      data: {
        id: submittedResponse._id.toString(),
        status: submittedResponse.status,
        fulfillmentPercent: submittedResponse.fulfillmentPercent,
        respondedAt: submittedResponse.respondedAt?.toISOString() ?? null,
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/responses");
  }
}
