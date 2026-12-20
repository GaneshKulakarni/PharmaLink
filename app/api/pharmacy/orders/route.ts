import { NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Order } from "@/models/Order";
import { Request } from "@/models/Request";
import { Response as PharmacyResponse } from "@/models/Response";
import { getPharmacyForUser } from "@/lib/pharmacy";

/**
 * GET /api/pharmacy/orders
 *
 * Returns this pharmacy's recent orders (active + completed + issues) along
 * with server-computed reliability & response analytics.
 */
export async function GET() {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json({
        data: { pharmacy: null, orders: [], analytics: null },
      });
    }

    const [orders, allResponses] = await Promise.all([
      Order.find({ pharmacyId: pharmacy._id })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      PharmacyResponse.find({ pharmacyId: pharmacy._id })
        .select("status respondedAt createdAt requestId")
        .lean(),
    ]);

    const requestIds = orders.map((o) => o.requestId);
    const responseReqIds = allResponses.map((r) => r.requestId);
    const uniqueReqIds = Array.from(
      new Set([...requestIds, ...responseReqIds].map((id) => id.toString()))
    );

    const requests = await Request.find({ _id: { $in: uniqueReqIds } })
      .select("items patientId createdAt")
      .lean();
    const requestById = new Map(
      requests.map((r) => [r._id.toString(), r])
    );

    let activeCount = 0;
    let fulfilledCount = 0;
    let mismatchCount = 0;
    let noShowCount = 0;
    let cancelledCount = 0;

    for (const o of orders) {
      if (o.status === "awaiting_pickup") activeCount++;
      else if (o.status === "fulfilled") fulfilledCount++;
      else if (o.status === "mismatched") mismatchCount++;
      else if (o.status === "no_show") noShowCount++;
      else if (o.status === "cancelled") cancelledCount++;
    }

    const resolvedForRate = fulfilledCount + mismatchCount;
    const fulfillmentRatePercent =
      resolvedForRate > 0
        ? Math.round((fulfilledCount / resolvedForRate) * 100)
        : 100;

    const totalResponses = allResponses.length;
    const answeredResponses = allResponses.filter(
      (r) => r.respondedAt != null
    );
    const responseRatePercent =
      totalResponses > 0
        ? Math.round((answeredResponses.length / totalResponses) * 100)
        : 100;

    let responseTimeSum = 0;
    let responseTimeCount = 0;
    for (const r of answeredResponses) {
      const req = requestById.get(r.requestId.toString());
      if (req && r.respondedAt) {
        const sec = Math.max(
          0,
          (new Date(r.respondedAt).getTime() - new Date(req.createdAt).getTime()) /
            1000
        );
        responseTimeSum += sec;
        responseTimeCount++;
      }
    }
    const avgResponseSeconds =
      responseTimeCount > 0
        ? Math.round(responseTimeSum / responseTimeCount)
        : pharmacy.averageResponseSeconds ?? 0;

    return NextResponse.json({
      data: {
        pharmacy: {
          id: pharmacy._id.toString(),
          storeName: pharmacy.storeName,
          reliabilityScore: pharmacy.reliabilityScore,
          confirmationAccuracy: pharmacy.confirmationAccuracy,
          averageResponseSeconds: avgResponseSeconds,
          totalOrders: Math.max(pharmacy.totalOrders ?? 0, orders.length),
          verificationStatus: pharmacy.verification?.status ?? "registered",
        },
        analytics: {
          activeCount,
          fulfilledCount,
          mismatchCount,
          noShowCount,
          cancelledCount,
          fulfillmentRatePercent,
          totalResponses,
          answeredCount: answeredResponses.length,
          responseRatePercent,
          avgResponseSeconds,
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
            items: (request?.items ?? []).map((item) => ({
              name: item.name,
              quantity: item.quantity,
            })),
          };
        }),
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/orders");
  }
}
