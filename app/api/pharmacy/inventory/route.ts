import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { Medicine } from "@/models/Medicine";
import { getPharmacyForUser } from "@/lib/pharmacy";

/**
 * GET   /api/pharmacy/inventory?q=  — catalog medicines with this
 *        pharmacy's saved in-stock flag (default false when unsaved).
 * PATCH /api/pharmacy/inventory { items: [{medicineId, inStock}] }
 *        — upserts saved inventory (PRD §9.3; used as a pre-check hint,
 *        the pharmacy always overrides at response time).
 */

export async function GET(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json({ data: { pharmacy: null, items: [] } });
    }

    const filter = q
      ? {
          $or: [
            { genericName: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
            { brandNames: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
          ],
        }
      : {};
    const medicines = await Medicine.find(filter)
      .sort({ genericName: 1, strength: 1 })
      .limit(100)
      .lean();

    const stockById = new Map(
      (pharmacy.inventory ?? []).map((i) => [i.medicineId.toString(), i.inStock])
    );

    return NextResponse.json({
      data: {
        pharmacy: { id: pharmacy._id.toString(), storeName: pharmacy.storeName },
        items: medicines.map((m) => ({
          medicineId: m._id.toString(),
          genericName: m.genericName,
          brandNames: m.brandNames,
          strength: m.strength,
          requiresRx: m.requiresRx,
          inStock: stockById.get(m._id.toString()) ?? false,
          saved: stockById.has(m._id.toString()),
        })),
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/inventory/list");
  }
}

const patchSchema = z.object({
  items: z
    .array(
      z.object({
        medicineId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        inStock: z.boolean(),
      })
    )
    .min(1)
    .max(100),
});

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid inventory items." },
      { status: 400 }
    );
  }

  try {
    await connectDb();
    const pharmacy = await Pharmacy.findOne({ userId: user.id });
    if (!pharmacy) {
      return NextResponse.json({ error: "Create your pharmacy profile first." }, { status: 404 });
    }

    // Validate medicines exist in the master catalog.
    const ids = [...new Set(parsed.data.items.map((i) => i.medicineId))];
    const found = await Medicine.find({ _id: { $in: ids } }).select("_id").lean();
    const foundIds = new Set(found.map((m) => m._id.toString()));
    for (const item of parsed.data.items) {
      if (!foundIds.has(item.medicineId)) {
        return NextResponse.json(
          { error: `Medicine ${item.medicineId} is not in the catalog.` },
          { status: 422 }
        );
      }
    }

    const inventory = pharmacy.inventory ?? [];
    const indexById = new Map(inventory.map((entry, idx) => [entry.medicineId.toString(), idx]));
    for (const item of parsed.data.items) {
      const existingIdx = indexById.get(item.medicineId);
      if (existingIdx === undefined) {
        inventory.push({
          medicineId: item.medicineId as never,
          inStock: item.inStock,
          lastUpdated: new Date(),
        } as never);
      } else {
        inventory[existingIdx].inStock = item.inStock;
        inventory[existingIdx].lastUpdated = new Date();
      }
    }
    pharmacy.inventory = inventory;
    await pharmacy.save();

    return NextResponse.json({
      data: { updated: parsed.data.items.length, totalSaved: inventory.length },
    });
  } catch (err) {
    return serverError(err, "pharmacy/inventory/update");
  }
}
