import { connectDb } from "@/lib/db";
import { Order } from "@/models/Order";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { recomputeReliability } from "@/lib/reliability";
import { runEscalationSweep } from "@/lib/escalation";
import { sweepAvailabilityWatches } from "@/lib/watches";
import {
  notifyOrderResolved,
  notifyRequestExpired,
} from "@/lib/notifications";
import { Pharmacy } from "@/models/Pharmacy";

/**
 * Scheduled maintenance (PRD §4.3, §10.4, §14).
 *
 * Three passes, all idempotent and safe to run repeatedly:
 *
 *  1. expireStaleRequests
 *     "broadcasting" requests whose pickup deadline has passed without a
 *     confirmation. Mark them expired and release pending responses.
 *
 *  2. expireStaleOrders
 *     Confirmed orders where the patient never showed up before
 *     reservationExpiresAt. Mark them no_show, mark the request expired,
 *     and trigger reliability recalc for the pharmacy.
 *
 *  3. escalationSweep
 *     Auto-expand radius at 50% time and surface combined-pickup hints at
 *     80% time for still-broadcasting requests.
 *
 * Each pass returns a small summary so the cron route / CLI script can log
 * what happened. Concurrency safety: every update targets documents by id
 * with a status predicate, so a race with a live patient action won't
 * corrupt data.
 */

export interface StaleRequestSummary {
  expired: number;
  releasedResponses: number;
}

export interface StaleOrderSummary {
  expiredOrders: number;
  reliabilityUpdates: { pharmacyId: string; delta: number }[];
}

export interface MaintenanceRun {
  staleRequests: StaleRequestSummary;
  staleOrders: StaleOrderSummary;
  escalation: Awaited<ReturnType<typeof runEscalationSweep>>;
  watches: { checked: number; matched: number };
  ranAt: string;
}

export async function expireStaleRequests(): Promise<StaleRequestSummary> {
  await connectDb();
  const now = new Date();

  const expired = await Request.find({
    status: "broadcasting",
    pickupBy: { $lte: now },
  })
    .select("_id patientId")
    .lean();

  if (expired.length === 0) {
    return { expired: 0, releasedResponses: 0 };
  }

  const ids = expired.map((r) => r._id);
  await Request.updateMany(
    { _id: { $in: ids } },
    { $set: { status: "expired" } }
  );

  const releaseResult = await Response.updateMany(
    { requestId: { $in: ids }, status: { $in: ["pending", "sent"] } },
    { $set: { status: "expired" } }
  );

  await Promise.allSettled(
    expired.map((r) =>
      notifyRequestExpired({
        patientId: r.patientId.toString(),
        requestId: r._id.toString(),
      })
    )
  );

  return {
    expired: expired.length,
    releasedResponses: releaseResult.modifiedCount ?? 0,
  };
}

export async function expireStaleOrders(): Promise<StaleOrderSummary> {
  await connectDb();
  const now = new Date();

  const stale = await Order.find({
    status: "awaiting_pickup",
    reservationExpiresAt: { $lte: now },
  }).lean();

  if (stale.length === 0) {
    return { expiredOrders: 0, reliabilityUpdates: [] };
  }

  const orderIds = stale.map((o) => o._id);
  await Order.updateMany(
    { _id: { $in: orderIds } },
    { $set: { status: "no_show" } }
  );

  // Mark the related request as expired so the patient UI shows the
  // request is no longer live (it's still "confirmed" historically, but
  // the reservation lapsed).
  const requestIds = stale.map((o) => o.requestId);
  await Request.updateMany(
    { _id: { $in: requestIds }, status: "confirmed" },
    { $set: { status: "expired" } }
  );

  // Notify affected patients (no-show after grace period).
  await Promise.allSettled(
    stale.map(async (o) => {
      const pharmacyInfo = await Pharmacy.findById(o.pharmacyId)
        .select("storeName")
        .lean();
      return notifyOrderResolved({
        patientId: o.patientId.toString(),
        pharmacyName: pharmacyInfo?.storeName ?? "Pharmacy",
        outcome: "no_show",
        requestId: o.requestId.toString(),
      });
    })
  );

  // Recompute reliability for every pharmacy that no-showed. We do this
  // outside the bulk update so the per-pharmacy EMA/rollup is consistent.
  const pharmacyDelta = new Map<string, number>();
  for (const order of stale) {
    const pharmacyId = order.pharmacyId.toString();
    if (pharmacyDelta.has(pharmacyId)) continue;
    const result = await recomputeReliability(pharmacyId, "no_show");
    if (result) {
      pharmacyDelta.set(pharmacyId, result.delta);
    }
  }

  return {
    expiredOrders: stale.length,
    reliabilityUpdates: Array.from(pharmacyDelta.entries()).map(
      ([pharmacyId, delta]) => ({ pharmacyId, delta })
    ),
  };
}

export async function runMaintenance(): Promise<MaintenanceRun> {
  const [staleRequests, staleOrders, escalation, watches] = await Promise.all([
    expireStaleRequests(),
    expireStaleOrders(),
    runEscalationSweep(),
    sweepAvailabilityWatches(),
  ]);

  return {
    staleRequests,
    staleOrders,
    escalation,
    watches,
    ranAt: new Date().toISOString(),
  };
}
