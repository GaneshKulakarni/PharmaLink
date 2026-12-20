import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Medicine } from "@/models/Medicine";
import { SCHEDULE_CLASSES } from "@/lib/constants";

const createMedicineSchema = z.object({
  genericName: z.string().trim().min(2, "Generic name is required").max(120),
  strength: z.string().trim().max(80).default(""),
  brandNames: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  requiresRx: z.boolean().default(false),
  scheduleClass: z.enum(SCHEDULE_CLASSES).default("OTC"),
});

/**
 * GET /api/admin/medicines?q=&rx=all|rx|otc&page=1&limit=15
 * Paginated, searchable medicine master catalog for admins.
 */
export async function GET(req: NextRequest) {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const rx = searchParams.get("rx") ?? "all";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("limit") ?? "12", 10) || 12)
  );

  try {
    await connectDb();
    const filter: Record<string, unknown> = {};
    if (rx === "rx") filter.requiresRx = true;
    else if (rx === "otc") filter.requiresRx = false;

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ genericName: regex }, { brandNames: regex }, { strength: regex }];
    }

    const [total, items] = await Promise.all([
      Medicine.countDocuments(filter),
      Medicine.find(filter)
        .sort({ genericName: 1, strength: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return NextResponse.json({
      data: {
        items: items.map((m) => ({
          id: m._id.toString(),
          genericName: m.genericName,
          strength: m.strength,
          brandNames: m.brandNames,
          requiresRx: m.requiresRx,
          scheduleClass: m.scheduleClass ?? "OTC",
        })),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return serverError(err, "admin/medicines/list");
  }
}

/**
 * POST /api/admin/medicines
 * Adds a canonical medicine to the master catalog.
 */
export async function POST(req: NextRequest) {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createMedicineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid medicine details." },
      { status: 400 }
    );
  }

  try {
    await connectDb();
    const { genericName, strength, brandNames, requiresRx, scheduleClass } =
      parsed.data;

    const dup = await Medicine.findOne({
      genericName: new RegExp(`^${genericName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      strength: new RegExp(`^${strength.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    }).lean();

    if (dup) {
      return NextResponse.json(
        { error: `${genericName} ${strength} already exists in the catalog.` },
        { status: 409 }
      );
    }

    const created = await Medicine.create({
      genericName,
      strength,
      brandNames,
      requiresRx,
      scheduleClass,
    });

    return NextResponse.json(
      {
        data: {
          id: created._id.toString(),
          genericName: created.genericName,
          strength: created.strength,
          brandNames: created.brandNames,
          requiresRx: created.requiresRx,
          scheduleClass: created.scheduleClass ?? "OTC",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return serverError(err, "admin/medicines/create");
  }
}
