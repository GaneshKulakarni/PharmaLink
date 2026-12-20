import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { Medicine } from "@/models/Medicine";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { SCHEDULE_CLASSES } from "@/lib/constants";

/**
 * GET    /api/pharmacy/inventory?q=&filter=all|saved|in_stock|out_of_stock
 *        — catalog medicines merged with this pharmacy's saved stock & quantity.
 * PATCH  /api/pharmacy/inventory { items: [{ medicineId, inStock?, quantity? }] }
 *        — upsert stock status and unit quantities.
 * POST   /api/pharmacy/inventory { genericName, strength, brandNames?, requiresRx?, scheduleClass?, quantity? }
 *        — add a new medicine (or reuse matching catalog item) directly into the pharmacy's stock.
 * DELETE /api/pharmacy/inventory?medicineId=...
 *        — remove a medicine from the pharmacy's saved inventory list.
 */

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const filterMode = (req.nextUrl.searchParams.get("filter") ?? "all").trim();

  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json({ data: { pharmacy: null, items: [], summary: null } });
    }

    const inventoryEntries = pharmacy.inventory ?? [];
    const savedById = new Map(
      inventoryEntries.map((entry) => [
        entry.medicineId.toString(),
        {
          inStock: entry.inStock,
          quantity:
            typeof entry.quantity === "number"
              ? entry.quantity
              : entry.inStock
                ? 10
                : 0,
          lastUpdated: entry.lastUpdated,
        },
      ])
    );

    const mongoFilter: Record<string, unknown> = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      mongoFilter.$or = [{ genericName: rx }, { brandNames: rx }, { strength: rx }];
    }
    if (filterMode === "saved" || filterMode === "in_stock" || filterMode === "out_of_stock") {
      const matchingIds = [...savedById.entries()]
        .filter(([, val]) => {
          if (filterMode === "in_stock") return val.inStock && val.quantity > 0;
          if (filterMode === "out_of_stock") return !val.inStock || val.quantity === 0;
          return true;
        })
        .map(([id]) => id);
      mongoFilter._id = { $in: matchingIds };
    }

    const medicines = await Medicine.find(mongoFilter)
      .sort({ genericName: 1, strength: 1 })
      .limit(150)
      .lean();

    let inStockCount = 0;
    let totalUnits = 0;
    for (const val of savedById.values()) {
      if (val.inStock && val.quantity > 0) inStockCount += 1;
      totalUnits += val.quantity;
    }

    return NextResponse.json({
      data: {
        pharmacy: { id: pharmacy._id.toString(), storeName: pharmacy.storeName },
        summary: {
          savedCount: savedById.size,
          inStockCount,
          totalUnits,
        },
        items: medicines.map((m) => {
          const entry = savedById.get(m._id.toString());
          return {
            medicineId: m._id.toString(),
            genericName: m.genericName,
            brandNames: m.brandNames,
            strength: m.strength,
            requiresRx: m.requiresRx,
            scheduleClass: m.scheduleClass ?? "OTC",
            inStock: entry ? entry.inStock : false,
            quantity: entry ? entry.quantity : 0,
            saved: Boolean(entry),
            lastUpdated: entry?.lastUpdated ? new Date(entry.lastUpdated).toISOString() : null,
          };
        }),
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
        inStock: z.boolean().optional(),
        quantity: z.number().int().min(0).max(100000).optional(),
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
      const currentQty =
        existingIdx !== undefined && typeof inventory[existingIdx].quantity === "number"
          ? inventory[existingIdx].quantity!
          : 0;

      let nextQty = currentQty;
      let nextInStock = existingIdx !== undefined ? inventory[existingIdx].inStock : false;

      if (typeof item.quantity === "number") {
        nextQty = item.quantity;
        nextInStock = item.inStock === false ? false : nextQty > 0;
        if (!nextInStock) nextQty = 0;
      } else if (typeof item.inStock === "boolean") {
        nextInStock = item.inStock;
        nextQty = nextInStock ? (currentQty > 0 ? currentQty : 10) : 0;
      }

      if (existingIdx === undefined) {
        inventory.push({
          medicineId: item.medicineId as never,
          inStock: nextInStock,
          quantity: nextQty,
          lastUpdated: new Date(),
        } as never);
        indexById.set(item.medicineId, inventory.length - 1);
      } else {
        inventory[existingIdx].inStock = nextInStock;
        inventory[existingIdx].quantity = nextQty;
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

const createStockSchema = z.object({
  genericName: z.string().trim().min(2, "Medicine name is required.").max(140),
  strength: z.string().trim().min(1, "Strength is required (e.g. 500mg).").max(60),
  brandNames: z.array(z.string().trim().min(1).max(100)).max(15).optional().default([]),
  requiresRx: z.boolean().optional().default(false),
  scheduleClass: z.enum(SCHEDULE_CLASSES).optional().default("OTC"),
  quantity: z.number().int().min(0).max(100000).optional().default(10),
});

export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = createStockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid medicine details." },
      { status: 400 }
    );
  }

  const { genericName, strength, brandNames, requiresRx, scheduleClass, quantity } = parsed.data;

  try {
    await connectDb();
    const pharmacy = await Pharmacy.findOne({ userId: user.id });
    if (!pharmacy) {
      return NextResponse.json({ error: "Create your pharmacy profile first." }, { status: 404 });
    }

    // Reuse an existing catalog medicine if genericName + strength match, otherwise create one.
    let medicine = await Medicine.findOne({
      genericName: new RegExp(`^${escapeRegex(genericName)}$`, "i"),
      strength: new RegExp(`^${escapeRegex(strength)}$`, "i"),
    });

    if (medicine) {
      if (brandNames.length > 0) {
        medicine.brandNames = [...medicine.brandNames, ...brandNames];
        await medicine.save();
      }
    } else {
      medicine = await Medicine.create({
        genericName,
        strength,
        brandNames,
        requiresRx,
        scheduleClass,
      });
    }

    const medIdStr = medicine._id.toString();
    const inventory = pharmacy.inventory ?? [];
    const existingIdx = inventory.findIndex((i) => i.medicineId.toString() === medIdStr);
    const inStock = quantity > 0;

    if (existingIdx === -1) {
      inventory.push({
        medicineId: medicine._id,
        inStock,
        quantity,
        lastUpdated: new Date(),
      } as never);
    } else {
      inventory[existingIdx].inStock = inStock;
      inventory[existingIdx].quantity = quantity;
      inventory[existingIdx].lastUpdated = new Date();
    }

    pharmacy.inventory = inventory;
    await pharmacy.save();

    return NextResponse.json(
      {
        data: {
          medicineId: medIdStr,
          genericName: medicine.genericName,
          brandNames: medicine.brandNames,
          strength: medicine.strength,
          requiresRx: medicine.requiresRx,
          scheduleClass: medicine.scheduleClass ?? "OTC",
          inStock,
          quantity,
          saved: true,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return serverError(err, "pharmacy/inventory/create");
  }
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  const medicineId = (req.nextUrl.searchParams.get("medicineId") ?? "").trim();
  if (!/^[0-9a-fA-F]{24}$/.test(medicineId)) {
    return NextResponse.json({ error: "Valid medicineId is required." }, { status: 400 });
  }

  try {
    await connectDb();
    const pharmacy = await Pharmacy.findOne({ userId: user.id });
    if (!pharmacy) {
      return NextResponse.json({ error: "Create your pharmacy profile first." }, { status: 404 });
    }

    const before = pharmacy.inventory?.length ?? 0;
    pharmacy.inventory = (pharmacy.inventory ?? []).filter(
      (entry) => entry.medicineId.toString() !== medicineId
    );

    if (pharmacy.inventory.length !== before) {
      await pharmacy.save();
    }

    return NextResponse.json({
      data: {
        removed: pharmacy.inventory.length !== before,
        totalSaved: pharmacy.inventory.length,
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/inventory/delete");
  }
}
