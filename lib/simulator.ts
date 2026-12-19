import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { Pharmacy } from "@/models/Pharmacy";

/**
 * Prototype auto-responder for virtual city pharmacies (`isSimulated: true`).
 *
 * Instead of fragile `setTimeout` timers (which vanish on hot-reload or
 * serverless restarts), each virtual pharmacy gets a deterministic response
 * delay between 2.5s and 11s after `request.createdAt`. Whenever a patient
 * polls `GET /api/requests/:id`, any due simulated responses are resolved
 * atomically into MongoDB using the pharmacy's real seeded inventory.
 *
 * Real (non-simulated) pharmacies are NEVER touched by this helper.
 */

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getResponseDelayMs(requestId: string, pharmacyId: string): number {
  const hash = stableHash(`delay:${requestId}:${pharmacyId}`);
  // Staggered organically between 2.5s and 10.5s
  return 2500 + (hash % 8001);
}

export async function advanceSimulatedResponses(
  requestId: string
): Promise<number> {
  await connectDb();

  const request = await Request.findById(requestId).lean();
  if (!request) return 0;
  if (!["broadcasting", "matched"].includes(request.status)) return 0;

  const pendingResponses = await Response.find({
    requestId: request._id,
    status: "pending",
  }).lean();
  if (pendingResponses.length === 0) return 0;

  const pharmacyIds = pendingResponses.map((r) => r.pharmacyId);
  const simulatedPharmacies = await Pharmacy.find({
    _id: { $in: pharmacyIds },
    isSimulated: true,
    "verification.status": "verified",
  })
    .select("inventory reliabilityScore")
    .lean();

  if (simulatedPharmacies.length === 0) return 0;

  const pharmacyById = new Map(
    simulatedPharmacies.map((p) => [p._id.toString(), p])
  );

  const now = Date.now();
  const createdAtMs = request.createdAt.getTime();
  let updatedCount = 0;
  let anyAvailable = false;

  for (const response of pendingResponses) {
    const pid = response.pharmacyId.toString();
    const pharmacy = pharmacyById.get(pid);
    if (!pharmacy) continue;

    const dueAtMs = createdAtMs + getResponseDelayMs(requestId, pid);
    if (now < dueAtMs) continue;

    const stockByMedId = new Map<string, boolean>(
      (pharmacy.inventory ?? []).map((inv) => [
        inv.medicineId.toString(),
        inv.inStock,
      ])
    );

    let totalRequested = 0;
    let totalAvailable = 0;

    const itemsAvailable = request.items.map((item) => {
      const medId = item.medicineId.toString();
      const inInventory = stockByMedId.get(medId);
      // Fallback deterministically if medicine was added after pharmacy seed
      const inStock =
        inInventory !== undefined
          ? inInventory
          : stableHash(`${pid}:${medId}`) % 10 < 7;

      let availableQuantity = 0;
      if (inStock) {
        // Occasionally simulate partial stock when patient asks for > 1
        const partialRoll = stableHash(`qty:${requestId}:${pid}:${medId}`) % 10;
        if (item.quantity > 1 && partialRoll === 0) {
          availableQuantity = Math.max(1, item.quantity - 1);
        } else {
          availableQuantity = item.quantity;
        }
      }

      totalRequested += item.quantity;
      totalAvailable += availableQuantity;

      return {
        medicineId: item.medicineId,
        available: availableQuantity > 0,
        availableQuantity,
      };
    });

    const fulfillmentPercent =
      totalRequested > 0
        ? Math.min(100, Math.round((totalAvailable / totalRequested) * 100))
        : 0;

    // Atomic guard: only resolve if still pending (safe across concurrent polls)
    const result = await Response.updateOne(
      { _id: response._id, status: "pending" },
      {
        $set: {
          itemsAvailable,
          fulfillmentPercent,
          status: "sent",
          respondedAt: new Date(Math.min(now, dueAtMs)),
        },
      }
    );

    if (result.modifiedCount === 1) {
      updatedCount++;
      if (fulfillmentPercent > 0) anyAvailable = true;
    }
  }

  if (anyAvailable && request.status === "broadcasting") {
    await Request.updateOne(
      { _id: request._id, status: "broadcasting" },
      { $set: { status: "matched" } }
    );
  }

  return updatedCount;
}
