import { NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Request as MedicineRequest } from "@/models/Request";
import { Response as PharmacyResponse } from "@/models/Response";
import { Order } from "@/models/Order";
import { Pharmacy } from "@/models/Pharmacy";

/**
 * GET /api/admin/stats — pilot success metrics (PRD §4.2):
 * response rate, full-fulfillment rate, reservation fulfillment rate,
 * mismatch rate, no-response rate, average pharmacy response time.
 */
export async function GET() {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  try {
    await connectDb();

    const [totalRequests, responses, orders, verifiedPharmacies, activeRequests] =
      await Promise.all([
        MedicineRequest.countDocuments(),
        PharmacyResponse.find({})
          .select("requestId status fulfillmentPercent respondedAt createdAt")
          .lean(),
        Order.find({}).select("status").lean(),
        Pharmacy.countDocuments({ "verification.status": "verified" }),
        MedicineRequest.countDocuments({ status: { $in: ["broadcasting", "matched"] } }),
      ]);

    const pct = (num: number, den: number) =>
      den > 0 ? Math.round((num / den) * 1000) / 10 : 0;

    // Requests with at least one real pharmacy answer (sent/confirmed/released-after-sent cannot be distinguished; sent+confirmed cover live answers, released means someone confirmed elsewhere which implies an answer existed).
    const answeredRequestIds = new Set(
      responses
        .filter((r) => ["sent", "confirmed"].includes(r.status))
        .map((r) => r.requestId.toString())
    );
    const respondedRequests = answeredRequestIds.size;

    const fullFulfillmentResponses = responses.filter(
      (r) => r.fulfillmentPercent >= 100 && ["sent", "confirmed"].includes(r.status)
    ).length;
    const answeredResponses = responses.filter((r) =>
      ["sent", "confirmed"].includes(r.status)
    ).length;

    const resolvedOrders = orders.filter((o) =>
      ["fulfilled", "no_show", "mismatched"].includes(o.status)
    );
    const fulfilledOrders = orders.filter((o) => o.status === "fulfilled").length;
    const mismatchedOrders = orders.filter((o) => o.status === "mismatched").length;

    const expiredPending = responses.filter((r) => r.status === "expired").length;

    const responseSeconds = responses
      .filter((r) => r.respondedAt)
      .map(
        (r) =>
          (new Date(r.respondedAt).getTime() - new Date(r.createdAt).getTime()) / 1000
      )
      .filter((s) => s >= 0);
    const avgResponseSeconds =
      responseSeconds.length > 0
        ? Math.round(
            responseSeconds.reduce((sum, s) => sum + s, 0) / responseSeconds.length
          )
        : 0;

    return NextResponse.json({
      data: {
        totalRequests,
        activeRequests,
        verifiedPharmacies,
        respondedRequests,
        responseRatePercent: pct(respondedRequests, totalRequests),
        fullFulfillmentRatePercent: pct(fullFulfillmentResponses, answeredResponses),
        answeredResponses,
        fullFulfillmentResponses,
        totalOrders: orders.length,
        resolvedOrdersCount: resolvedOrders.length,
        fulfilledOrdersCount: fulfilledOrders,
        mismatchedOrdersCount: mismatchedOrders,
        noShowOrdersCount: orders.filter((o) => o.status === "no_show").length,
        totalResponsesCount: responses.length,
        expiredPendingCount: expiredPending,
        reservationFulfillmentRatePercent: pct(fulfilledOrders, resolvedOrders.length),
        mismatchRatePercent: pct(mismatchedOrders, resolvedOrders.length),
        noResponseRatePercent: pct(expiredPending, responses.length),
        averageResponseSeconds: avgResponseSeconds,
      },
    });
  } catch (err) {
    return serverError(err, "admin/stats");
  }
}
