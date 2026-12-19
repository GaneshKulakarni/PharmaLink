import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Order } from "@/models/Order";
import { Request as MedicineRequest } from "@/models/Request";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { notifyOrderResolved } from "@/lib/notifications";

const cancelSchema = z.object({
  reason: z.string().max(500).optional(),
});

/**
 * POST /api/pharmacy/orders/:orderId/cancel { reason? }
 * Pharmacy cancels a confirmed reservation before pickup (PRD §10.2
 * release condition). Order → cancelled, request → cancelled, patient
 * is notified. The reserved stock is released back to general sale.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { orderId: string } }
) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = cancelSchema.safeParse(body);
  const reason = parsed.success ? parsed.data.reason : undefined;

  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json({ error: "Create your pharmacy profile first." }, { status: 404 });
    }

    const order = await Order.findById(params.orderId);
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (order.pharmacyId.toString() !== pharmacy._id.toString()) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    if (order.status !== "awaiting_pickup") {
      return NextResponse.json(
        { error: `This order is already ${order.status}.` },
        { status: 409 }
      );
    }

    order.status = "cancelled";
    await order.save();

    await MedicineRequest.updateOne(
      { _id: order.requestId, status: "confirmed" },
      { $set: { status: "cancelled" } }
    );

    await notifyOrderResolved({
      patientId: order.patientId.toString(),
      pharmacyName: pharmacy.storeName,
      outcome: "cancelled",
      requestId: order.requestId.toString(),
    }).catch(() => undefined);
    void reason;

    return NextResponse.json({
      data: { orderId: order._id.toString(), status: order.status },
    });
  } catch (err) {
    return serverError(err, "pharmacy/orders/cancel");
  }
}
