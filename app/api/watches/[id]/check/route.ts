import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { AvailabilityWatch } from "@/models/AvailabilityWatch";
import { checkWatchAvailability } from "@/lib/watches";

interface RouteContext {
  params: { id: string };
}

/**
 * POST /api/watches/:id/check — checks nearby verified pharmacies immediately.
 */
export async function POST(_req: NextRequest, { params }: RouteContext) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  if (!/^[0-9a-fA-F]{24}$/.test(params.id)) {
    return NextResponse.json({ error: "Invalid watch id." }, { status: 400 });
  }

  try {
    await connectDb();
    const watch = await AvailabilityWatch.findById(params.id).lean();
    if (!watch || watch.patientId.toString() !== user.id) {
      return NextResponse.json({ error: "Watch not found." }, { status: 404 });
    }
    const result = await checkWatchAvailability(params.id);
    if (!result) {
      return NextResponse.json({ error: "Watch is no longer active." }, { status: 409 });
    }
    return NextResponse.json({ data: result });
  } catch (err) {
    return serverError(err, "watches/check");
  }
}
