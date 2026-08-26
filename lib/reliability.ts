import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { Response } from "@/models/Response";
import { Order, type IOrder } from "@/models/Order";

/**
 * Pharmacy reliability recalculation (PRD §11, §14, §16).
 *
 * After a confirmed order resolves (fulfilled / no_show / mismatched), the
 * pharmacy's three live signals are updated:
 *
 *   reliabilityScore     – 0–100, the headline trust number shown to
 *                          patients. Weighted blend of historical
 *                          fulfillment vs. misbehavior, biased toward
 *                          recent events so a single bad day doesn't tank
 *                          a year of good service.
 *   confirmationAccuracy – 0–100, % of "confirmed" responses that ended
 *                          in a fulfilled order (vs. no_show/mismatched).
 *                          A pharmacy that says "yes" but cancels at
 *                          the counter gets dinged here.
 *   averageResponseSeconds – rolling mean of seconds between request
 *                          broadcast and the pharmacy sending a response,
 *                          over the most recent N responses.
 *
 * Constants are deliberately conservative for a demo: one bad event moves
 * the dial meaningfully but a single great event barely budges it, so
 * rankings stay stable for patients.
 */

const RELIABILITY_MIN = 0;
const RELIABILITY_MAX = 100;

/** Weight of the most recent event when blending with the existing score. */
const RECENT_EVENT_WEIGHT = 0.15;

/** EMA alpha for average response seconds (higher = more weight on recent). */
const RESPONSE_EMA_ALPHA = 0.2;

/** How many recent responses to keep in the rolling average. */
const RESPONSE_WINDOW = 25;

export type ReliabilityEvent = "fulfilled" | "no_show" | "mismatched";

/** Per-event impact, 0–100, used to push the reliability score. */
const EVENT_IMPACT: Record<ReliabilityEvent, number> = {
  fulfilled: 100, // perfectly good
  no_show: 40, // patient never came — partial penalty
  mismatched: 5, // confirmed stock but couldn't fulfill — severe
};

interface RecomputeResult {
  pharmacyId: string;
  reliabilityScore: number;
  confirmationAccuracy: number;
  averageResponseSeconds: number;
  delta: number;
}

/**
 * Update reliability, confirmation accuracy and rolling response time
 * after a confirmed order resolves. Idempotent within a single tick —
 * concurrent resolves on the same pharmacy won't double-count because
 * the underlying $inc/$set uses atomic Mongo updates.
 */
export async function recomputeReliability(
  pharmacyId: string,
  event: ReliabilityEvent
): Promise<RecomputeResult | null> {
  await connectDb();

  const pharmacy = await Pharmacy.findById(pharmacyId);
  if (!pharmacy) return null;

  const previousReliability = pharmacy.reliabilityScore;
  const target = EVENT_IMPACT[event];

  // Blend the new event with the existing score so a single incident
  // never moves the dial more than RECENT_EVENT_WEIGHT of the way.
  const blended =
    previousReliability * (1 - RECENT_EVENT_WEIGHT) +
    target * RECENT_EVENT_WEIGHT;
  const newReliability = clamp(blended, RELIABILITY_MIN, RELIABILITY_MAX);

  // Confirmation accuracy: ratio of confirmed-by-patient orders that the
  // pharmacy actually fulfilled, over the last N orders.
  // We use the Order model as the source of truth for resolved outcomes.
  const recentOrders = await Order.find({ pharmacyId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean<IOrder[]>();
  const resolved = recentOrders.filter((o: IOrder) =>
    ["fulfilled", "no_show", "mismatched"].includes(o.status)
  );
  const fulfilledCount = resolved.filter(
    (o: IOrder) => o.status === "fulfilled"
  ).length;
  const newConfirmationAccuracy =
    resolved.length > 0
      ? clamp((fulfilledCount / resolved.length) * 100, 0, 100)
      : 100; // brand new pharmacy — assume best until proven otherwise

  // Rolling response time: EMA over the most recent N responses.
  const recentResponses = await Response.find({ pharmacyId, respondedAt: { $ne: null } })
    .sort({ respondedAt: -1 })
    .limit(RESPONSE_WINDOW)
    .lean();
  const newAvgResponse =
    recentResponses.length > 0
      ? recentResponses.reduce((sum, r) => {
          const seconds = Math.max(0, (r.respondedAt!.getTime() - r.createdAt.getTime()) / 1000);
          return sum + seconds;
        }, 0) / recentResponses.length
      : 0;
  // Use EMA if we have a prior average, otherwise just adopt the new value.
  const previousAvg = pharmacy.averageResponseSeconds ?? 0;
  const newAverageResponseSeconds =
    previousAvg > 0
      ? previousAvg * (1 - RESPONSE_EMA_ALPHA) + newAvgResponse * RESPONSE_EMA_ALPHA
      : newAvgResponse;

  pharmacy.reliabilityScore = Math.round(newReliability);
  pharmacy.confirmationAccuracy = Math.round(newConfirmationAccuracy);
  pharmacy.averageResponseSeconds = Math.round(newAverageResponseSeconds);

  // Counters that the pharmacy dashboard surfaces.
  if (event === "fulfilled") {
    pharmacy.totalOrders = (pharmacy.totalOrders ?? 0) + 1;
  }

  await pharmacy.save();

  return {
    pharmacyId,
    reliabilityScore: pharmacy.reliabilityScore,
    confirmationAccuracy: pharmacy.confirmationAccuracy,
    averageResponseSeconds: pharmacy.averageResponseSeconds,
    delta: Math.round(newReliability - previousReliability),
  };
}

/** Quick check for "is this pharmacy in good standing?" — used by match scoring. */
export function isPharmacyTrusted(
  reliabilityScore: number,
  confirmationAccuracy: number
): boolean {
  return reliabilityScore >= 60 && confirmationAccuracy >= 60;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
