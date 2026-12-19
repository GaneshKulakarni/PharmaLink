import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { contentTypeFor, resolveStoredFile } from "@/lib/upload";
import { Pharmacy } from "@/models/Pharmacy";
import { Response as PharmacyResponse } from "@/models/Response";
import { Request as MedicineRequest } from "@/models/Request";

/**
 * GET /api/files/<owner>/<kind>/<hash>/<filename>
 *
 * Authenticated file serving for private uploads (PRD §16). Access rules:
 *  - the uploading user (owner segment) may always read their own files;
 *  - admins may read everything (verification review);
 *  - a pharmacy user may read a prescription only when it belongs to a
 *    request broadcast to that pharmacy;
 *  - everyone else gets 403. Unauthenticated gets 401.
 */

export async function GET(
  _req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const urlPath = `/api/files/${params.path.join("/")}`;
  const ref = resolveStoredFile(urlPath);
  if (!ref) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const userId = session.user.id;
  const role = session.user.role;
  let allowed = userId === ref.ownerUserId || role === "admin";

  if (!allowed && role === "pharmacy" && ref.kind === "prescriptions") {
    await connectDb();
    const pharmacy = await Pharmacy.findOne({ userId }).select("_id").lean();
    if (pharmacy) {
      // A pharmacy may only view prescriptions on requests sent to it.
      const pharmacyResponses = await PharmacyResponse.find({
        pharmacyId: pharmacy._id,
      })
        .select("requestId")
        .lean();
      const reqIds = pharmacyResponses.map((r) => r.requestId);
      const match = await MedicineRequest.findOne({
        _id: { $in: reqIds },
        prescriptionUrls: urlPath,
      })
        .select("_id")
        .lean();
      allowed = Boolean(match);
    }
  }

  if (!allowed) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const bytes = await readFile(ref.absolutePath);
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentTypeFor(ref.filename),
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}
