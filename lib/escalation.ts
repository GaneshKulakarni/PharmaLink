import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { Pharmacy } from "@/models/Pharmacy";
import { findVerifiedPharmaciesNear } from "@/lib/geospatial";
import {
  COMBINED_SUGGEST_AT_FRACTION,
  ESCALATION_EXPAND_AT_FRACTION,
  MAX_BROADCAST_RADIUS_KM,
} from "@/lib/constants";
import { notifyEscalation } from "@/lib/notifications";

/**
 * Auto-escalation (PRD §4.3).
 *
 * Two policies run against open "broadcasting" requests:
 *
 *  1. Expand radius at ESCALATION_EXPAND_AT_FRACTION (default 50%) of the
 *     time-to-deadline. If the radius is still less than the maximum, double
 *     it and insert new pending Response documents for newly-eligible
 *     verified pharmacies. Existing pharmacies are NOT re-notified.
 *
 *  2. Combined fulfillment hint at COMBINED_SUGGEST_AT_FRACTION (default 80%).
 *     If no single response can fulfill the request but a small combination
 *     of partial responses can, the hint is stored on the request document
 *     so the patient screen can surface "you can split across 2 stores".
 *
 * Both passes are idempotent — the `escalation` field on the request tracks
 * which steps have already been applied.
 */

export interface ExpansionResult {
  expanded: number;
  newResponses: number;
}

export interface CombinedHint {
  pharmacies: { id: string; storeName: string; fulfillmentPercent: number }[];
  /** Pharmacy IDs that contribute only part of the basket. */
  splitPickup: boolean;
}

export interface EscalationSweep {
  scanned: number;
  expanded: number;
  combinedHints: number;
  details: Array<{
    requestId: string;
    action: "expanded" | "combined" | "skipped" | "error";
    note?: string;
  }>;
}

export async function runEscalationSweep(): Promise<EscalationSweep> {
  await connectDb();
  const now = Date.now();

  const open = await Request.find({
    status: "broadcasting",
    pickupBy: { $gt: new Date(now) },
  }).lean();

  const sweep: EscalationSweep = {
    scanned: open.length,
    expanded: 0,
    combinedHints: 0,
    details: [],
  };

  for (const request of open) {
    try {
      const totalMs = new Date(request.pickupBy).getTime() - new Date(request.createdAt).getTime();
      const elapsedMs = now - new Date(request.createdAt).getTime();
      const fraction = totalMs > 0 ? elapsedMs / totalMs : 1;

      if (
        fraction >= ESCALATION_EXPAND_AT_FRACTION &&
        request.radiusKm < MAX_BROADCAST_RADIUS_KM &&
        !request.escalation?.expandedAt
      ) {
        const result = await expandRadiusIfStale(request._id.toString());
        await notifyEscalation({
          patientId: request.patientId.toString(),
          message: `Still searching… we expanded your radius to ${result.newRadiusKm} km and notified ${result.newResponses} more pharmacies.`,
          requestId: request._id.toString(),
        }).catch(() => undefined);
        sweep.expanded += 1;
        sweep.details.push({
          requestId: request._id.toString(),
          action: "expanded",
          note: `${request.radiusKm}km → ${result.newRadiusKm}km (+${result.newResponses} stores)`,
        });
      } else if (
        fraction >= COMBINED_SUGGEST_AT_FRACTION &&
        !request.escalation?.combinedHintAt
      ) {
        const hint = await suggestCombinedFulfillment(request._id.toString());
        if (hint) {
          await notifyEscalation({
            patientId: request.patientId.toString(),
            message: `No single store has everything — a split pickup across ${hint.pharmacies.length} stores can cover your full list.`,
            requestId: request._id.toString(),
          }).catch(() => undefined);
          sweep.combinedHints += 1;
          sweep.details.push({
            requestId: request._id.toString(),
            action: "combined",
            note: `${hint.pharmacies.length}-store split pickup available`,
          });
        } else {
          sweep.details.push({
            requestId: request._id.toString(),
            action: "skipped",
            note: "no combination covers full basket",
          });
        }
      } else {
        sweep.details.push({
          requestId: request._id.toString(),
          action: "skipped",
        });
      }
    } catch (error) {
      sweep.details.push({
        requestId: request._id.toString(),
        action: "error",
        note: error instanceof Error ? error.message : "unknown",
      });
    }
  }

  return sweep;
}

/**
 * Double the request's radius (capped at MAX_BROADCAST_RADIUS_KM) and
 * create pending Response documents for newly-eligible verified pharmacies.
 * Already-broadcast pharmacies (those with an existing Response on this
 * request) are skipped — they were notified at the smaller radius and we
 * don't want to spam them.
 */
export async function expandRadiusIfStale(
  requestId: string
): Promise<{ newRadiusKm: number; newResponses: number }> {
  await connectDb();
  const request = await Request.findById(requestId);
  if (!request) return { newRadiusKm: 0, newResponses: 0 };

  const newRadius = Math.min(
    MAX_BROADCAST_RADIUS_KM,
    request.radiusKm * 2
  );
  if (newRadius <= request.radiusKm) {
    return { newRadiusKm: request.radiusKm, newResponses: 0 };
  }

  const center = {
    lat: request.location.coordinates[1],
    lng: request.location.coordinates[0],
  };

  // Pharmacies within the new (larger) radius.
  const candidate = await findVerifiedPharmaciesNear(center, newRadius, new Date(request.pickupBy));
  const existing = await Response.find({ requestId: request._id })
    .select("pharmacyId")
    .lean();
  const existingIds = new Set(existing.map((r) => r.pharmacyId.toString()));

  const newlyEligible = candidate.filter(
    (p) => !existingIds.has(p.pharmacyId)
  );

  if (newlyEligible.length > 0) {
    await Response.insertMany(
      newlyEligible.map((pharmacy) => ({
        requestId: request._id,
        pharmacyId: pharmacy.pharmacyId,
        itemsAvailable: request.items.map((item) => ({
          medicineId: item.medicineId,
          available: false,
        })),
        fulfillmentPercent: 0,
        status: "pending",
        respondedAt: null,
      }))
    );
  }

  request.radiusKm = newRadius;
  request.escalation = {
    ...(request.escalation ?? {}),
    expandedAt: new Date(),
    expandedToKm: newRadius,
  };
  await request.save();

  return { newRadiusKm: newRadius, newResponses: newlyEligible.length };
}

interface IRequestItemLite {
  medicineId: { toString(): string };
}

/**
 * Greedy set cover: find the smallest combination of pharmacy responses
 * whose available items together cover 100% of the requested medicines.
 * Only considers responses that have already been sent (the patient can't
 * wait any longer at this point). Returns null if no combination covers
 * the full basket.
 */
export async function suggestCombinedFulfillment(
  requestId: string
): Promise<CombinedHint | null> {
  await connectDb();
  const request = await Request.findById(requestId).lean();
  if (!request) return null;

  const responses = await Response.find({
    requestId: request._id,
    status: "sent",
  }).lean();
  if (responses.length === 0) return null;

  // Pull pharmacy names for the hint UI.
  const pharmacyIds = responses.map((r) => r.pharmacyId);
  const pharmacies = await Pharmacy.find({ _id: { $in: pharmacyIds } })
    .select("storeName")
    .lean();
  const nameById = new Map(pharmacies.map((p) => [p._id.toString(), p.storeName]));

  const requestedMedicines = new Set(
    request.items.map((i) => (i as IRequestItemLite).medicineId.toString())
  );

  // Greedy: pick the response with most new coverage each step until the
  // basket is fully covered. This is an approximation of set cover (which
  // is NP-hard) but is optimal enough for the small N (≤10) of nearby
  // pharmacies in our MVP.
  const chosen: typeof responses = [];
  const covered = new Set<string>();
  const pool = [...responses].sort(
    (a, b) => b.fulfillmentPercent - a.fulfillmentPercent
  );

  while (covered.size < requestedMedicines.size && pool.length > 0) {
    let bestIndex = -1;
    let bestNew = 0;
    pool.forEach((response, index) => {
      const available = new Set(
        response.itemsAvailable
          .filter((i) => i.available)
          .map((i) => i.medicineId.toString())
      );
      let newlyCovered = 0;
      available.forEach((id) => {
        if (requestedMedicines.has(id) && !covered.has(id)) newlyCovered += 1;
      });
      if (newlyCovered > bestNew) {
        bestNew = newlyCovered;
        bestIndex = index;
      }
    });

    if (bestIndex === -1) break; // no remaining response adds new coverage
    const picked = pool.splice(bestIndex, 1)[0];
    const available = new Set(
      picked.itemsAvailable
        .filter((i) => i.available)
        .map((i) => i.medicineId.toString())
    );
    available.forEach((id) => {
      if (requestedMedicines.has(id)) covered.add(id);
    });
    chosen.push(picked);
  }

  if (covered.size < requestedMedicines.size) return null;
  if (chosen.length < 2) return null; // single-pharmacy full fill — no hint needed

  // Persist on the request so the patient screen can read it without
  // recomputing.
  await Request.updateOne(
    { _id: request._id },
    {
      $set: {
        "escalation.combinedHintAt": new Date(),
        "escalation.combinedHint": {
          pharmacyIds: chosen.map((c) => c.pharmacyId.toString()),
        },
      },
    }
  );

  return {
    pharmacies: chosen.map((c) => ({
      id: c.pharmacyId.toString(),
      storeName: nameById.get(c.pharmacyId.toString()) ?? "Pharmacy",
      fulfillmentPercent: c.fulfillmentPercent,
    })),
    splitPickup: chosen.length > 1,
  };
}
