import { NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import { User } from "@/models/User";
import { VerificationAudit } from "@/models/VerificationAudit";
import { runVerificationChecks } from "@/lib/verification-checks";

/**
 * GET /api/admin/pharmacies
 * Lists all pharmacies in the system with their owner details, verification
 * documents, automated consistency signals, and verification audit history.
 */
export async function GET() {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  try {
    await connectDb();

    const pharmacies = await Pharmacy.find({})
      .sort({ createdAt: -1 })
      .lean();

    const userIds = pharmacies.map((p) => p.userId);
    const pharmacyIds = pharmacies.map((p) => p._id);

    const [users, audits] = await Promise.all([
      User.find({ _id: { $in: userIds } }).select("name email phone role").lean(),
      VerificationAudit.find({ pharmacyId: { $in: pharmacyIds } })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const userById = new Map(users.map((u) => [u._id.toString(), u]));
    const auditsByPharmacyId = new Map<string, typeof audits>();

    for (const audit of audits) {
      const pid = audit.pharmacyId.toString();
      if (!auditsByPharmacyId.has(pid)) {
        auditsByPharmacyId.set(pid, []);
      }
      auditsByPharmacyId.get(pid)!.push(audit);
    }

    const data = await Promise.all(
      pharmacies.map(async (p) => {
      const owner = userById.get(p.userId.toString());
      const pharmacyAudits = auditsByPharmacyId.get(p._id.toString()) ?? [];
      const checks = await runVerificationChecks({
        pharmacyId: p._id.toString(),
        userId: p.userId.toString(),
        storeName: p.storeName,
        drugLicenseNumber: p.verification?.drugLicenseNumber,
        drugLicenseDocumentUrl: p.verification?.drugLicenseDocumentUrl,
        drugLicenseExpiry: p.verification?.drugLicenseExpiry,
        pharmacistName: p.verification?.pharmacistName,
        pharmacistRegistrationNumber: p.verification?.pharmacistRegistrationNumber,
        pharmacistDocumentUrl: p.verification?.pharmacistDocumentUrl,
        storePhotoUrls: p.verification?.storePhotoUrls ?? [],
        accountIdentityStatus: p.verification?.accountIdentityStatus,
      }).catch(() => [] as Awaited<ReturnType<typeof runVerificationChecks>>);

      return {
        checks,
        id: p._id.toString(),
        storeName: p.storeName,
        address: p.address,
        location: {
          lat: p.location.coordinates[1],
          lng: p.location.coordinates[0],
        },
        operatingHours: p.operatingHours,
        isVerified: p.isVerified,
        verificationStatus: p.verification?.status || "registered",
        verification: {
          drugLicenseNumber: p.verification?.drugLicenseNumber ?? null,
          drugLicenseExpiry: p.verification?.drugLicenseExpiry ? new Date(p.verification.drugLicenseExpiry).toISOString() : null,
          drugLicenseDocumentUrl: p.verification?.drugLicenseDocumentUrl ?? null,
          pharmacistName: p.verification?.pharmacistName ?? null,
          pharmacistRegistrationNumber: p.verification?.pharmacistRegistrationNumber ?? null,
          pharmacistDocumentUrl: p.verification?.pharmacistDocumentUrl ?? null,
          storePhotoUrls: p.verification?.storePhotoUrls ?? [],
          accountIdentityStatus: p.verification?.accountIdentityStatus ?? "pending",
          adminNotes: p.verification?.adminNotes ?? null,
          reviewedAt: p.verification?.reviewedAt ? new Date(p.verification.reviewedAt).toISOString() : null,
        },
        owner: owner
          ? {
              id: owner._id.toString(),
              name: owner.name,
              email: owner.email ?? null,
              phone: owner.phone ?? null,
            }
          : null,
        reliabilityScore: p.reliabilityScore ?? 90,
        confirmationAccuracy: p.confirmationAccuracy ?? 100,
        totalOrders: p.totalOrders ?? 0,
        audits: pharmacyAudits.map((a) => ({
          id: a._id.toString(),
          action: a.action,
          notes: a.notes ?? null,
          createdAt: a.createdAt.toISOString(),
        })),
        createdAt: p.createdAt.toISOString(),
      };
      })
    );

    return NextResponse.json({ data });
  } catch (err) {
    return serverError(err, "admin/pharmacies/list");
  }
}
