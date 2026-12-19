import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import type { AccountIdentityStatus } from "@/models/Pharmacy";
import { User } from "@/models/User";

/**
 * Automated consistency checks (PRD §7.3 "Option B" automated assistance).
 *
 * These are deterministic field/document checks that assist the admin —
 * they do NOT declare a document legally genuine (PRD §7.3, §33). Real
 * OCR extraction requires an OCR provider key; until one is configured,
 * checks run on the submitted fields + document presence. The check list
 * is identical to the §7.3 automated-check list minus OCR text extraction.
 */

export type CheckStatus = "pass" | "warn" | "fail";

export interface VerificationCheck {
  key: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface PharmacyVerificationInput {
  pharmacyId?: string;
  userId?: string;
  storeName?: string;
  drugLicenseNumber?: string | null;
  drugLicenseDocumentUrl?: string | null;
  drugLicenseExpiry?: Date | string | null;
  pharmacistName?: string | null;
  pharmacistRegistrationNumber?: string | null;
  pharmacistDocumentUrl?: string | null;
  storePhotoUrls?: string[];
  accountIdentityStatus?: AccountIdentityStatus | string | null;
}

function present(v?: string | null): boolean {
  return Boolean(v && v.trim().length > 0);
}

function toDate(v?: Date | string | null): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function firstName(name?: string | null): string {
  return (name ?? "").trim().toLowerCase().split(/\s+/)[0] ?? "";
}

export async function runVerificationChecks(
  input: PharmacyVerificationInput
): Promise<VerificationCheck[]> {
  await connectDb();
  const checks: VerificationCheck[] = [];
  const add = (key: string, label: string, status: CheckStatus, detail: string) =>
    checks.push({ key, label, status, detail });

  // License number presence + basic format
  if (!present(input.drugLicenseNumber)) {
    add("license_present", "Drug license number submitted", "fail", "No license number provided.");
  } else if (!/^[A-Za-z0-9][A-Za-z0-9\-/]{5,}$/.test(input.drugLicenseNumber!.trim())) {
    add("license_format", "License number format", "warn", `"${input.drugLicenseNumber}" doesn't look like a typical license number — verify manually.`);
  } else {
    add("license_format", "License number format", "pass", "License number present and well-formed.");
  }

  // License expiry
  const expiry = toDate(input.drugLicenseExpiry);
  if (!expiry) {
    add("license_expiry", "License expiry recorded", "warn", "No expiry date submitted.");
  } else if (expiry.getTime() < Date.now()) {
    add("license_expiry", "License not expired", "fail", `License expired on ${expiry.toISOString().slice(0, 10)}.`);
  } else {
    add("license_expiry", "License not expired", "pass", `Valid until ${expiry.toISOString().slice(0, 10)}.`);
  }

  add(
    "license_document",
    "License document uploaded",
    present(input.drugLicenseDocumentUrl) ? "pass" : "warn",
    present(input.drugLicenseDocumentUrl) ? "Document attached for admin review." : "No license document attached."
  );

  add(
    "pharmacist_details",
    "Registered pharmacist details",
    present(input.pharmacistName) && present(input.pharmacistRegistrationNumber) ? "pass" : "warn",
    present(input.pharmacistName) && present(input.pharmacistRegistrationNumber)
      ? `${input.pharmacistName} (${input.pharmacistRegistrationNumber})`
      : "Pharmacist name and/or registration number missing."
  );

  add(
    "pharmacist_document",
    "Pharmacist certificate uploaded",
    present(input.pharmacistDocumentUrl) ? "pass" : "warn",
    present(input.pharmacistDocumentUrl) ? "Certificate attached for admin review." : "No pharmacist certificate attached."
  );

  add(
    "store_photo",
    "Storefront photo submitted",
    (input.storePhotoUrls?.length ?? 0) > 0 ? "pass" : "warn",
    (input.storePhotoUrls?.length ?? 0) > 0
      ? `${input.storePhotoUrls!.length} photo(s) submitted.`
      : "No storefront/signboard photo — requested for physical-store verification (§7.7)."
  );

  // Duplicate license / pharmacist registration across other pharmacies
  if (present(input.drugLicenseNumber)) {
    const dup = await Pharmacy.findOne({
      _id: { $ne: input.pharmacyId },
      "verification.drugLicenseNumber": input.drugLicenseNumber!.trim(),
    })
      .select("_id storeName")
      .lean();
    add(
      "duplicate_license",
      "No duplicate license number",
      dup ? "fail" : "pass",
      dup
        ? `License already registered to "${dup.storeName}".`
        : "License number not registered to any other pharmacy."
    );
  }

  if (present(input.pharmacistRegistrationNumber)) {
    const dup = await Pharmacy.findOne({
      _id: { $ne: input.pharmacyId },
      "verification.pharmacistRegistrationNumber": input.pharmacistRegistrationNumber!.trim(),
    })
      .select("_id storeName")
      .lean();
    add(
      "duplicate_pharmacist",
      "No duplicate pharmacist registration",
      dup ? "warn" : "pass",
      dup
        ? `Pharmacist registration also listed for "${dup.storeName}" — confirm legitimate multi-store role.`
        : "Pharmacist registration unique to this pharmacy."
    );
  }

  // Account-holder vs pharmacist identity (§7.4: mismatch ≠ fraud)
  if (input.userId) {
    const owner = await User.findById(input.userId).select("name").lean();
    const ownerFirst = firstName(owner?.name);
    const pharmacistFirst = firstName(input.pharmacistName);
    if (ownerFirst && pharmacistFirst && ownerFirst !== pharmacistFirst) {
      add(
        "account_identity",
        "Account holder / pharmacist identity",
        input.accountIdentityStatus === "mismatch" ? "fail" : "warn",
        `Account holder "${owner?.name}" differs from registered pharmacist "${input.pharmacistName}" — additional verification required (this alone is not fraud, PRD §7.4).`
      );
    } else if (ownerFirst) {
      add("account_identity", "Account holder / pharmacist identity", "pass", "Account holder matches pharmacist name.");
    }
  }

  return checks;
}

/** Suggested identity status flowing from the checks (§7.4/§7.5). */
export function suggestedIdentityStatus(
  checks: VerificationCheck[]
): AccountIdentityStatus {
  const identity = checks.find((c) => c.key === "account_identity");
  if (!identity) return "pending";
  if (identity.status === "pass") return "verified";
  if (identity.status === "fail") return "mismatch";
  return "needs_review";
}

export function hasFailingCheck(checks: VerificationCheck[], key: string): boolean {
  return checks.some((c) => c.key === key && c.status === "fail");
}
