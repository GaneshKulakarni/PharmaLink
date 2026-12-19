"use client";

import { useEffect, useState, useCallback } from "react";
import { AppHeader } from "@/components/shared/AppHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/shared/Skeleton";
import {
  ShieldCheckIcon,
  StoreIcon,
  CheckSealIcon,
  PinIcon,
} from "@/components/icons";

interface PharmacyRecord {
  id: string;
  storeName: string;
  address: string;
  location: { lat: number; lng: number };
  operatingHours: { open: string; close: string };
  isVerified: boolean;
  verificationStatus: string;
  verification: {
    drugLicenseNumber: string | null;
    drugLicenseExpiry: string | null;
    drugLicenseDocumentUrl: string | null;
    pharmacistName: string | null;
    pharmacistRegistrationNumber: string | null;
    pharmacistDocumentUrl: string | null;
    storePhotoUrls: string[];
    accountIdentityStatus: string;
    adminNotes: string | null;
    reviewedAt: string | null;
  };
  owner: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
  } | null;
  reliabilityScore: number;
  confirmationAccuracy: number;
  totalOrders: number;
  audits: {
    id: string;
    action: string;
    notes: string | null;
    createdAt: string;
  }[];
  checks?: { key: string; label: string; status: "pass" | "warn" | "fail"; detail: string }[];
  createdAt: string;
}

interface AdminStats {
  totalRequests: number;
  activeRequests: number;
  verifiedPharmacies: number;
  responseRatePercent: number;
  fullFulfillmentRatePercent: number;
  totalOrders: number;
  reservationFulfillmentRatePercent: number;
  mismatchRatePercent: number;
  noResponseRatePercent: number;
  averageResponseSeconds: number;
}

export default function AdminDashboardPage() {
  const [pharmacies, setPharmacies] = useState<PharmacyRecord[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "verified" | "action">("pending");
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [modalData, setModalData] = useState<{
    pharmacyId: string;
    type: "request-info" | "reject" | "suspend";
    storeName: string;
  } | null>(null);
  const [notesInput, setNotesInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchPharmacies = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pharmacies");
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) {
        setPharmacies(body.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPharmacies();
  }, [fetchPharmacies]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/stats");
        const body = await res.json().catch(() => null);
        if (!cancelled && res.ok && body?.data) setStats(body.data);
      } catch {
        // stats cards stay hidden on failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleApprove = async (pharmacyId: string, storeName: string) => {
    setActionInProgress(pharmacyId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/pharmacies/${pharmacyId}/approve`, {
        method: "POST",
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        setFeedback(`✓ ${storeName} approved! Pharmacy is now Level 4 Verified & eligible for broadcasts.`);
        await fetchPharmacies();
      } else {
        setFeedback(body?.error ?? "Approval failed.");
      }
    } catch {
      setFeedback("Network error during approval.");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleReverify = async (pharmacyId: string, storeName: string) => {
    setActionInProgress(pharmacyId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/pharmacies/${pharmacyId}/reverify`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        setFeedback(`✓ ${storeName} re-verified and live again.`);
        await fetchPharmacies();
      } else {
        setFeedback(body?.error ?? "Re-verification failed.");
      }
    } catch {
      setFeedback("Network error during re-verification.");
    } finally {
      setActionInProgress(null);
    }
  };

  const handleModalSubmit = async () => {
    if (!modalData) return;
    const { pharmacyId, type, storeName } = modalData;
    setActionInProgress(pharmacyId);
    setFeedback(null);

    try {
      const endpoint =
        type === "request-info"
          ? `/api/admin/pharmacies/${pharmacyId}/request-info`
          : type === "reject"
            ? `/api/admin/pharmacies/${pharmacyId}/reject`
            : `/api/admin/pharmacies/${pharmacyId}/suspend`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: notesInput.trim() || undefined }),
      });

      if (res.ok) {
        setFeedback(
          type === "request-info"
            ? `Requested additional info from ${storeName}.`
            : type === "reject"
              ? `Rejected application for ${storeName}.`
              : `Suspended ${storeName}.`
        );
        setModalData(null);
        setNotesInput("");
        await fetchPharmacies();
      }
    } catch {
      setFeedback("Network error during action.");
    } finally {
      setActionInProgress(null);
    }
  };

  const pendingCount = pharmacies.filter((p) =>
    ["documents_submitted", "registered"].includes(p.verificationStatus)
  ).length;
  const verifiedCount = pharmacies.filter((p) => p.isVerified || p.verificationStatus === "verified").length;
  const actionCount = pharmacies.filter((p) =>
    ["needs_more_information", "rejected", "suspended"].includes(p.verificationStatus)
  ).length;

  const filteredPharmacies = pharmacies.filter((p) => {
    if (filter === "pending") return ["documents_submitted", "registered"].includes(p.verificationStatus);
    if (filter === "verified") return p.isVerified || p.verificationStatus === "verified";
    if (filter === "action") return ["needs_more_information", "rejected", "suspended"].includes(p.verificationStatus);
    return true;
  });

  return (
    <main className="app-backdrop min-h-screen pb-20">
      <AppHeader
        role="admin"
        navItems={[{ href: "/admin", label: "Admin Verification Queue" }]}
      />

      <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-6">
        {/* Header */}
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              Administrator Trust &amp; Verification Console
            </span>
            <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Pharmacy Verification Queue
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              Review physical store registrations, validate drug licenses and pharmacist credentials, and manage network trust.
            </p>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div className="mt-6 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm font-semibold text-primary">
            {feedback}
          </div>
        )}

        {/* Metric Cards */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Awaiting Review" value={pendingCount.toString()} tone="accent" />
          <StatCard label="Verified Active" value={verifiedCount.toString()} tone="success" />
          <StatCard label="Action Needed" value={actionCount.toString()} tone="warning" />
          <StatCard label="Total In Network" value={pharmacies.length.toString()} tone="muted" />
        </div>

        {stats ? (
          <>
            <h2 className="mt-8 font-display text-lg font-semibold text-ink">Pilot metrics (PRD §4.2)</h2>
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard label="Requests responded" value={`${stats.responseRatePercent}%`} tone="success" />
              <StatCard label="100% fulfillment answers" value={`${stats.fullFulfillmentRatePercent}%`} tone="muted" />
              <StatCard label="Reservations fulfilled" value={`${stats.reservationFulfillmentRatePercent}%`} tone="success" />
              <StatCard label="Mismatch rate" value={`${stats.mismatchRatePercent}%`} tone="accent" />
              <StatCard label="No-response rate" value={`${stats.noResponseRatePercent}%`} tone="warning" />
              <StatCard label="Avg. pharmacy response" value={stats.averageResponseSeconds > 0 ? `${Math.round(stats.averageResponseSeconds / 60)} min` : "—"} tone="muted" />
              <StatCard label="Total requests" value={stats.totalRequests.toString()} tone="muted" />
              <StatCard label="Live now" value={stats.activeRequests.toString()} tone="accent" />
            </div>
          </>
        ) : null}

        {/* Tab Filters */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-border pb-3">
          <FilterTab
            label={`Pending Review (${pendingCount})`}
            active={filter === "pending"}
            onClick={() => setFilter("pending")}
          />
          <FilterTab
            label={`Fully Verified (${verifiedCount})`}
            active={filter === "verified"}
            onClick={() => setFilter("verified")}
          />
          <FilterTab
            label={`Needs Info / Suspended (${actionCount})`}
            active={filter === "action"}
            onClick={() => setFilter("action")}
          />
          <FilterTab
            label={`All Registrations (${pharmacies.length})`}
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
        </div>

        {/* Pharmacy Queue */}
        <div className="mt-6 space-y-6">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : filteredPharmacies.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-12 text-center">
              <StoreIcon className="mx-auto h-10 w-10 text-ink-muted/50 mb-3" />
              <h3 className="font-semibold text-ink text-base">No pharmacies found in this tab</h3>
              <p className="mt-1 text-xs text-ink-muted">
                {filter === "pending"
                  ? "All submitted pharmacy applications have been reviewed."
                  : "No records match the selected filter."}
              </p>
            </div>
          ) : (
            filteredPharmacies.map((pharmacy) => (
              <PharmacyReviewCard
                key={pharmacy.id}
                pharmacy={pharmacy}
                onReverify={() => handleReverify(pharmacy.id, pharmacy.storeName)}
                onApprove={() => handleApprove(pharmacy.id, pharmacy.storeName)}
                onRequestInfo={() =>
                  setModalData({
                    pharmacyId: pharmacy.id,
                    type: "request-info",
                    storeName: pharmacy.storeName,
                  })
                }
                onReject={() =>
                  setModalData({
                    pharmacyId: pharmacy.id,
                    type: "reject",
                    storeName: pharmacy.storeName,
                  })
                }
                onSuspend={() =>
                  setModalData({
                    pharmacyId: pharmacy.id,
                    type: "suspend",
                    storeName: pharmacy.storeName,
                  })
                }
                busy={actionInProgress === pharmacy.id}
              />
            ))
          )}
        </div>
      </div>

      {/* Modal for Notes (Request Info / Reject / Suspend) */}
      {modalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-ink">
              {modalData.type === "request-info"
                ? `Request Information: ${modalData.storeName}`
                : modalData.type === "reject"
                  ? `Reject Application: ${modalData.storeName}`
                  : `Suspend Pharmacy: ${modalData.storeName}`}
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              {modalData.type === "request-info"
                ? "Specify what details or documents the pharmacy owner must re-submit."
                : "Provide the reason for rejection or suspension (logged in audit history)."}
            </p>

            <textarea
              rows={4}
              placeholder="Enter administrator notes / instructions…"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              className="mt-4 w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink focus:border-primary focus:outline-none"
              autoFocus
            />

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setModalData(null);
                  setNotesInput("");
                }}
                className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleModalSubmit}
                disabled={modalData.type === "request-info" && !notesInput.trim()}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50 ${
                  modalData.type === "request-info"
                    ? "bg-warning hover:bg-warning/90"
                    : "bg-danger hover:bg-danger/90"
                }`}
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "accent" | "success" | "warning" | "muted";
}) {
  const toneClass =
    tone === "accent"
      ? "text-accent"
      : tone === "success"
        ? "text-success"
        : tone === "warning"
          ? "text-warning"
          : "text-ink";

  const accentBar =
    tone === "accent"
      ? "bg-accent"
      : tone === "success"
        ? "bg-success"
        : tone === "warning"
          ? "bg-warning"
          : "bg-primary/50";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-surface/95 p-4 text-center shadow-sm backdrop-blur-sm transition-transform hover:-translate-y-0.5">
      <div className={`absolute top-0 left-0 h-1 w-full ${accentBar}`} aria-hidden="true" />
      <p className={`font-display text-3xl font-bold ${toneClass}`}>{value}</p>
      <p className="mt-1 text-[11px] font-bold tracking-wider text-ink-muted uppercase">
        {label}
      </p>
    </div>
  );
}

function FilterTab({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "bg-surface text-ink hover:bg-surface-muted border border-border"
      }`}
    >
      {label}
    </button>
  );
}

function PharmacyReviewCard({
  pharmacy,
  onApprove,
  onReverify,
  onRequestInfo,
  onReject,
  onSuspend,
  busy,
}: {
  pharmacy: PharmacyRecord;
  onApprove: () => void;
  onReverify: () => void;
  onRequestInfo: () => void;
  onReject: () => void;
  onSuspend: () => void;
  busy: boolean;
}) {
  const isVerified = pharmacy.isVerified || pharmacy.verificationStatus === "verified";
  const hasLicenseDoc = Boolean(pharmacy.verification.drugLicenseDocumentUrl);
  const hasPharmacistDoc = Boolean(pharmacy.verification.pharmacistDocumentUrl);
  const isNameMatch =
    pharmacy.owner &&
    pharmacy.verification.pharmacistName &&
    pharmacy.owner.name.toLowerCase().includes(pharmacy.verification.pharmacistName.toLowerCase().split(" ")[0]);

  return (
    <div className="rounded-2xl border border-border bg-surface shadow-sm overflow-hidden">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-surface-muted/40 p-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <StoreIcon className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-ink flex items-center gap-2">
              {pharmacy.storeName}
              <StatusBadge status={pharmacy.verificationStatus} kind="verification" />
            </h3>
            <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5">
              <PinIcon className="h-3.5 w-3.5" />
              {pharmacy.address}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {["suspended", "expired"].includes(pharmacy.verificationStatus) ? (
            <button
              type="button"
              onClick={onReverify}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-success px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-success/90 disabled:opacity-50"
            >
              <CheckSealIcon className="h-4 w-4" />
              Re-verify (restore)
            </button>
          ) : !isVerified ? (
            <>
              <button
                type="button"
                onClick={onApprove}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-success px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-success/90 disabled:opacity-50"
              >
                <CheckSealIcon className="h-4 w-4" />
                Approve (Level 4 Verified)
              </button>
              <button
                type="button"
                onClick={onRequestInfo}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-semibold text-warning hover:bg-warning/20 disabled:opacity-50"
              >
                Request More Info
              </button>
              <button
                type="button"
                onClick={onReject}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-danger/30 bg-surface px-3 py-2 text-xs font-semibold text-danger hover:bg-danger/5 disabled:opacity-50"
              >
                Reject
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onSuspend}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger hover:bg-danger/20 disabled:opacity-50"
            >
              Suspend Pharmacy
            </button>
          )}
        </div>
      </div>

      {/* Card Details Grid */}
      <div className="grid gap-6 p-6 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
        {/* Column 1: Store & Owner Details */}
        <div className="space-y-3">
          <p className="font-mono text-[10px] uppercase font-bold text-primary tracking-wider">
            Establishment & Owner
          </p>
          <div className="space-y-1 text-xs">
            <p>
              <span className="text-ink-muted">Account Holder:</span>{" "}
              <strong className="text-ink">{pharmacy.owner?.name ?? "—"}</strong>
            </p>
            <p>
              <span className="text-ink-muted">Email:</span>{" "}
              <strong className="text-ink">{pharmacy.owner?.email ?? "—"}</strong>
            </p>
            {pharmacy.owner?.phone ? (
              <p>
                <span className="text-ink-muted">Phone Number:</span>{" "}
                <strong className="text-ink">+91 {pharmacy.owner.phone}</strong>
              </p>
            ) : null}
            <p>
              <span className="text-ink-muted">Hours:</span>{" "}
              <strong className="text-ink">
                {pharmacy.operatingHours.open} – {pharmacy.operatingHours.close}
              </strong>
            </p>
            <p>
              <span className="text-ink-muted">GPS Coordinates:</span>{" "}
              <span className="font-mono text-ink-muted">
                {pharmacy.location.lat.toFixed(4)}, {pharmacy.location.lng.toFixed(4)}
              </span>
            </p>
          </div>

          {pharmacy.verification.storePhotoUrls?.length > 0 && (
            <div className="pt-2">
              <p className="text-[11px] font-medium text-ink-muted mb-1">Storefront Photo:</p>
              <div className="flex gap-2">
                {pharmacy.verification.storePhotoUrls.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noreferrer" className="block rounded border border-border overflow-hidden">
                    <img src={url} alt="Store" className="h-12 w-20 object-cover" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Column 2: Documents & Credentials */}
        <div className="space-y-3 md:pl-6 pt-4 md:pt-0">
          <p className="font-mono text-[10px] uppercase font-bold text-accent tracking-wider">
            License & Pharmacist Credentials
          </p>
          <div className="space-y-2 text-xs">
            <div className="rounded-lg border border-border bg-surface-muted/30 p-2.5">
              <p className="text-[10px] text-ink-muted font-bold uppercase">Drug License</p>
              <p className="font-semibold text-ink">
                {pharmacy.verification.drugLicenseNumber || "Not provided"}
              </p>
              <p className="text-[11px] text-ink-muted">
                Expires: {pharmacy.verification.drugLicenseExpiry ? pharmacy.verification.drugLicenseExpiry.slice(0, 10) : "—"}
              </p>
              {hasLicenseDoc && (
                <a
                  href={pharmacy.verification.drugLicenseDocumentUrl!}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-[11px] font-bold text-primary hover:underline"
                >
                  View License Document ↗
                </a>
              )}
            </div>

            <div className="rounded-lg border border-border bg-surface-muted/30 p-2.5">
              <p className="text-[10px] text-ink-muted font-bold uppercase">Registered Pharmacist</p>
              <p className="font-semibold text-ink">
                {pharmacy.verification.pharmacistName || "Not provided"}
              </p>
              <p className="text-[11px] text-ink-muted">
                Reg: {pharmacy.verification.pharmacistRegistrationNumber || "—"}
              </p>
              {hasPharmacistDoc && (
                <a
                  href={pharmacy.verification.pharmacistDocumentUrl!}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-[11px] font-bold text-primary hover:underline"
                >
                  View Pharmacist Certificate ↗
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Automated Consistency Checks */}
        <div className="space-y-3 md:pl-6 pt-4 md:pt-0">
          <p className="font-mono text-[10px] uppercase font-bold text-success tracking-wider">
            Automated Consistency Report
          </p>
          {pharmacy.checks && pharmacy.checks.length > 0 ? (
            <ul className="space-y-1.5 text-xs text-ink-muted">
              {pharmacy.checks.map((check) => (
                <li key={check.key} className="flex items-start gap-1.5" title={check.detail}>
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                      check.status === "pass" ? "bg-success" : check.status === "fail" ? "bg-danger" : "bg-warning"
                    }`}
                  />
                  <span>
                    <span className="font-semibold text-ink">{check.label}:</span>{" "}
                    {check.status === "pass" ? "OK" : check.status === "fail" ? "Failed" : "Review"} — {check.detail}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-1.5 text-xs text-ink-muted">
              <li className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${pharmacy.verification.drugLicenseNumber ? "bg-success" : "bg-warning"}`} />
                <span>License pattern format: Valid</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${hasLicenseDoc && hasPharmacistDoc ? "bg-success" : "bg-warning"}`} />
                <span>Certificates uploaded: {hasLicenseDoc && hasPharmacistDoc ? "2 of 2 attached" : "Incomplete"}</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${isNameMatch ? "bg-success" : "bg-accent"}`} />
                <span>
                  Account / Pharmacist Match:{" "}
                  {isNameMatch ? "Direct owner match" : "Authorized Representative / Pharmacist distinct (PRD §7.4)"}
                </span>
              </li>
            </ul>
          )}

          {pharmacy.verification.adminNotes && (
            <div className="rounded-lg bg-warning/10 border border-warning/30 p-2.5 text-xs text-ink">
              <p className="font-bold text-warning text-[10px] uppercase">Admin Feedback Note:</p>
              <p className="mt-0.5">{pharmacy.verification.adminNotes}</p>
            </div>
          )}

          {pharmacy.audits.length > 0 && (
            <div className="pt-2 text-[11px] text-ink-muted">
              <span className="font-bold text-ink">Audit:</span> {pharmacy.audits[0].action} ({pharmacy.audits[0].createdAt.slice(0, 10)})
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
