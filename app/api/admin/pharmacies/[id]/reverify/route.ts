import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";
import { notifyPharmacyVerificationUpdate } from "@/lib/notifications";
import {
  hasFailingCheck,
  runVerificationChecks,
} from "@/lib/verification-checks";

/**
 * POST /api/admin/pharmacies/:id/reverify
 * Restores a suspended/expired pharmacy to verified (§7.8 re-verification)
 * after the hard gates (license not expired, license not duplicated) pass.
 */
export async function POST(
  _req: NextRequest,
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
    if (!["suspended", "expired", "needs_more_information"].includes(pharmacy.verification.status)) {
      return NextResponse.json(
        { error: `Only suspended/expired pharmacies can be re-verified (current: ${pharmacy.verification.status}).` },
        { status: 409 }
      );
    }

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
    if (hasFailingCheck(checks, "license_expiry") || hasFailingCheck(checks, "duplicate_license")) {
      return NextResponse.json(
        { error: "Cannot re-verify: license expired or duplicated. Request renewed documents first." },
        { status: 422 }
      );
    }

    pharmacy.isVerified = true;
    pharmacy.verification.status = "verified";
    pharmacy.verification.accountIdentityStatus = "verified";
    pharmacy.verification.reviewedBy = new Types.ObjectId(user.id);
    pharmacy.verification.reviewedAt = new Date();
    await pharmacy.save();

    await VerificationAudit.create({
      pharmacyId: pharmacy._id,
      adminId: user.id,
      action: "reverified",
      notes: "Pharmacy re-verified after suspension/expiry by administrator.",
    });

    await notifyPharmacyVerificationUpdate({
      pharmacyUserId: pharmacy.userId.toString(),
      storeName: pharmacy.storeName,
      action: "reverified",
    }).catch(() => undefined);

    return NextResponse.json({
      data: {
        id: pharmacy._id.toString(),
        verificationStatus: pharmacy.verification.status,
        isVerified: pharmacy.isVerified,
      },
    });
  } catch (err) {
    return serverError(err, "admin/pharmacies/reverify");
  }
}
