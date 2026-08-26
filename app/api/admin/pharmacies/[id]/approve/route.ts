import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";

/**
 * POST /api/admin/pharmacies/:id/approve
 * Approves pharmacy registration -> Level 4 Fully Verified.
 * Pharmacy can now receive and respond to patient broadcasts.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireRole(["admin"]);
  if (error) return error;

  try {
    await connectDb();

    const pharmacy = await Pharmacy.findById(params.id);
    if (!pharmacy) {
      return NextResponse.json({ error: "Pharmacy not found." }, { status: 404 });
    }

    pharmacy.isVerified = true;
    pharmacy.verification.status = "verified";
    pharmacy.verification.accountIdentityStatus = "verified";
    pharmacy.verification.reviewedBy = user.id as any;
    pharmacy.verification.reviewedAt = new Date();
    pharmacy.verification.adminNotes = undefined;

    await pharmacy.save();

    await VerificationAudit.create({
      pharmacyId: pharmacy._id,
      adminId: user.id,
      action: "approved",
      notes: "Pharmacy documents and pharmacist registration approved by administrator.",
    });

    return NextResponse.json({
      data: {
        id: pharmacy._id.toString(),
        verificationStatus: pharmacy.verification.status,
        isVerified: pharmacy.isVerified,
      },
    });
  } catch (err) {
    return serverError(err, "admin/pharmacies/approve");
  }
}
