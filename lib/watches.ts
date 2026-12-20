import { connectDb } from "@/lib/db";
import { AvailabilityWatch } from "@/models/AvailabilityWatch";
import { Pharmacy } from "@/models/Pharmacy";
import { User } from "@/models/User";
import { createNotification } from "@/lib/notifications";
import { sendAvailabilityWatchEmail } from "@/lib/email";
import { findVerifiedPharmaciesNear } from "@/lib/geospatial";

export interface WatchCheckResult {
  matchedStoreCount: number;
  bestFulfillmentPercent: number;
  matchedStores: {
    pharmacyId: string;
    storeName: string;
    distanceKm: number;
    fulfillmentPercent: number;
  }[];
  status: "active" | "matched";
}

/**
 * Evaluates a single availability watch against verified pharmacies inside
 * its radius and their saved MongoDB inventory. Creates an in-app notification
 * the first time a 100% match is detected.
 */
export async function checkWatchAvailability(
  watchId: string
): Promise<WatchCheckResult | null> {
  await connectDb();
  const watch = await AvailabilityWatch.findById(watchId);
  if (!watch || watch.status === "cancelled") return null;

  const center = {
    lat: watch.location.coordinates[1],
    lng: watch.location.coordinates[0],
  };

  const nearby = await findVerifiedPharmaciesNear(center, watch.radiusKm);
  if (nearby.length === 0) {
    watch.lastCheckedAt = new Date();
    watch.matchedStoreCount = 0;
    watch.bestFulfillmentPercent = 0;
    await watch.save();
    return {
      matchedStoreCount: 0,
      bestFulfillmentPercent: 0,
      matchedStores: [],
      status: "active",
    };
  }

  const pharmacyDocs = await Pharmacy.find({
    _id: { $in: nearby.map((n) => n.pharmacyId) },
  })
    .select("inventory storeName")
    .lean();
  const invByPharmacy = new Map(
    pharmacyDocs.map((p) => [
      p._id.toString(),
      new Map(
        (p.inventory ?? []).map((inv) => [inv.medicineId.toString(), inv.inStock])
      ),
    ])
  );

  let bestPct = 0;
  const fullMatches: WatchCheckResult["matchedStores"] = [];
  const partialMatches: WatchCheckResult["matchedStores"] = [];

  for (const store of nearby) {
    const stockMap = invByPharmacy.get(store.pharmacyId);
    if (!stockMap) continue;
    let inStockCount = 0;
    for (const item of watch.items) {
      if (stockMap.get(item.medicineId.toString())) inStockCount++;
    }
    const pct =
      watch.items.length > 0
        ? Math.round((inStockCount / watch.items.length) * 100)
        : 0;
    if (pct > bestPct) bestPct = pct;
    const entry = {
      pharmacyId: store.pharmacyId,
      storeName: store.storeName,
      distanceKm: Math.round(store.distanceKm * 10) / 10,
      fulfillmentPercent: pct,
    };
    if (pct === 100) fullMatches.push(entry);
    else if (pct > 0) partialMatches.push(entry);
  }

  const now = new Date();
  const isFullMatch = fullMatches.length > 0;
  watch.lastCheckedAt = now;
  watch.matchedStoreCount = fullMatches.length;
  watch.bestFulfillmentPercent = bestPct;

  if (isFullMatch) {
    watch.status = "matched";
    if (!watch.matchedAt) watch.matchedAt = now;
    if (!watch.notifiedAt) {
      watch.notifiedAt = now;
      const summary = watch.items
        .slice(0, 2)
        .map((i) => i.name)
        .join(", ");
      const url = watch.sourceRequestId
        ? `/dashboard/new?repeat=${watch.sourceRequestId.toString()}`
        : "/dashboard/new";
      const itemSummary = `${summary}${watch.items.length > 2 ? ` +${watch.items.length - 2} more` : ""}`;
      const patient = await User.findById(watch.patientId)
        .select("email")
        .lean();

      await Promise.allSettled([
        createNotification({
          userId: watch.patientId.toString(),
          type: "availability_watch",
          title: `Stock available nearby (${fullMatches.length} store${fullMatches.length === 1 ? "" : "s"})`,
          body: `Verified stores inside ${watch.radiusKm} km now list ${itemSummary} in stock. Tap to repeat your request.`,
          metadata: { url, watchId: watch._id.toString() },
        }),
        ...(patient?.email
          ? [
              sendAvailabilityWatchEmail({
                to: patient.email,
                itemSummary,
                radiusKm: watch.radiusKm,
                matchedStoreCount: fullMatches.length,
                repeatPath: url,
              }),
            ]
          : []),
      ]);
    }
  }

  await watch.save();

  const sortedStores = [...fullMatches, ...partialMatches]
    .sort((a, b) =>
      b.fulfillmentPercent !== a.fulfillmentPercent
        ? b.fulfillmentPercent - a.fulfillmentPercent
        : a.distanceKm - b.distanceKm
    )
    .slice(0, 5);

  return {
    matchedStoreCount: fullMatches.length,
    bestFulfillmentPercent: bestPct,
    matchedStores: sortedStores,
    status: isFullMatch ? "matched" : "active",
  };
}

/** Cron sweep: check active availability watches and notify patients on hits. */
export async function sweepAvailabilityWatches(): Promise<{
  checked: number;
  matched: number;
}> {
  await connectDb();
  const active = await AvailabilityWatch.find({ status: "active" })
    .select("_id")
    .limit(50)
    .lean();

  let matched = 0;
  for (const w of active) {
    const res = await checkWatchAvailability(w._id.toString()).catch(() => null);
    if (res?.status === "matched") matched++;
  }
  return { checked: active.length, matched };
}
