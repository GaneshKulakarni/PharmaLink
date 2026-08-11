import { NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Order } from "@/models/Order";
import { Request } from "@/models/Request";
import { getPharmacyForUser } from "@/lib/pharmacy";

/**
 * GET /api/pharmacy/orders
 *
 * Returns this pharmacy's recent orders (active + most recent terminal).
 * Drives the pharmacy's "pickup today" panel — the pharmacist needs to see
 * the active pickup code to verify at the counter, and the recent history
 * to spot repeat mismatches.
 */
export async function GET() {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json({ data: { pharmacy: null, orders: [] } });
    }

    const orders = await Order.find({ pharmacyId: pharmacy._id })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();

    const requestIds = orders.map((o) => o.requestId);
    const requests = await Request.find({ _id: { $in: requestIds } })
      .select("items patientId")
      .lean();
    const requestById = new Map(
      requests.map((r) => [r._id.toString(), r])
    );

    return NextResponse.json({
      data: {
        pharmacy: {
          id: pharmacy._id.toString(),
          storeName: pharmacy.storeName,
          reliabilityScore: pharmacy.reliabilityScore,
          confirmationAccuracy: pharmacy.confirmationAccuracy,
        },
        orders: orders.map((order) => {
          const request = requestById.get(order.requestId.toString());
          return {
            id: order._id.toString(),
            requestId: order.requestId.toString(),
            pickupCode: order.pickupCode,
            status: order.status,
            reservationExpiresAt: order.reservationExpiresAt.toISOString(),
            fulfilledAt: order.fulfilledAt?.toISOString() ?? null,
            createdAt: order.createdAt.toISOString(),
            items: request?.items ?? [],
          };
        }),
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/orders");
  }
}
