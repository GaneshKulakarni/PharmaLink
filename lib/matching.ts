/**
 * Smart pharmacy matching (PRD §11).
 *
 * A pharmacy is never ranked by distance alone. The match score combines:
 *   fulfillment (what % of the request they confirmed)
 *   distance    (closer is better, scaled to a 10 km horizon)
 *   reliability (0–100 pharmacy score, confirmation + fulfillment history)
 *   response speed (faster is better; unresponsive stores score neutral)
 *
 * Weights are configurable, not hardcoded (PRD §11).
 */

export interface MatchWeights {
  fulfillment: number;
  distance: number;
  reliability: number;
  responseTime: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  fulfillment: 0.4,
  distance: 0.2,
  reliability: 0.2,
  responseTime: 0.2,
};

export interface MatchInput {
  fulfillmentPercent: number; // 0–100
  distanceKm: number;
  reliabilityScore: number; // 0–100
  /** Seconds between request creation and this pharmacy's response; null if unanswered. */
  responseSeconds: number | null;
}

const DISTANCE_HORIZON_KM = 10;
/** 15 minutes = a "fast" response; anything slower decays linearly to 0. */
const RESPONSE_FAST_SECONDS = 15 * 60;

export function computeMatchScore(
  input: MatchInput,
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS
): number {
  const fulfillment = clamp01(input.fulfillmentPercent / 100);
  const distance = clamp01(1 - input.distanceKm / DISTANCE_HORIZON_KM);
  const reliability = clamp01(input.reliabilityScore / 100);
  const responseTime =
    input.responseSeconds == null
      ? 0.5
      : clamp01(1 - input.responseSeconds / RESPONSE_FAST_SECONDS);

  const score =
    weights.fulfillment * fulfillment +
    weights.distance * distance +
    weights.reliability * reliability +
    weights.responseTime * responseTime;

  return Math.round(score * 100);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
