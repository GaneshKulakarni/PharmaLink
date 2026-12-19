import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { uploadedFileUrlSchema } from "@/lib/validation";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";
import {
  runVerificationChecks,
  suggestedIdentityStatus,
} from "@/lib/verification-checks";

const registerSchema = z.object({
  storeName: z.string().min(2).max(160).trim(),
  address: z.string().min(5).max(500).trim(),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  operatingHours: z
    .object({
      open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    })
    .optional(),
  drugLicenseNumber: z.string().min(1).max(100).trim().optional(),
  drugLicenseDocumentUrl: uploadedFileUrlSchema.optional(),
  drugLicenseExpiry: z.string().optional(), // ISO date string
  pharmacistName: z.string().min(1).max(120).trim().optional(),
  pharmacistRegistrationNumber: z.string().min(1).max(100).trim().optional(),
  pharmacistDocumentUrl: uploadedFileUrlSchema.optional(),
  storePhotoUrls: z.array(uploadedFileUrlSchema).max(5).optional(),
});

/**
 * POST /api/pharmacy/register
 * Creates a pharmacy profile for the signed-in pharmacy-role user.
 * If documents are supplied, the status moves to "documents_submitted"
 * and an audit trail entry is created automatically.
 */
export async function POST(req: NextRequest) {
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

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid data." },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    await connectDb();

    const existing = await Pharmacy.findOne({ userId: user.id });
    if (existing) {
      return NextResponse.json(
        { error: "A pharmacy profile already exists for this account." },
        { status: 409 }
      );
    }

    const hasDocuments =
      data.drugLicenseNumber ||
      data.drugLicenseDocumentUrl ||
      data.pharmacistDocumentUrl;

    const verificationStatus = hasDocuments
      ? "documents_submitted"
      : "registered";

    const pharmacy = await Pharmacy.create({
      userId: user.id,
      storeName: data.storeName,
      address: data.address,
      location: {
        type: "Point",
        coordinates: [data.location.lng, data.location.lat],
      },
      operatingHours: data.operatingHours ?? { open: "09:00", close: "21:00" },
      isVerified: false,
      verification: {
        status: verificationStatus,
        drugLicenseNumber: data.drugLicenseNumber,
        drugLicenseDocumentUrl: data.drugLicenseDocumentUrl,
        drugLicenseExpiry: data.drugLicenseExpiry
          ? new Date(data.drugLicenseExpiry)
          : undefined,
        pharmacistName: data.pharmacistName,
        pharmacistRegistrationNumber: data.pharmacistRegistrationNumber,
        pharmacistDocumentUrl: data.pharmacistDocumentUrl,
        storePhotoUrls: data.storePhotoUrls ?? [],
        accountIdentityStatus: "pending",
      },
    });

    // Automated consistency checks (§7.3) — flag identity mismatches for
    // admin review rather than auto-rejecting (§7.4).
    const checks = await runVerificationChecks({
      pharmacyId: pharmacy._id.toString(),
      userId: user.id,
      storeName: data.storeName,
      drugLicenseNumber: data.drugLicenseNumber,
      drugLicenseDocumentUrl: data.drugLicenseDocumentUrl,
      drugLicenseExpiry: data.drugLicenseExpiry,
      pharmacistName: data.pharmacistName,
      pharmacistRegistrationNumber: data.pharmacistRegistrationNumber,
      pharmacistDocumentUrl: data.pharmacistDocumentUrl,
      storePhotoUrls: data.storePhotoUrls ?? [],
    });
    const suggested = suggestedIdentityStatus(checks);
    if (suggested !== "pending") {
      pharmacy.verification.accountIdentityStatus = suggested;
      await pharmacy.save();
    }

    // Audit trail — record the initial submission.
    if (hasDocuments) {
      await VerificationAudit.create({
        pharmacyId: pharmacy._id,
        adminId: user.id, // self-submitted; admin field repurposed as actor
        action: "submitted",
        notes: "Pharmacy self-registered and uploaded documents.",
      });
    }

    return NextResponse.json(
      {
        data: {
          id: pharmacy._id.toString(),
          storeName: pharmacy.storeName,
          verificationStatus: pharmacy.verification.status,
          checks,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return serverError(err, "pharmacy/register");
  }
}

/**
 * GET /api/pharmacy/register
 * Returns the current pharmacy profile for the signed-in pharmacy user.
 */
export async function GET() {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  try {
    await connectDb();
    const pharmacy = await Pharmacy.findOne({ userId: user.id }).lean();
    if (!pharmacy) {
      return NextResponse.json({ data: null });
    }

    const checks = await runVerificationChecks({
      pharmacyId: pharmacy._id.toString(),
      userId: user.id,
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

    return NextResponse.json({
      data: {
        id: pharmacy._id.toString(),
        checks,
        storeName: pharmacy.storeName,
        address: pharmacy.address,
        location: {
          lat: pharmacy.location.coordinates[1],
          lng: pharmacy.location.coordinates[0],
        },
        operatingHours: pharmacy.operatingHours,
        isVerified: pharmacy.isVerified,
        verificationStatus: pharmacy.verification.status,
        verification: {
          drugLicenseNumber: pharmacy.verification.drugLicenseNumber,
          drugLicenseExpiry: pharmacy.verification.drugLicenseExpiry,
          pharmacistName: pharmacy.verification.pharmacistName,
          accountIdentityStatus: pharmacy.verification.accountIdentityStatus,
          adminNotes: pharmacy.verification.adminNotes,
        },
        reliabilityScore: pharmacy.reliabilityScore,
        confirmationAccuracy: pharmacy.confirmationAccuracy,
        totalOrders: pharmacy.totalOrders,
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/register/get");
  }
}
