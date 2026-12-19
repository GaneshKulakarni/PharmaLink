import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Order } from "@/models/Order";
import { Pharmacy } from "@/models/Pharmacy";
import { recomputeReliability } from "@/lib/reliability";
import { createNotification } from "@/lib/notifications";

const reportSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/),
});

/**
 * POST /api/orders/report { orderId }
 * Patient reports a stock mismatch at pickup (PRD §13 #3): pharmacy said
 * "available" but the medicines weren't there. Marks the order mismatched,
 * dings pharmacy reliability, and notifies the pharmacy owner.
 */
export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order id." }, { status: 400 });
  }

  try {
    await connectDb();
    const order = await Order.findById(parsed.data.orderId);
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (order.patientId.toString() !== user.id) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    if (order.status !== "awaiting_pickup") {
      return NextResponse.json(
        { error: `This order is already ${order.status}.` },
        { status: 409 }
      );
    }

    order.status = "mismatched";
    await order.save();

    const reliability = await recomputeReliability(
      order.pharmacyId.toString(),
      "mismatched"
    );

    const pharmacy = await Pharmacy.findById(order.pharmacyId)
      .select("storeName userId")
      .lean();
    if (pharmacy) {
      await createNotification({
        userId: pharmacy.userId.toString(),
        title: "Stock mismatch reported",
        body: `A patient reported that ${pharmacy.storeName} confirmed medicines that were not available at pickup.`,
        type: "system",
        metadata: { url: "/pharmacy/orders" },
      }).catch(() => undefined);
    }

    return NextResponse.json({
      data: { orderId: order._id.toString(), status: order.status, reliability },
    });
  } catch (err) {
    return serverError(err, "orders/report");
  }
}
