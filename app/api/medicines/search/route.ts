import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { Medicine } from "@/models/Medicine";
import { medicineSearchSchema } from "@/lib/validation";
import { MEDICINE_SEARCH_LIMIT } from "@/lib/constants";

/**
 * GET /api/medicines/search?q=paracetamol
 *
 * As-you-type autocomplete across canonical generic names AND brand aliases
 * (PRD §5 #10): "dolo" and "paracetamol" resolve to the same medicine.
 * Returns the canonical record so the request wizard stores medicineIds
 * against the medicine master rather than free text.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const parsed = medicineSearchSchema.safeParse({ q });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid query." },
      { status: 400 }
    );
  }

  await connectDb();

  const query = parsed.data.q.trim();
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, "i");

  const medicines = await Medicine.find({
    $or: [{ genericName: regex }, { brandNames: regex }],
  })
    .sort({ genericName: 1, strength: 1 })
    .limit(MEDICINE_SEARCH_LIMIT);

  return NextResponse.json({
    data: medicines.map((medicine) => ({
      id: medicine._id.toString(),
      genericName: medicine.genericName,
      brandNames: medicine.brandNames,
      requiresRx: medicine.requiresRx,
      scheduleClass: medicine.scheduleClass,
      strength: medicine.strength,
    })),
  });
}
