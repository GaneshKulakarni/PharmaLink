import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { User } from "@/models/User";
import { Pharmacy } from "@/models/Pharmacy";
import { Response as PharmacyResponse } from "@/models/Response";
import { Request as MedicineRequest } from "@/models/Request";
import { notifyPharmacyResponse } from "@/lib/notifications";
import { sendSms } from "@/lib/sms";

/**
 * POST /api/sms/inbound — SMS reply fallback (PRD §21, edge case §13 #6).
 *
 * A pharmacy that never opens the app can reply to the "new request" SMS:
 *   1 / ALL   → every medicine available (full quantities)
 *   2 / PART  → partial: in-stock items from the pharmacy inventory,
 *               or the first item if no inventory is maintained
 *   3 / NONE  → nothing available
 * The most recent still-pending broadcast to that pharmacy is answered.
 * Accepts JSON {from, body} or form posts (Twilio-style From/Body).
 * Guarded by SMS_WEBHOOK_SECRET (x-webhook-secret header) when configured.
 */

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export async function POST(req: NextRequest) {
  const secret = process.env.SMS_WEBHOOK_SECRET;
  if (secret) {
    const header =
      req.headers.get("x-webhook-secret") ?? req.headers.get("authorization") ?? "";
    if (header !== secret && header !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let from = "";
  let text = "";
  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as Record<string, unknown>;
      from = String(body.from ?? body.phone ?? body.From ?? "");
      text = String(body.body ?? body.text ?? body.message ?? body.Body ?? "");
    } else {
      const form = await req.formData();
      from = String(form.get("From") ?? form.get("from") ?? "");
      text = String(form.get("Body") ?? form.get("body") ?? "");
    }
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const phone = normalizePhone(from);
  const reply = text.trim().toUpperCase();
  if (!phone || !reply) {
    return NextResponse.json({ error: "Missing phone or message." }, { status: 400 });
  }

  await connectDb();
  const user = await User.findOne({ phone }).select("_id role").lean();
  if (!user || user.role !== "pharmacy") {
    return NextResponse.json({ error: "Unknown pharmacy number." }, { status: 404 });
  }
  const pharmacy = await Pharmacy.findOne({ userId: user._id });
  if (!pharmacy) {
    return NextResponse.json({ error: "No pharmacy profile for this number." }, { status: 404 });
  }

  const pending = await PharmacyResponse.find({
    pharmacyId: pharmacy._id,
    status: "pending",
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  if (pending.length === 0) {
    await sendSms(phone, "PharmaLink: no pending request to answer right now.").catch(() => undefined);
    return NextResponse.json({ data: { ok: true, action: "none_pending" } });
  }

  // Pick the newest pending response whose request is still live.
  let target: (typeof pending)[number] | null = null;
  let requestDoc: {
    patientId: { toString(): string };
    items: { medicineId: { toString(): string }; quantity: number }[];
    status: string;
    pickupBy: Date;
  } | null = null;
  for (const candidate of pending) {
    const reqDoc = await MedicineRequest.findById(candidate.requestId).lean();
    if (
      reqDoc &&
      ["broadcasting", "matched"].includes(reqDoc.status) &&
      new Date(reqDoc.pickupBy).getTime() > Date.now()
    ) {
      target = candidate;
      requestDoc = reqDoc;
      break;
    }
  }
  if (!target || !requestDoc) {
    return NextResponse.json({ data: { ok: true, action: "none_live" } });
  }

  const inventoryIds = new Set(
    (pharmacy.inventory ?? []).filter((i) => i.inStock).map((i) => i.medicineId.toString())
  );

  let action: "all" | "partial" | "none";
  if (/^1\b|ALL|YES|FULL/.test(reply)) action = "all";
  else if (/^3\b|NONE|NO\b|NOT/.test(reply)) action = "none";
  else if (/^2\b|PART/.test(reply)) action = "partial";
  else {
    await sendSms(
      phone,
      "PharmaLink: reply 1=All available, 2=Partial, 3=None to answer the latest request."
    ).catch(() => undefined);
    return NextResponse.json({ data: { ok: true, action: "unrecognized" } });
  }

  let total = 0;
  let availableQtyTotal = 0;
  const itemsAvailable = requestDoc.items.map((item, index) => {
    total += item.quantity;
    let qty = 0;
    if (action === "all") qty = item.quantity;
    else if (action === "partial") {
      qty =
        inventoryIds.size > 0
          ? inventoryIds.has(item.medicineId.toString())
            ? item.quantity
            : 0
          : index === 0
            ? item.quantity
            : 0;
    }
    availableQtyTotal += qty;
    return {
      medicineId: item.medicineId,
      available: qty > 0,
      availableQuantity: qty,
    };
  });
  const fulfillmentPercent =
    total > 0 ? Math.round((availableQtyTotal / total) * 100) : 0;

  const updated = await PharmacyResponse.findOneAndUpdate(
    { _id: target._id, status: "pending" },
    {
      $set: {
        itemsAvailable,
        fulfillmentPercent,
        status: "sent",
        respondedAt: new Date(),
      },
      $inc: { version: 1 },
    },
    { new: true }
  );
  if (!updated) {
    return NextResponse.json({ data: { ok: true, action: "already_answered" } });
  }

  await notifyPharmacyResponse({
    patientId: requestDoc.patientId.toString(),
    pharmacyName: pharmacy.storeName,
    requestId: target.requestId.toString(),
    fulfillmentPercent,
  }).catch(() => undefined);

  await sendSms(
    phone,
    `PharmaLink: response recorded (${fulfillmentPercent}% available). Thank you!`
  ).catch(() => undefined);

  return NextResponse.json({ data: { ok: true, action, fulfillmentPercent } });
}
