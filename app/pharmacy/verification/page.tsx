"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/shared/AppHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/shared/Skeleton";
import {
  ShieldCheckIcon,
  StoreIcon,
  CheckSealIcon,
  ClockIcon,
} from "@/components/icons";

interface PharmacyProfile {
  id: string;
  storeName: string;
  address: string;
  verificationStatus: string;
  isVerified: boolean;
  verification: {
    drugLicenseNumber?: string;
    drugLicenseExpiry?: string;
    pharmacistName?: string;
    accountIdentityStatus?: string;
    adminNotes?: string;
  };
  reliabilityScore: number;
  confirmationAccuracy: number;
  checks?: { key: string; label: string; status: "pass" | "warn" | "fail"; detail: string }[];
}

export default function PharmacyVerificationPage() {
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Resubmission form (admin requested more information)
  const [resubmitLicense, setResubmitLicense] = useState("");
  const [resubmitPharmacistName, setResubmitPharmacistName] = useState("");
  const [resubmitPharmacistReg, setResubmitPharmacistReg] = useState("");
  const [resubmitLicenseUrl, setResubmitLicenseUrl] = useState("");
  const [resubmitPharmacistUrl, setResubmitPharmacistUrl] = useState("");
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitDone, setResubmitDone] = useState(false);

  const uploadResubmitFile = async (file: File, field: "license" | "pharmacist") => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "documents");
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.data?.url) {
        setError(body?.error ?? "Upload failed.");
        return;
      }
      if (field === "license") setResubmitLicenseUrl(body.data.url);
      else setResubmitPharmacistUrl(body.data.url);
    } catch {
      setError("Network error during upload.");
    }
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/pharmacy/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drugLicenseNumber: resubmitLicense.trim() || undefined,
          drugLicenseDocumentUrl: resubmitLicenseUrl || undefined,
          pharmacistName: resubmitPharmacistName.trim() || undefined,
          pharmacistRegistrationNumber: resubmitPharmacistReg.trim() || undefined,
          pharmacistDocumentUrl: resubmitPharmacistUrl || undefined,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not resubmit documents.");
        return;
      }
      setResubmitDone(true);
      await fetchProfile();
    } catch {
      setError("Network error while resubmitting.");
    } finally {
      setResubmitting(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/pharmacy/register");
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) {
        setPharmacy(body.data);
      } else {
        setPharmacy(null);
      }
    } catch {
      setError("Could not load pharmacy verification status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
    const interval = setInterval(fetchProfile, 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <main className="app-backdrop min-h-screen">
        <AppHeader role="pharmacy" />
        <div className="mx-auto max-w-3xl px-5 py-12 space-y-4 sm:px-6">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </main>
    );
  }

  if (!pharmacy) {
    return (
      <main className="app-backdrop min-h-screen">
        <AppHeader role="pharmacy" />
        <div className="mx-auto max-w-2xl px-5 py-16 text-center sm:px-6">
          <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-accent mb-4">
            <StoreIcon className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">No Pharmacy Profile Found</h1>
          <p className="mt-2 text-sm text-ink-muted">
            You are signed in as a pharmacy user, but you have not registered your store yet.
          </p>
          <div className="mt-6">
            <Link
              href="/pharmacy/registration"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              Start Pharmacy Onboarding →
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const isVerified = pharmacy.verificationStatus === "verified" || pharmacy.isVerified;
  const isPending = pharmacy.verificationStatus === "documents_submitted" || pharmacy.verificationStatus === "registered";
  const needsInfo = pharmacy.verificationStatus === "needs_more_information";

  return (
    <main className="app-backdrop min-h-screen pb-20">
      <AppHeader
        role="pharmacy"
        navItems={[
          { href: "/pharmacy/verification", label: "Verification Status" },
          ...(isVerified
            ? [
                { href: "/pharmacy", label: "Incoming Requests" },
                { href: "/pharmacy/inventory", label: "Inventory" },
                { href: "/pharmacy/orders", label: "Active Pickups" },
              ]
            : []),
          { href: "/pharmacy/settings", label: "Settings" },
        ]}
      />

      <div className="mx-auto max-w-3xl px-5 pt-10 sm:px-6">
        {/* Status Header */}
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
                Trust &amp; Verification Pipeline
              </span>
              <StatusBadge status={pharmacy.verificationStatus} kind="verification" />
            </div>
            <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink">
              {pharmacy.storeName}
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              {pharmacy.address}
            </p>
          </div>

          {isVerified && (
            <Link
              href="/pharmacy"
              className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-success px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-success/20 transition hover:-translate-y-0.5 hover:bg-success/90"
            >
              Open Pharmacy Dashboard →
            </Link>
          )}
        </div>

        {error ? (
          <p role="alert" className="mt-6 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        ) : null}

        {/* Status Alert Banner */}
        <div className="mt-6">
          {isVerified ? (
            <div className="rounded-2xl border border-success/30 bg-success/5 p-6">
              <div className="flex items-start gap-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-success text-white shadow-sm">
                  <CheckSealIcon className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Level 4: Fully Verified Pharmacy
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Your pharmacy documents, drug license, and registered pharmacist credentials have been reviewed and approved by the network administrator. Your store is live and actively eligible to receive patient broadcasts.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <Link
                      href="/pharmacy"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                    >
                      Answer Patient Requests
                    </Link>
                    <Link
                      href="/pharmacy/orders"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-semibold text-ink"
                    >
                      Counter Pickups & Verification
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : isPending ? (
            <div className="rounded-2xl border border-accent/40 bg-accent/5 p-6">
              <div className="flex items-start gap-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-sm">
                  <ClockIcon className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Level 2/3: Verification Under Admin Review
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Your documents have been submitted and passed automated consistency checks. Your application is currently in the <strong>Admin Verification Queue</strong>.
                  </p>
                  <div className="mt-3 rounded-lg border border-accent/20 bg-surface p-3 text-xs text-accent">
                    <strong>Gating Policy (PRD §7):</strong> Unverified pharmacies cannot view patient medicine requests or accept broadcasts until administrator approval is granted.
                  </div>
                </div>
              </div>
            </div>
          ) : needsInfo ? (
            <div className="rounded-2xl border border-warning/40 bg-warning/5 p-6">
              <div className="flex items-start gap-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warning text-white shadow-sm">
                  <ShieldCheckIcon className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Additional Information Required
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    The network administrator reviewed your submission and requested additional details:
                  </p>
                  {pharmacy.verification.adminNotes && (
                    <blockquote className="mt-2 rounded-lg bg-surface border-l-4 border-warning p-3 text-xs font-mono text-ink">
                      &ldquo;{pharmacy.verification.adminNotes}&rdquo;
                    </blockquote>
                  )}
                  <p className="mt-3 text-xs text-ink-muted">
                    Use the resubmission form below — your profile already exists, so registration
                    would reject a duplicate. Resubmitting moves you back into the admin queue.
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {needsInfo ? (
          <section className="mt-8 rounded-2xl border border-warning/30 bg-surface p-6 shadow-sm">
            <h3 className="font-display text-base font-semibold text-ink">Resubmit documents</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Update whatever the admin asked for. Leave fields blank to keep the current values.
            </p>
            <form onSubmit={handleResubmit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-ink">
                  Drug license number
                  <input
                    value={resubmitLicense}
                    onChange={(e) => setResubmitLicense(e.target.value)}
                    placeholder={pharmacy.verification.drugLicenseNumber || "e.g. DL-HYD-220114"}
                    className="mt-1.5 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-warning focus:ring-2 focus:ring-warning/30 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-ink">
                  Registered pharmacist name
                  <input
                    value={resubmitPharmacistName}
                    onChange={(e) => setResubmitPharmacistName(e.target.value)}
                    placeholder={pharmacy.verification.pharmacistName || "e.g. Suresh Kumar"}
                    className="mt-1.5 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-warning focus:ring-2 focus:ring-warning/30 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-ink">
                  Pharmacist registration number
                  <input
                    value={resubmitPharmacistReg}
                    onChange={(e) => setResubmitPharmacistReg(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-warning focus:ring-2 focus:ring-warning/30 focus:outline-none"
                  />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-ink">
                  License document (optional)
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadResubmitFile(f, "license");
                    }}
                    className="mt-1.5 block w-full text-xs text-ink-muted file:mr-3 file:rounded-lg file:border-0 file:bg-warning file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                  {resubmitLicenseUrl ? <span className="mt-1 block text-success">Attached ✓</span> : null}
                </label>
                <label className="block text-xs font-medium text-ink">
                  Pharmacist certificate (optional)
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadResubmitFile(f, "pharmacist");
                    }}
                    className="mt-1.5 block w-full text-xs text-ink-muted file:mr-3 file:rounded-lg file:border-0 file:bg-warning file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                  {resubmitPharmacistUrl ? <span className="mt-1 block text-success">Attached ✓</span> : null}
                </label>
              </div>
              {resubmitDone ? (
                <p className="text-sm text-success">Resubmitted — your application is back in the admin queue.</p>
              ) : null}
              <button
                type="submit"
                disabled={resubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-warning px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {resubmitting ? "Resubmitting…" : "Resubmit for verification →"}
              </button>
            </form>
          </section>
        ) : null}

        {pharmacy.checks && pharmacy.checks.length > 0 ? (
          <section className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <h3 className="font-display text-base font-semibold text-ink">Automated consistency checks</h3>
            <p className="mt-1 text-xs text-ink-muted">
              Field/document checks that assist our admins — they don&apos;t certify documents as legally genuine.
            </p>
            <ul className="mt-4 space-y-2">
              {pharmacy.checks.map((check) => (
                <li key={check.key} className="flex items-start gap-2.5 text-sm">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      check.status === "pass" ? "bg-success" : check.status === "fail" ? "bg-danger" : "bg-warning"
                    }`}
                  />
                  <span>
                    <span className="font-semibold text-ink">{check.label}:</span>{" "}
                    <span className="text-ink-muted">{check.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 4-Level Pipeline Progression */}
        <section className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h3 className="font-display text-base font-semibold text-ink">
            Verification Pipeline & Trust Levels (PRD §7.5)
          </h3>
          
          <div className="mt-6 space-y-6">
            <PipelineStep
              level="Level 1"
              title="Account Registered"
              description="Phone and account identity provisioned."
              status="complete"
            />
            <PipelineStep
              level="Level 2"
              title="Documents Submitted"
              description="Physical store location, drug license, and registered pharmacist credentials submitted."
              status="complete"
            />
            <PipelineStep
              level="Level 3"
              title="Automated Consistency & OCR Checks"
              description="Automated consistency verification: license validity, expiry date check, and account matching."
              status={
                pharmacy.checks?.some((c) => c.status === "fail")
                  ? "warning"
                  : pharmacy.checks && pharmacy.checks.length > 0
                    ? "complete"
                    : "current"
              }
            />
            <PipelineStep
              level="Level 4"
              title="Admin Approval"
              description="Admin validates submitted details against authoritative records and approves network participation."
              status={isVerified ? "complete" : isPending ? "current" : "warning"}
            />
          </div>
        </section>

        {/* Granular Trust Badges (PRD §7.6) */}
        <section className="mt-6 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h3 className="font-display text-base font-semibold text-ink">
            Granular Verification Badges
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            PharmaLink specifies exact verification dimensions rather than generic badges.
          </p>

          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            <BadgeItem
              label="Drug License Verification"
              detail={pharmacy.verification.drugLicenseNumber || "Submitted"}
              verified={isVerified}
            />
            <BadgeItem
              label="Registered Pharmacist"
              detail={pharmacy.verification.pharmacistName || "Submitted"}
              verified={isVerified}
            />
            <BadgeItem
              label="Physical Store Location"
              detail={isVerified ? "GPS Coordinates Verified" : "GPS Submitted"}
              verified={isVerified}
            />
            <BadgeItem
              label="Phone Verification"
              detail="OTP Authenticated"
              verified={true}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

function PipelineStep({
  level,
  title,
  description,
  status,
}: {
  level: string;
  title: string;
  description: string;
  status: "complete" | "current" | "warning";
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center">
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
            status === "complete"
              ? "bg-success text-white"
              : status === "current"
                ? "bg-accent text-accent-foreground animate-pulse"
                : "bg-warning text-white"
          }`}
        >
          {status === "complete" ? "✓" : "●"}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase font-bold text-ink-muted">
            {level}
          </span>
          <span className="text-sm font-semibold text-ink">{title}</span>
        </div>
        <p className="mt-0.5 text-xs text-ink-muted">{description}</p>
      </div>
    </div>
  );
}

function BadgeItem({
  label,
  detail,
  verified,
}: {
  label: string;
  detail: string;
  verified: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/40 p-3">
      <div>
        <p className="text-xs font-semibold text-ink">{label}</p>
        <p className="text-[11px] text-ink-muted">{detail}</p>
      </div>
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
          verified
            ? "bg-success/15 text-success"
            : "bg-ink-muted/15 text-ink-muted"
        }`}
      >
        {verified ? "Verified" : "Under Review"}
      </span>
    </div>
  );
}
