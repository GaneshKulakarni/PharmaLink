import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { uploadedFileUrlSchema } from "@/lib/validation";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";

const updateSchema = z.object({
  storeName: z.string().min(2).max(160).trim().optional(),
  address: z.string().min(5).max(500).trim().optional(),
  operatingHours: z
    .object({
      open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    })
    .optional(),
  drugLicenseNumber: z.string().min(1).max(100).trim().optional(),
  drugLicenseDocumentUrl: uploadedFileUrlSchema.optional(),
  pharmacistName: z.string().min(1).max(120).trim().optional(),
  pharmacistRegistrationNumber: z.string().min(1).max(100).trim().optional(),
  pharmacistDocumentUrl: uploadedFileUrlSchema.optional(),
  storePhotoUrls: z.array(uploadedFileUrlSchema).max(5).optional(),
});

/**
 * PATCH /api/pharmacy/profile
 * Update the pharmacy profile and/or add verification documents.
 * If documents are added for the first time, moves status to documents_submitted.
 */
export async function PATCH(req: NextRequest) {
  const { user, error } = await requireRole(["pharmacy"]);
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

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid data." },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    await connectDb();
    const pharmacy = await Pharmacy.findOne({ userId: user.id });
    if (!pharmacy) {
      return NextResponse.json(
        { error: "No pharmacy profile found. Register first." },
        { status: 404 }
      );
    }

    if (data.storeName) pharmacy.storeName = data.storeName;
    if (data.address) pharmacy.address = data.address;
    if (data.operatingHours) pharmacy.operatingHours = data.operatingHours;
    if (data.drugLicenseNumber)
      pharmacy.verification.drugLicenseNumber = data.drugLicenseNumber;
    if (data.drugLicenseDocumentUrl)
      pharmacy.verification.drugLicenseDocumentUrl = data.drugLicenseDocumentUrl;
    if (data.pharmacistName)
      pharmacy.verification.pharmacistName = data.pharmacistName;
    if (data.pharmacistRegistrationNumber)
      pharmacy.verification.pharmacistRegistrationNumber =
        data.pharmacistRegistrationNumber;
    if (data.pharmacistDocumentUrl)
      pharmacy.verification.pharmacistDocumentUrl = data.pharmacistDocumentUrl;
    if (data.storePhotoUrls)
      pharmacy.verification.storePhotoUrls = data.storePhotoUrls;

    // Auto-upgrade status if docs are now present and status is still
    // "registered", or resubmitted after admin requested more info (§7.4
    // loop): needs_more_information → documents_submitted for re-review.
    const hasDocuments =
      pharmacy.verification.drugLicenseNumber ||
      pharmacy.verification.drugLicenseDocumentUrl ||
      pharmacy.verification.pharmacistDocumentUrl;
    const resubmitting = pharmacy.verification.status === "needs_more_information";
    if (
      hasDocuments &&
      (pharmacy.verification.status === "registered" || resubmitting)
    ) {
      pharmacy.verification.status = "documents_submitted";
    }

    await pharmacy.save();

    if (resubmitting && pharmacy.verification.status === "documents_submitted") {
      await VerificationAudit.create({
        pharmacyId: pharmacy._id,
        adminId: user.id, // actor is the pharmacy owner on resubmission
        action: "submitted",
        notes: "Pharmacy resubmitted documents after admin request for more information.",
      }).catch(() => undefined);
    }

    return NextResponse.json({
      data: {
        id: pharmacy._id.toString(),
        storeName: pharmacy.storeName,
        verificationStatus: pharmacy.verification.status,
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/profile/update");
  }
}
