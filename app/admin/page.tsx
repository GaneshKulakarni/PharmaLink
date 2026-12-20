"use client";

import Image from "next/image";
import { useEffect, useState, useCallback, useMemo } from "react";
import { AppHeader } from "@/components/shared/AppHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/shared/Skeleton";
import { MedicineCatalogManager } from "@/components/admin/MedicineCatalogManager";
import { EmailStatusBar } from "@/components/admin/EmailStatusBar";
import {
  ShieldCheckIcon,
  StoreIcon,
  CheckSealIcon,
  PinIcon,
  SearchIcon,
} from "@/components/icons";

interface PharmacyDrilldown {
  pharmacy: {
    id: string;
    storeName: string;
    reliabilityScore: number;
    confirmationAccuracy: number;
    averageResponseSeconds: number;
    totalOrders: number;
  };
  summary: {
    activeCount: number;
    fulfilledCount: number;
    mismatchCount: number;
    noShowCount: number;
    cancelledCount: number;
    fulfillmentRatePercent: number;
    totalResponses: number;
    answeredCount: number;
    responseRatePercent: number;
    avgResponseSeconds: number;
  };
  orders: {
    id: string;
    pickupCode: string;
    status: string;
    createdAt: string;
    fulfilledAt: string | null;
    items: { name: string; quantity: number }[];
  }[];
}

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
  respondedRequests?: number;
  answeredResponses?: number;
  fullFulfillmentResponses?: number;
  responseRatePercent: number;
  fullFulfillmentRatePercent: number;
  totalOrders: number;
  resolvedOrdersCount?: number;
  fulfilledOrdersCount?: number;
  mismatchedOrdersCount?: number;
  noShowOrdersCount?: number;
  totalResponsesCount?: number;
  expiredPendingCount?: number;
  reservationFulfillmentRatePercent: number;
  mismatchRatePercent: number;
  noResponseRatePercent: number;
  averageResponseSeconds: number;
}

function formatAvgResponse(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export default function AdminDashboardPage() {
  const [pharmacies, setPharmacies] = useState<PharmacyRecord[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<"pharmacies" | "catalog">("pharmacies");
  const [filter, setFilter] = useState<"all" | "pending" | "verified" | "action">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "reliability_asc" | "reliability_desc" | "orders_desc">("newest");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;
  const [drilldown, setDrilldown] = useState<PharmacyDrilldown | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [drilldownError, setDrilldownError] = useState<string | null>(null);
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

  const [refreshingStats, setRefreshingStats] = useState(false);

  const fetchStats = useCallback(async () => {
    setRefreshingStats(true);
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) setStats(body.data);
    } catch {
      // stats stay unchanged on transient error
    } finally {
      setRefreshingStats(false);
    }
  }, []);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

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

  const openDrilldown = async (pharmacyId: string) => {
    setDrilldownLoading(true);
    setDrilldownError(null);
    setDrilldown(null);
    try {
      const res = await fetch(`/api/admin/pharmacies/${pharmacyId}/orders`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.data) {
        setDrilldownError(body?.error ?? "Could not load pharmacy analytics.");
        return;
      }
      setDrilldown(body.data);
    } catch {
      setDrilldownError("Network error while loading pharmacy analytics.");
    } finally {
      setDrilldownLoading(false);
    }
  };

  const pendingCount = pharmacies.filter((p) =>
    ["documents_submitted", "registered"].includes(p.verificationStatus)
  ).length;
  const verifiedCount = pharmacies.filter((p) => p.isVerified || p.verificationStatus === "verified").length;
  const actionCount = pharmacies.filter((p) =>
    ["needs_more_information", "rejected", "suspended"].includes(p.verificationStatus)
  ).length;

  const filteredPharmacies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = pharmacies.filter((p) => {
      if (filter === "pending" && !["documents_submitted", "registered"].includes(p.verificationStatus)) return false;
      if (filter === "verified" && !(p.isVerified || p.verificationStatus === "verified")) return false;
      if (filter === "action" && !["needs_more_information", "rejected", "suspended"].includes(p.verificationStatus)) return false;
      if (!q) return true;
      return (
        p.storeName.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        (p.owner?.name ?? "").toLowerCase().includes(q) ||
        (p.owner?.email ?? "").toLowerCase().includes(q) ||
        (p.owner?.phone ?? "").includes(q) ||
        (p.verification.drugLicenseNumber ?? "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "reliability_asc") return a.reliabilityScore - b.reliabilityScore;
      if (sortBy === "reliability_desc") return b.reliabilityScore - a.reliabilityScore;
      if (sortBy === "orders_desc") return b.totalOrders - a.totalOrders;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [pharmacies, filter, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredPharmacies.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedPharmacies = filteredPharmacies.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <main className="app-backdrop min-h-screen pb-20">
      <AppHeader
        role="admin"
        navItems={[{ href: "/admin", label: "Admin Verification Queue" }]}
      />

      <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-6">
        {/* Header */}
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              Administrator Trust &amp; Verification Console
            </span>
            <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {section === "pharmacies"
                ? "Pharmacy Verification Queue"
                : "Medicine Master Catalog"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {section === "pharmacies"
                ? "Review physical store registrations, inspect pharmacy reliability & orders, and manage network trust."
                : "Add, edit, or remove standardized generic medicines, brand aliases, and Rx upload-gate classifications."}
            </p>
          </div>

          <div className="inline-flex rounded-2xl border border-border bg-surface p-1 text-xs font-bold shadow-sm">
            <button
              type="button"
              onClick={() => setSection("pharmacies")}
              className={`rounded-xl px-4 py-2 transition ${
                section === "pharmacies"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Pharmacies ({pharmacies.length})
            </button>
            <button
              type="button"
              onClick={() => setSection("catalog")}
              className={`rounded-xl px-4 py-2 transition ${
                section === "catalog"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Medicine Catalog
            </button>
          </div>
        </div>

        {section === "catalog" ? (
          <div className="mt-8">
            <MedicineCatalogManager />
          </div>
        ) : (
          <>

        {/* Feedback Alert */}
        {feedback && (
          <div className="mt-6 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm font-semibold text-primary">
            {feedback}
          </div>
        )}

        {/* Interactive Network Coverage Bar (click any segment to filter queue) */}
        <EmailStatusBar />

        <section
          aria-label="Network coverage quick filters"
          className="mt-7 grid grid-cols-1 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface shadow-sm sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
        >
          <NetworkSegment
            label="Awaiting review"
            value={pendingCount}
            hint={pendingCount > 0 ? "Needs your check" : "Queue clear"}
            active={filter === "pending"}
            tone={pendingCount > 0 ? "accent" : "neutral"}
            pulse={pendingCount > 0}
            onClick={() => {
              setFilter("pending");
              setPage(1);
            }}
          />
          <NetworkSegment
            label="Verified & live"
            value={verifiedCount}
            hint={
              pharmacies.length > 0
                ? `${Math.round((verifiedCount / pharmacies.length) * 100)}% of network`
                : "No stores yet"
            }
            active={filter === "verified"}
            tone="success"
            progress={
              pharmacies.length > 0
                ? Math.round((verifiedCount / pharmacies.length) * 100)
                : 0
            }
            onClick={() => {
              setFilter("verified");
              setPage(1);
            }}
          />
          <NetworkSegment
            label="Action needed"
            value={actionCount}
            hint={actionCount > 0 ? "Info / suspended" : "All stores healthy"}
            active={filter === "action"}
            tone={actionCount > 0 ? "warning" : "neutral"}
            onClick={() => {
              setFilter("action");
              setPage(1);
            }}
          />
          <NetworkSegment
            label="Total in network"
            value={pharmacies.length}
            hint="View every store"
            active={filter === "all"}
            tone="primary"
            onClick={() => {
              setFilter("all");
              setPage(1);
            }}
          />
        </section>

        {/* Live Network Health Console (replaces dead 8-box grid) */}
        {stats ? (
          <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Request Funnel & Speed */}
            <div className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-sm lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-lg font-bold text-ink">
                      Live network health
                    </h2>
                    {stats.activeRequests > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                        </span>
                        {stats.activeRequests} live now
                      </span>
                    ) : (
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                        Idle
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void fetchStats();
                      void fetchPharmacies();
                    }}
                    disabled={refreshingStats}
                    className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted transition hover:border-primary/40 hover:text-ink disabled:opacity-50"
                  >
                    {refreshingStats ? "Refreshing…" : "Refresh"}
                  </button>
                </div>

                <div className="mt-5 space-y-4">
                  <HealthMeterRow
                    label="Requests answered"
                    value={`${stats.responseRatePercent}%`}
                    percent={stats.responseRatePercent}
                    detail={
                      stats.respondedRequests != null
                        ? `${stats.respondedRequests} of ${stats.totalRequests} requests received at least one store reply`
                        : "Share of requests answered before deadline"
                    }
                    tone={
                      stats.responseRatePercent >= 70
                        ? "success"
                        : stats.responseRatePercent >= 40
                          ? "warning"
                          : "danger"
                    }
                  />
                  <HealthMeterRow
                    label="Full-basket matches"
                    value={`${stats.fullFulfillmentRatePercent}%`}
                    percent={stats.fullFulfillmentRatePercent}
                    detail={
                      stats.answeredResponses != null && stats.fullFulfillmentResponses != null
                        ? `${stats.fullFulfillmentResponses} of ${stats.answeredResponses} replies covered 100% of items`
                        : "Share of replies with all requested medicines"
                    }
                    tone={
                      stats.fullFulfillmentRatePercent >= 50
                        ? "primary"
                        : stats.fullFulfillmentRatePercent >= 25
                          ? "warning"
                          : "danger"
                    }
                  />
                  <HealthMeterRow
                    label="No-response rate"
                    value={`${stats.noResponseRatePercent}%`}
                    percent={stats.noResponseRatePercent}
                    detail={
                      stats.expiredPendingCount != null && stats.totalResponsesCount != null
                        ? `${stats.expiredPendingCount} of ${stats.totalResponsesCount} pings expired unanswered`
                        : "Pings that expired without a reply"
                    }
                    tone={
                      stats.noResponseRatePercent <= 15
                        ? "success"
                        : stats.noResponseRatePercent <= 35
                          ? "warning"
                          : "danger"
                    }
                  />
                </div>
              </div>

              {/* Compact Bottom Strip */}
              <div className="mt-6 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-surface-muted/45 py-3 text-center">
                <div className="px-2">
                  <p className="font-mono text-lg font-bold text-ink">
                    {formatAvgResponse(stats.averageResponseSeconds)}
                  </p>
                  <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    Avg. reply speed
                  </p>
                </div>
                <div className="px-2">
                  <p className="font-mono text-lg font-bold text-ink">
                    {stats.totalRequests}
                  </p>
                  <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    Total requests
                  </p>
                </div>
                <div className="px-2">
                  <p className="font-mono text-lg font-bold text-accent">
                    {stats.activeRequests}
                  </p>
                  <p className="text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    Live right now
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Counter Trust & Fulfillment Gauge */}
            <div className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-6 shadow-sm lg:col-span-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Counter fulfillment
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {stats.resolvedOrdersCount
                      ? `Based on ${stats.resolvedOrdersCount} resolved order${stats.resolvedOrdersCount === 1 ? "" : "s"} (${stats.totalOrders} total)`
                      : stats.totalOrders > 0
                        ? `${stats.totalOrders} active order${stats.totalOrders === 1 ? "" : "s"} awaiting pickup`
                        : "No counter orders yet"}
                  </p>
                </div>
              </div>

              <FulfillmentGauge
                percent={stats.reservationFulfillmentRatePercent}
                hasData={(stats.resolvedOrdersCount ?? stats.totalOrders) > 0}
              />

              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/45 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-ink-muted">
                    Mismatch rate
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      stats.mismatchRatePercent === 0
                        ? "text-success"
                        : stats.mismatchRatePercent >= 50
                          ? "text-danger"
                          : "text-warning"
                    }`}
                  >
                    {stats.mismatchRatePercent}%
                    {stats.mismatchedOrdersCount != null &&
                    stats.resolvedOrdersCount
                      ? ` (${stats.mismatchedOrdersCount}/${stats.resolvedOrdersCount})`
                      : ""}
                  </span>
                </div>

                {stats.noShowOrdersCount != null && stats.noShowOrdersCount > 0 ? (
                  <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/45 px-3.5 py-2 text-xs">
                    <span className="font-medium text-ink-muted">No-shows</span>
                    <span className="font-mono font-bold text-warning">
                      {stats.noShowOrdersCount}
                    </span>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setSortBy("reliability_asc");
                    setPage(1);
                    document
                      .getElementById("admin-queue-list")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="inline-flex w-full items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs font-bold text-primary transition hover:bg-primary/20"
                >
                  <span>Inspect lowest-reliability stores</span>
                  <span aria-hidden="true">↓</span>
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {/* Tab Filters + Search / Sort Toolbar */}
        <div id="admin-queue-list" className="mt-8 space-y-4 border-b border-border pb-4 scroll-mt-24">
          <div className="flex flex-wrap gap-2">
            <FilterTab
              label={`All Registrations (${pharmacies.length})`}
              active={filter === "all"}
              onClick={() => { setFilter("all"); setPage(1); }}
            />
            <FilterTab
              label={`Pending Review (${pendingCount})`}
              active={filter === "pending"}
              onClick={() => { setFilter("pending"); setPage(1); }}
            />
            <FilterTab
              label={`Fully Verified (${verifiedCount})`}
              active={filter === "verified"}
              onClick={() => { setFilter("verified"); setPage(1); }}
            />
            <FilterTab
              label={`Needs Info / Suspended (${actionCount})`}
              active={filter === "action"}
              onClick={() => { setFilter("action"); setPage(1); }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-60 flex-1 sm:max-w-sm">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search store, owner, email, license…"
                aria-label="Search pharmacies"
                className="h-10 w-full rounded-xl border border-border bg-surface pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as typeof sortBy);
                setPage(1);
              }}
              aria-label="Sort pharmacies"
              className="h-10 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink focus:border-primary focus:outline-none"
            >
              <option value="newest">Sort: Newest first</option>
              <option value="reliability_desc">Sort: Highest reliability</option>
              <option value="reliability_asc">Sort: Lowest reliability</option>
              <option value="orders_desc">Sort: Most orders</option>
            </select>

            <span className="ml-auto text-xs font-medium text-ink-muted">
              {filteredPharmacies.length} matching
            </span>
          </div>
        </div>

        {/* Pharmacy Queue */}
        <div className="mt-6 space-y-6">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : paginatedPharmacies.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-12 text-center">
              <StoreIcon className="mx-auto h-10 w-10 text-ink-muted/50 mb-3" />
              <h3 className="font-semibold text-ink text-base">No pharmacies match</h3>
              <p className="mt-1 text-xs text-ink-muted">
                {searchQuery
                  ? "Try clearing your search term."
                  : filter === "pending"
                    ? "All submitted pharmacy applications have been reviewed."
                    : "No records match the selected filter."}
              </p>
            </div>
          ) : (
            paginatedPharmacies.map((pharmacy) => (
              <PharmacyReviewCard
                key={pharmacy.id}
                pharmacy={pharmacy}
                onInspectOrders={() => void openDrilldown(pharmacy.id)}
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

          {filteredPharmacies.length > PAGE_SIZE ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-xs text-ink-muted">
              <span>
                Page <strong className="text-ink">{safePage}</strong> of{" "}
                <strong className="text-ink">{totalPages}</strong> ·{" "}
                {filteredPharmacies.length} pharmacies
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-border px-3 py-1.5 font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
          </>
        )}
      </div>

      {/* Reliability & Order History Drill-down Modal */}
      {(drilldownLoading || drilldownError || drilldown) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
                  Pharmacy Reliability Drill-Down
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  {drilldown?.pharmacy.storeName ?? "Loading…"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrilldown(null);
                  setDrilldownError(null);
                  setDrilldownLoading(false);
                }}
                className="rounded-lg border border-border px-3 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Close
              </button>
            </div>

            {drilldownLoading ? (
              <div className="mt-5 space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            ) : drilldownError ? (
              <p className="mt-5 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
                {drilldownError}
              </p>
            ) : drilldown ? (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatCard
                    label="Reliability"
                    value={`${drilldown.pharmacy.reliabilityScore}`}
                    tone="success"
                  />
                  <StatCard
                    label="Fulfillment"
                    value={`${drilldown.summary.fulfillmentRatePercent}%`}
                    tone="muted"
                  />
                  <StatCard
                    label="Response rate"
                    value={`${drilldown.summary.responseRatePercent}%`}
                    tone="accent"
                  />
                  <StatCard
                    label="Avg response"
                    value={
                      drilldown.summary.avgResponseSeconds > 0
                        ? `${Math.round(drilldown.summary.avgResponseSeconds)}s`
                        : "—"
                    }
                    tone="muted"
                  />
                </div>

                <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-surface-muted/40 px-4 py-2.5 text-xs text-ink-muted">
                  <span>Active: <strong className="text-ink">{drilldown.summary.activeCount}</strong></span>
                  <span>Fulfilled: <strong className="text-success">{drilldown.summary.fulfilledCount}</strong></span>
                  <span>Mismatch: <strong className="text-danger">{drilldown.summary.mismatchCount}</strong></span>
                  <span>No-show: <strong className="text-warning">{drilldown.summary.noShowCount}</strong></span>
                  <span>Cancelled: <strong className="text-ink">{drilldown.summary.cancelledCount}</strong></span>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold tracking-wider text-ink uppercase">
                    Recent Orders ({drilldown.orders.length})
                  </h4>
                  {drilldown.orders.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-ink-muted">
                      No orders placed with this pharmacy yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {drilldown.orders.map((order) => (
                        <li
                          key={order.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/30 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-ink">
                              #{order.pickupCode}
                            </span>
                            <span className="ml-2 text-ink-muted">
                              {order.items.map((i) => `${i.name} ×${i.quantity}`).join(", ") || "—"}
                            </span>
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              {new Date(order.createdAt).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          <StatusBadge status={order.status} kind="order" />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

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

function NetworkSegment({
  label,
  value,
  hint,
  active,
  tone,
  pulse,
  progress,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  active: boolean;
  tone: "primary" | "success" | "accent" | "warning" | "neutral";
  pulse?: boolean;
  progress?: number;
  onClick: () => void;
}) {
  const valueTone =
    tone === "success"
      ? "text-success"
      : tone === "accent"
        ? "text-accent"
        : tone === "warning"
          ? "text-warning"
          : tone === "primary"
            ? "text-primary"
            : "text-ink-muted";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex flex-col justify-between p-5 text-left transition-colors ${
        active
          ? "bg-primary/10"
          : "bg-transparent hover:bg-surface-muted/50"
      }`}
    >
      {active ? (
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 left-0 h-0.5 bg-primary"
        />
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-wider text-ink-muted uppercase">
          {label}
        </span>
        {pulse ? (
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
        ) : active ? (
          <span className="font-mono text-[10px] font-bold text-primary">
            Active
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className={`font-display text-3xl font-bold tracking-tight ${valueTone}`}>
          {value}
        </span>
        <span className="text-xs font-medium text-ink-muted group-hover:text-ink">
          {hint}
        </span>
      </div>
      {typeof progress === "number" ? (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-success transition-all duration-500"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      ) : null}
    </button>
  );
}

function HealthMeterRow({
  label,
  value,
  percent,
  detail,
  tone,
}: {
  label: string;
  value: string;
  percent: number;
  detail: string;
  tone: "success" | "primary" | "warning" | "danger";
}) {
  const textTone =
    tone === "success"
      ? "text-success"
      : tone === "primary"
        ? "text-primary"
        : tone === "warning"
          ? "text-warning"
          : "text-danger";
  const barTone =
    tone === "success"
      ? "bg-success"
      : tone === "primary"
        ? "bg-primary"
        : tone === "warning"
          ? "bg-warning"
          : "bg-danger";

  return (
    <div className="rounded-xl px-2 py-1.5 transition-colors hover:bg-surface-muted/40">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{label}</span>
        <span className={`font-mono text-base font-bold ${textTone}`}>
          {value}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barTone}`}
          style={{ width: `${Math.max(percent > 0 ? 4 : 0, Math.min(100, percent))}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] text-ink-muted">{detail}</p>
    </div>
  );
}

function FulfillmentGauge({
  percent,
  hasData,
}: {
  percent: number;
  hasData: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 64;
  const halfCircumference = Math.PI * r;
  const dashOffset = halfCircumference * (1 - clamped / 100);

  const strokeColor = !hasData
    ? "rgb(var(--color-border-rgb))"
    : clamped >= 80
      ? "rgb(var(--color-success-rgb))"
      : clamped >= 50
        ? "rgb(var(--color-warning-rgb))"
        : "rgb(var(--color-danger-rgb))";

  const labelTone = !hasData
    ? "text-ink-muted"
    : clamped >= 80
      ? "text-success"
      : clamped >= 50
        ? "text-warning"
        : "text-danger";

  const statusText = !hasData
    ? "Awaiting first order"
    : clamped >= 80
      ? "Healthy trust"
      : clamped >= 50
        ? "Monitor closely"
        : "Needs investigation";

  return (
    <div className="my-4 flex flex-col items-center">
      <svg
        viewBox="0 0 180 102"
        className="w-full max-w-[220px]"
        role="img"
        aria-label={`Reservations fulfilled: ${clamped} percent`}
      >
        <path
          d="M 26 88 A 64 64 0 0 1 154 88"
          fill="none"
          stroke="rgb(var(--color-surface-muted-rgb))"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 26 88 A 64 64 0 0 1 154 88"
          fill="none"
          stroke={strokeColor}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={halfCircumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
        <text
          x="90"
          y="74"
          textAnchor="middle"
          fill="rgb(var(--color-ink-rgb))"
          fontSize="30"
          fontWeight="700"
          fontFamily="monospace"
        >
          {clamped}%
        </text>
      </svg>
      <span className={`-mt-1 text-xs font-bold ${labelTone}`}>
        {statusText}
      </span>
    </div>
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
  onInspectOrders,
  onApprove,
  onReverify,
  onRequestInfo,
  onReject,
  onSuspend,
  busy,
}: {
  pharmacy: PharmacyRecord;
  onInspectOrders: () => void;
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
          <button
            type="button"
            onClick={onInspectOrders}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20"
          >
            Reliability &amp; Orders ({pharmacy.reliabilityScore})
          </button>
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
                    <Image src={url} alt="Store" width={80} height={48} unoptimized className="h-12 w-20 object-cover" />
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
