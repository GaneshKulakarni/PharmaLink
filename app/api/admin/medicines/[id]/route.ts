import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Medicine } from "@/models/Medicine";
import { SCHEDULE_CLASSES } from "@/lib/constants";

interface RouteContext {
  params: { id: string };
}

const updateMedicineSchema = z.object({
  genericName: z.string().trim().min(2).max(120).optional(),
  strength: z.string().trim().max(80).optional(),
  brandNames: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  requiresRx: z.boolean().optional(),
  scheduleClass: z.enum(SCHEDULE_CLASSES).optional(),
});

/**
 * PATCH /api/admin/medicines/:id
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  if (!/^[0-9a-fA-F]{24}$/.test(params.id)) {
    return NextResponse.json({ error: "Invalid medicine id." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateMedicineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid medicine update." },
      { status: 400 }
    );
  }

  try {
    await connectDb();
    const updated = await Medicine.findByIdAndUpdate(
      params.id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Medicine not found." }, { status: 404 });
    }

    return NextResponse.json({
      data: {
        id: updated._id.toString(),
        genericName: updated.genericName,
        strength: updated.strength,
        brandNames: updated.brandNames,
        requiresRx: updated.requiresRx,
        scheduleClass: updated.scheduleClass ?? "OTC",
      },
    });
  } catch (err) {
    return serverError(err, "admin/medicines/update");
  }
}

/**
 * DELETE /api/admin/medicines/:id
 */
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  if (!/^[0-9a-fA-F]{24}$/.test(params.id)) {
    return NextResponse.json({ error: "Invalid medicine id." }, { status: 400 });
  }

  try {
    await connectDb();
    const deleted = await Medicine.findByIdAndDelete(params.id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Medicine not found." }, { status: 404 });
    }
    return NextResponse.json({ data: { deleted: true, id: params.id } });
  } catch (err) {
    return serverError(err, "admin/medicines/delete");
  }
}
