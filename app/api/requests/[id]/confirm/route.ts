import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { confirmReservation, ReservationError } from "@/lib/reservation";

/**
 * POST /api/requests/:id/confirm
 * Body: { pharmacyId }
 *
 * Patient locks in the chosen pharmacy. Creates the reservation (pickup
 * code), marks the request confirmed, and releases all other responses
 * (PRD §8.3). Atomic — simultaneous claims cannot both succeed (§10.3).
 */
const confirmSchema = z.object({
  pharmacyId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid pharmacy id"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  try {
    const reservation = await confirmReservation({
      requestId: params.id,
      pharmacyId: parsed.data.pharmacyId,
      patientId: user.id,
    });

    return NextResponse.json({ data: reservation }, { status: 201 });
  } catch (error) {
    if (error instanceof ReservationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return serverError(error, "requests/confirm");
  }
}
