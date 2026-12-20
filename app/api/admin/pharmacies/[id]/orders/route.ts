import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { Order } from "@/models/Order";
import { Response as PharmacyResponse } from "@/models/Response";
import { Request as MedicineRequest } from "@/models/Request";

interface RouteContext {
  params: { id: string };
}

/**
 * GET /api/admin/pharmacies/:id/orders
 * Admin drill-down: returns reliability analytics and recent order history
 * for a single pharmacy.
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  if (!/^[0-9a-fA-F]{24}$/.test(params.id)) {
    return NextResponse.json({ error: "Invalid pharmacy id." }, { status: 400 });
  }

  try {
    await connectDb();
    const pharmacy = await Pharmacy.findById(params.id)
      .select(
        "storeName reliabilityScore confirmationAccuracy averageResponseSeconds totalOrders verification.status isVerified"
      )
      .lean();

    if (!pharmacy) {
      return NextResponse.json({ error: "Pharmacy not found." }, { status: 404 });
    }

    const [orders, responses] = await Promise.all([
      Order.find({ pharmacyId: pharmacy._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      PharmacyResponse.find({ pharmacyId: pharmacy._id })
        .select("requestId respondedAt status")
        .lean(),
    ]);

    const reqIds = Array.from(
      new Set([
        ...orders.map((o) => o.requestId.toString()),
        ...responses.map((r) => r.requestId.toString()),
      ])
    );
    const requests = await MedicineRequest.find({ _id: { $in: reqIds } })
      .select("items createdAt")
      .lean();
    const requestById = new Map(requests.map((r) => [r._id.toString(), r]));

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

    const answered = responses.filter((r) => r.respondedAt != null);
    let responseTimeSum = 0;
    let responseTimeCount = 0;
    for (const r of answered) {
      const req = requestById.get(r.requestId.toString());
      if (req && r.respondedAt) {
        responseTimeSum += Math.max(
          0,
          (new Date(r.respondedAt).getTime() - new Date(req.createdAt).getTime()) /
            1000
        );
        responseTimeCount++;
      }
    }

    const avgResponseSeconds =
      responseTimeCount > 0
        ? Math.round(responseTimeSum / responseTimeCount)
        : pharmacy.averageResponseSeconds ?? 0;

    const resolvedForRate = fulfilledCount + mismatchCount;

    return NextResponse.json({
      data: {
        pharmacy: {
          id: pharmacy._id.toString(),
          storeName: pharmacy.storeName,
          reliabilityScore: pharmacy.reliabilityScore ?? 100,
          confirmationAccuracy: pharmacy.confirmationAccuracy ?? 100,
          averageResponseSeconds: avgResponseSeconds,
          totalOrders: Math.max(pharmacy.totalOrders ?? 0, orders.length),
        },
        summary: {
          activeCount,
          fulfilledCount,
          mismatchCount,
          noShowCount,
          cancelledCount,
          fulfillmentRatePercent:
            resolvedForRate > 0
              ? Math.round((fulfilledCount / resolvedForRate) * 100)
              : 100,
          totalResponses: responses.length,
          answeredCount: answered.length,
          responseRatePercent:
            responses.length > 0
              ? Math.round((answered.length / responses.length) * 100)
              : 100,
          avgResponseSeconds,
        },
        orders: orders.map((o) => {
          const req = requestById.get(o.requestId.toString());
          return {
            id: o._id.toString(),
            pickupCode: o.pickupCode,
            status: o.status,
            createdAt: o.createdAt.toISOString(),
            fulfilledAt: o.fulfilledAt?.toISOString() ?? null,
            items: (req?.items ?? []).map((item) => ({
              name: item.name,
              quantity: item.quantity,
            })),
          };
        }),
      },
    });
  } catch (err) {
    return serverError(err, "admin/pharmacies/orders");
  }
}
