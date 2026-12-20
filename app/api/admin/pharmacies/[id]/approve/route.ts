import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Types } from "mongoose";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";
import { notifyPharmacyVerificationUpdate } from "@/lib/notifications";
import {
  hasFailingCheck,
  runVerificationChecks,
} from "@/lib/verification-checks";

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

    // Hard gates (§7.3/§7.5): an expired license or a license already
    // registered to another pharmacy can never be approved.
    const checks = await runVerificationChecks({
      pharmacyId: pharmacy._id.toString(),
      userId: pharmacy.userId.toString(),
      storeName: pharmacy.storeName,
      drugLicenseNumber: pharmacy.verification.drugLicenseNumber,
      drugLicenseDocumentUrl: pharmacy.verification.drugLicenseDocumentUrl,
      drugLicenseExpiry: pharmacy.verification.drugLicenseExpiry,
      pharmacistName: pharmacy.verification.pharmacistName,
      pharmacistRegistrationNumber: pharmacy.verification.pharmacistRegistrationNumber,
      pharmacistDocumentUrl: pharmacy.verification.pharmacistDocumentUrl,
      storePhotoUrls: pharmacy.verification.storePhotoUrls ?? [],
      accountIdentityStatus: pharmacy.verification.accountIdentityStatus,
    });
    if (hasFailingCheck(checks, "license_expiry")) {
      return NextResponse.json(
        { error: "Cannot approve: the drug license has expired. Request renewed documents first." },
        { status: 422 }
      );
    }
    if (hasFailingCheck(checks, "duplicate_license")) {
      return NextResponse.json(
        { error: "Cannot approve: this license number is already registered to another pharmacy." },
        { status: 422 }
      );
    }

    pharmacy.isVerified = true;
    pharmacy.verification.status = "verified";
    pharmacy.verification.accountIdentityStatus = "verified";
    pharmacy.verification.reviewedBy = new Types.ObjectId(user.id);
    pharmacy.verification.reviewedAt = new Date();
    pharmacy.verification.adminNotes = undefined;

    await pharmacy.save();

    await VerificationAudit.create({
      pharmacyId: pharmacy._id,
      adminId: user.id,
      action: "approved",
      notes: "Pharmacy documents and pharmacist registration approved by administrator.",
    });

    await notifyPharmacyVerificationUpdate({
      pharmacyUserId: pharmacy.userId.toString(),
      storeName: pharmacy.storeName,
      action: "approved",
    }).catch(() => undefined);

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
