"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  CheckSealIcon,
  ClockIcon,
  FlaskIcon,
  SearchIcon,
  ShieldCheckIcon,
  StoreIcon,
} from "@/components/icons";

interface OrderDTO {
  id: string;
  requestId: string;
  pickupCode: string;
  status: string;
  reservationExpiresAt: string;
  fulfilledAt: string | null;
  createdAt: string;
  items: { name: string; quantity: number }[];
}

interface PharmacySummary {
  id: string;
  storeName: string;
  reliabilityScore: number;
  confirmationAccuracy: number;
  averageResponseSeconds?: number;
  totalOrders?: number;
  verificationStatus?: string;
}

interface PharmacyAnalytics {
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
}

interface OrdersResponse {
  pharmacy: PharmacySummary | null;
  analytics: PharmacyAnalytics | null;
  orders: OrderDTO[];
}

type OrderTab = "active" | "completed" | "issues" | "all";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function PharmacyOrders() {
  const [data, setData] = useState<OrdersResponse | null>(null);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState<"fulfilled" | "mismatched" | null>(
    null
  );
  const [tab, setTab] = useState<OrderTab>("active");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/pharmacy/orders", { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (response.ok && body?.data) {
        setData(body.data);
      }
    } catch {
      // ignore transient poll failures
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 6000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const cancelOrder = async (orderId: string) => {
    if (
      !window.confirm(
        "Cancel this reservation? The patient will be notified and stock released."
      )
    ) {
      return;
    }
    setError(null);
    try {
      const response = await fetch(`/api/pharmacy/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not cancel the reservation.");
        return;
      }
      setFeedback("Reservation cancelled. Patient notified.");
      await refresh();
    } catch {
      setError("Network error while cancelling. Try again.");
    }
  };

  const verify = async (outcome: "fulfilled" | "mismatched") => {
    if (!/^\d{4,6}$/.test(code.trim())) {
      setError("Enter the 4–6 digit pickup code from the patient.");
      return;
    }
    setVerifying(outcome);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/orders/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickupCode: code.trim(), outcome }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not verify the pickup.");
        return;
      }
      const newScore = body.data?.reliability?.reliabilityScore ?? null;
      setFeedback(
        outcome === "fulfilled"
          ? `Marked fulfilled. Reliability: ${newScore ?? "—"}.`
          : `Marked mismatched. Reliability: ${newScore ?? "—"} (−${Math.abs(
              body.data?.reliability?.delta ?? 0
            )}).`
      );
      setCode("");
      await refresh();
    } catch {
      setError("Network error while verifying. Try again.");
    } finally {
      setVerifying(null);
    }
  };

  const orders = useMemo(() => data?.orders ?? [], [data?.orders]);

  const active = useMemo(
    () => orders.filter((o) => o.status === "awaiting_pickup"),
    [orders]
  );
  const completed = useMemo(
    () => orders.filter((o) => o.status === "fulfilled"),
    [orders]
  );
  const issues = useMemo(
    () =>
      orders.filter((o) =>
        ["mismatched", "no_show", "cancelled"].includes(o.status)
      ),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    const base =
      tab === "active"
        ? active
        : tab === "completed"
          ? completed
          : tab === "issues"
            ? issues
            : orders;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.pickupCode.includes(q) ||
        o.items.some((item) => item.name.toLowerCase().includes(q)) ||
        o.status.toLowerCase().includes(q)
    );
  }, [tab, active, completed, issues, orders, query]);

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-3xl" />
        <Skeleton className="h-36 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (!data.pharmacy) {
    return (
      <EmptyState
        tone="accent"
        icon={<StoreIcon className="h-7 w-7" />}
        title="No pharmacy profile yet"
        body="Create your store profile first to start receiving and verifying orders."
      />
    );
  }

  const score = data.pharmacy.reliabilityScore;
  const scoreLabel =
    score >= 90 ? "Excellent" : score >= 75 ? "Good" : "Needs attention";
  const scoreTone =
    score >= 90
      ? "text-success"
      : score >= 75
        ? "text-warning"
        : "text-danger";
  const barTone =
    score >= 90
      ? "bg-success"
      : score >= 75
        ? "bg-warning"
        : "bg-danger";

  const analytics = data.analytics ?? {
    activeCount: active.length,
    fulfilledCount: completed.length,
    mismatchCount: orders.filter((o) => o.status === "mismatched").length,
    noShowCount: orders.filter((o) => o.status === "no_show").length,
    cancelledCount: orders.filter((o) => o.status === "cancelled").length,
    fulfillmentRatePercent: 100,
    totalResponses: 0,
    answeredCount: 0,
    responseRatePercent: 100,
    avgResponseSeconds: data.pharmacy.averageResponseSeconds ?? 0,
  };

  const totalOutcomeCount =
    analytics.fulfilledCount +
    analytics.mismatchCount +
    analytics.noShowCount +
    analytics.cancelledCount;

  const pct = (n: number) =>
    totalOutcomeCount > 0 ? Math.round((n / totalOutcomeCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Reliability & Performance Dashboard */}
      <section className="overflow-hidden rounded-3xl border border-border bg-surface/95 p-6 shadow-sm backdrop-blur-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
              Reliability dashboard
            </p>
            <h2 className="font-display mt-1 text-xl font-bold text-ink">
              {data.pharmacy.storeName}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Live fulfillment accuracy, response speed, and counter order outcomes.
            </p>
          </div>
          <div className="text-right">
            <div className="flex items-baseline justify-end gap-1.5">
              <span className={`font-display text-4xl font-bold ${scoreTone}`}>
                {score}
              </span>
              <span className="font-mono text-xs text-ink-muted">/100</span>
            </div>
            <span
              className={`inline-flex rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${scoreTone}`}
            >
              {scoreLabel}
            </span>
          </div>
        </div>

        {/* Reliability progress bar */}
        <div className="mt-4">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barTone}`}
              style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
            />
          </div>
        </div>

        {/* 4 Key Reliability Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricTile
            label="Fulfillment rate"
            value={`${analytics.fulfillmentRatePercent}%`}
            sub={`${analytics.fulfilledCount} fulfilled`}
            tone="success"
          />
          <MetricTile
            label="Response rate"
            value={`${analytics.responseRatePercent}%`}
            sub={`${analytics.answeredCount}/${analytics.totalResponses} requests`}
            tone="primary"
          />
          <MetricTile
            label="Avg response"
            value={formatDuration(analytics.avgResponseSeconds)}
            sub="to patient pings"
            tone="accent"
          />
          <MetricTile
            label="Confirmation accuracy"
            value={`${data.pharmacy.confirmationAccuracy}%`}
            sub={`${data.pharmacy.totalOrders ?? orders.length} total orders`}
            tone="muted"
          />
        </div>

        {/* Outcome Breakdown Stacked Bar */}
        <div className="mt-5 rounded-2xl border border-border bg-surface-muted/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-ink">Order outcome breakdown</span>
            <span className="text-ink-muted">
              {totalOutcomeCount} resolved order{totalOutcomeCount === 1 ? "" : "s"} ·{" "}
              {analytics.activeCount} active
            </span>
          </div>
          {totalOutcomeCount > 0 ? (
            <>
              <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface">
                {analytics.fulfilledCount > 0 ? (
                  <div
                    className="h-full bg-success"
                    style={{ width: `${pct(analytics.fulfilledCount)}%` }}
                    title={`Fulfilled: ${analytics.fulfilledCount}`}
                  />
                ) : null}
                {analytics.mismatchCount > 0 ? (
                  <div
                    className="h-full bg-danger"
                    style={{ width: `${pct(analytics.mismatchCount)}%` }}
                    title={`Mismatched: ${analytics.mismatchCount}`}
                  />
                ) : null}
                {analytics.noShowCount > 0 ? (
                  <div
                    className="h-full bg-warning"
                    style={{ width: `${pct(analytics.noShowCount)}%` }}
                    title={`No-show: ${analytics.noShowCount}`}
                  />
                ) : null}
                {analytics.cancelledCount > 0 ? (
                  <div
                    className="h-full bg-ink-muted/50"
                    style={{ width: `${pct(analytics.cancelledCount)}%` }}
                    title={`Cancelled: ${analytics.cancelledCount}`}
                  />
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-success" />
                  Fulfilled: <strong className="text-ink">{analytics.fulfilledCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                  Mismatch: <strong className="text-ink">{analytics.mismatchCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-warning" />
                  No-show: <strong className="text-ink">{analytics.noShowCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-ink-muted/50" />
                  Cancelled: <strong className="text-ink">{analytics.cancelledCount}</strong>
                </span>
              </div>
            </>
          ) : (
            <p className="mt-2 text-xs text-ink-muted">
              No resolved orders yet. Fulfill your first counter pickup to populate outcome analytics.
            </p>
          )}
        </div>
      </section>

      {/* Pickup verification */}
      <section className="overflow-hidden rounded-3xl border border-accent/30 bg-accent/5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <ShieldCheckIcon className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 className="font-display text-lg font-bold text-ink">
              Verify pickup at the counter
            </h3>
            <p className="mt-0.5 text-sm text-ink-muted">
              Ask the patient for their 4–6 digit code, then mark fulfilled or
              mismatched. Reliability updates automatically.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter pickup code"
            value={code}
            onChange={(event) =>
              setCode(event.target.value.replace(/\D/g, ""))
            }
            className="h-11 rounded-xl border border-border bg-surface px-3 text-center font-mono text-lg font-bold tracking-[0.3em] text-ink focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => verify("fulfilled")}
            disabled={verifying !== null}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-success px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60"
          >
            {verifying === "fulfilled" ? "Saving…" : "Fulfilled"}
            <CheckSealIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => verify("mismatched")}
            disabled={verifying !== null}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-danger/35 bg-surface px-4 py-2.5 text-sm font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
          >
            {verifying === "mismatched" ? "Saving…" : "Mismatched"}
          </button>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
          >
            {error}
          </p>
        ) : null}
        {feedback ? (
          <p
            role="status"
            className="mt-3 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-xs font-semibold text-success"
          >
            {feedback}
          </p>
        ) : null}
      </section>

      {/* Orders Tabs + Search */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <OrderTabButton
              label={`Active (${active.length})`}
              active={tab === "active"}
              onClick={() => setTab("active")}
            />
            <OrderTabButton
              label={`Completed (${completed.length})`}
              active={tab === "completed"}
              onClick={() => setTab("completed")}
            />
            <OrderTabButton
              label={`Issues (${issues.length})`}
              active={tab === "issues"}
              onClick={() => setTab("issues")}
            />
            <OrderTabButton
              label={`All (${orders.length})`}
              active={tab === "all"}
              onClick={() => setTab("all")}
            />
          </div>

          <div className="relative w-full sm:w-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code or medicine…"
              aria-label="Search orders"
              className="h-10 w-full rounded-xl border border-border bg-surface pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
            />
          </div>
        </div>

        {visibleOrders.length === 0 ? (
          <EmptyState
            tone="primary"
            icon={<FlaskIcon className="h-7 w-7" />}
            title={
              tab === "active"
                ? "No active pickups"
                : tab === "completed"
                  ? "No completed orders yet"
                  : tab === "issues"
                    ? "No mismatches or cancellations"
                    : "No orders found"
            }
            body={
              query
                ? "Try clearing your search term."
                : tab === "active"
                  ? "When a patient confirms your store, their pickup code appears here."
                  : "Verified counter orders will appear in this list."
            }
          />
        ) : tab === "active" ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {visibleOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onCancel={() => void cancelOrder(order.id)}
              />
            ))}
          </ul>
        ) : (
          <ul className="space-y-2.5">
            {visibleOrders.map((order) => {
              const itemsSummary =
                order.items.length === 0
                  ? "Order items unavailable"
                  : order.items.length <= 2
                    ? order.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")
                    : `${order.items
                        .slice(0, 2)
                        .map((i) => `${i.name} ×${i.quantity}`)
                        .join(", ")} +${order.items.length - 2} more`;

              return (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 text-sm shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold tracking-wider text-ink">
                        #{order.pickupCode}
                      </span>
                      <StatusBadge status={order.status} kind="order" />
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-ink/90">
                      {itemsSummary}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Created {formatDateTime(order.createdAt)}
                      {order.fulfilledAt
                        ? ` · Fulfilled ${formatDateTime(order.fulfilledAt)}`
                        : ""}
                    </p>
                  </div>

                  {order.status === "awaiting_pickup" ? (
                    <button
                      type="button"
                      onClick={() => void cancelOrder(order.id)}
                      className="rounded-lg border border-danger/30 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/10"
                    >
                      Cancel
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function MetricTile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "success" | "primary" | "accent" | "muted";
}) {
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "primary"
        ? "text-primary"
        : tone === "accent"
          ? "text-accent"
          : "text-ink";

  return (
    <div className="rounded-2xl border border-border bg-surface-muted/45 p-3.5">
      <p className="text-[10px] font-bold tracking-wider text-ink-muted uppercase">
        {label}
      </p>
      <p className={`font-display mt-1 text-2xl font-bold ${toneClass}`}>
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-ink-muted">{sub}</p>
    </div>
  );
}

function OrderTabButton({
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
      className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
        active
          ? "border-primary bg-primary text-primary-foreground shadow-sm"
          : "border-border bg-surface text-ink hover:border-primary/40 hover:bg-surface-muted"
      }`}
    >
      {label}
    </button>
  );
}

function OrderCard({
  order,
  onCancel,
}: {
  order: OrderDTO;
  onCancel: () => void;
}) {
  const expires = new Date(order.reservationExpiresAt);
  const minutesLeft = Math.max(
    0,
    Math.floor((expires.getTime() - Date.now()) / 60_000)
  );
  const expiresLabel =
    minutesLeft === 0
      ? "expiring now"
      : minutesLeft < 60
        ? `expires in ${minutesLeft} min`
        : `expires in ${Math.floor(minutesLeft / 60)}h ${minutesLeft % 60}m`;
  return (
    <li className="rounded-2xl border border-primary/35 bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-3xl font-bold tracking-[0.3em] text-primary">
            {order.pickupCode}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted">
            <ClockIcon className="h-3.5 w-3.5" />
            {expiresLabel}
          </p>
        </div>
        <StatusBadge status="awaiting_pickup" kind="order" />
      </div>
      <ul className="mt-3 space-y-1 text-xs text-ink-muted">
        {order.items.slice(0, 3).map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span className="font-semibold text-ink">{item.name}</span> ×{" "}
            {item.quantity}
          </li>
        ))}
        {order.items.length > 3 ? (
          <li className="text-ink-muted/80">
            +{order.items.length - 3} more
          </li>
        ) : null}
      </ul>
      <button
        type="button"
        onClick={onCancel}
        className="mt-3 rounded-lg border border-danger/30 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/10"
      >
        Cancel reservation
      </button>
    </li>
  );
}
