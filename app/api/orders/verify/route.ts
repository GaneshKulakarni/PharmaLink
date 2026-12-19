import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Order } from "@/models/Order";
import { Pharmacy } from "@/models/Pharmacy";
import { Request as MedicineRequest } from "@/models/Request";
import { recomputeReliability } from "@/lib/reliability";
import { notifyOrderResolved } from "@/lib/notifications";

/**
 * POST /api/orders/verify
 * Body: { pickupCode, outcome: "fulfilled" | "mismatched" }
 *
 * Pharmacy-side pickup verification (PRD §10.4). The pharmacist enters the
 * patient's pickup code at the counter and marks the order as either
 * fulfilled (medicines handed over) or mismatched (couldn't actually
 * provide the stock they confirmed). The patient's flow uses the same
 * status vocabulary.
 *
 * Reliability impact (PRD §11):
 *   - fulfilled  → small boost (we already trust this pharmacy)
 *   - mismatched → sharp penalty (they confirmed but couldn't deliver)
 *
 * Note: "no_show" is reserved for the cron sweep — the pharmacy doesn't
 * decide whether the patient showed up, the deadline does.
 */

const verifySchema = z.object({
  pickupCode: z.string().regex(/^\d{4,6}$/, "Invalid pickup code"),
  outcome: z.enum(["fulfilled", "mismatched"]),
});

export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  try {
    await connectDb();

    const pharmacy = await Pharmacy.findOne({ userId: user.id });
    if (!pharmacy) {
      return NextResponse.json(
        { error: "Create your pharmacy profile first." },
        { status: 404 }
      );
    }

    const order = await Order.findOne({
      pharmacyId: pharmacy._id,
      pickupCode: parsed.data.pickupCode,
    });
    if (!order) {
      return NextResponse.json(
        { error: "No order matches that pickup code." },
        { status: 404 }
      );
    }
    if (order.status !== "awaiting_pickup") {
      return NextResponse.json(
        { error: `This order is already ${order.status}.` },
        { status: 409 }
      );
    }

    order.status = parsed.data.outcome;
    if (parsed.data.outcome === "fulfilled") order.fulfilledAt = new Date();
    await order.save();

    // Keep the parent request lifecycle in sync (PRD §8 statuses).
    if (parsed.data.outcome === "fulfilled") {
      await MedicineRequest.updateOne(
        { _id: order.requestId, status: "confirmed" },
        { $set: { status: "fulfilled" } }
      ).catch(() => undefined);
    }

    await notifyOrderResolved({
      patientId: order.patientId.toString(),
      pharmacyName: pharmacy.storeName,
      outcome: parsed.data.outcome,
      requestId: order.requestId.toString(),
    }).catch(() => undefined);

    const reliability = await recomputeReliability(
      pharmacy._id.toString(),
      parsed.data.outcome
    );

    return NextResponse.json({
      data: {
        orderId: order._id.toString(),
        status: order.status,
        reliability,
      },
    });
  } catch (err) {
    return serverError(err, "orders/verify");
  }
}
