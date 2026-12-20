import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { AvailabilityWatch } from "@/models/AvailabilityWatch";

interface RouteContext {
  params: { id: string };
}

/**
 * DELETE /api/watches/:id — cancels the signed-in patient's availability watch.
 */
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  if (!/^[0-9a-fA-F]{24}$/.test(params.id)) {
    return NextResponse.json({ error: "Invalid watch id." }, { status: 400 });
  }

  try {
    await connectDb();
    const watch = await AvailabilityWatch.findById(params.id);
    if (!watch || watch.patientId.toString() !== user.id) {
      return NextResponse.json({ error: "Watch not found." }, { status: 404 });
    }
    watch.status = "cancelled";
    await watch.save();
    return NextResponse.json({ data: { id: params.id, status: "cancelled" } });
  } catch (err) {
    return serverError(err, "watches/delete");
  }
}
