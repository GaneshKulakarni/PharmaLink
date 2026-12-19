"use client";

import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  CheckSealIcon,
  ClockIcon,
  FlaskIcon,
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
}

interface OrdersResponse {
  pharmacy: PharmacySummary | null;
  orders: OrderDTO[];
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function PharmacyOrders() {
  const [data, setData] = useState<OrdersResponse | null>(null);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState<"fulfilled" | "mismatched" | null>(
    null
  );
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
      // ignore
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 6000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const cancelOrder = async (orderId: string) => {
    if (!window.confirm("Cancel this reservation? The patient will be notified and stock released.")) return;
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

  if (!data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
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

  const active = data.orders.filter(
    (o) => o.status === "awaiting_pickup"
  );
  const recent = data.orders.filter((o) => o.status !== "awaiting_pickup");

  return (
    <div className="space-y-6">
      {/* Stats card */}
      <div className="grid grid-cols-3 gap-3 rounded-2xl border border-border bg-surface p-4 text-center">
        <Stat label="Active pickups" value={active.length.toString()} tone="accent" />
        <Stat
          label="Reliability"
          value={`${data.pharmacy.reliabilityScore}/100`}
          tone="primary"
        />
        <Stat
          label="Confirmation accuracy"
          value={`${data.pharmacy.confirmationAccuracy}%`}
          tone="muted"
        />
      </div>

      {/* Pickup verification */}
      <section className="overflow-hidden rounded-2xl border border-accent/30 bg-accent/5 p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <ShieldCheckIcon className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 className="font-display text-lg font-semibold text-ink">
              Verify pickup at the counter
            </h3>
            <p className="mt-0.5 text-sm text-ink-muted">
              Ask the patient for their 4–6 digit code, then mark fulfilled or
              mismatched. Reliability is updated automatically.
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
            className="font-mono h-11 rounded-lg border border-border bg-surface px-3 text-center text-lg font-semibold tracking-[0.3em] text-ink focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => verify("fulfilled")}
            disabled={verifying !== null}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60"
          >
            {verifying === "fulfilled" ? "Saving…" : "Fulfilled"}
            <CheckSealIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => verify("mismatched")}
            disabled={verifying !== null}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-danger/30 bg-surface px-4 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/5 disabled:opacity-60"
          >
            {verifying === "mismatched" ? "Saving…" : "Mismatched"}
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {feedback ? (
          <p
            role="status"
            className="mt-3 text-sm text-success"
          >
            {feedback}
          </p>
        ) : null}
      </section>

      {/* Active pickups */}
      <section>
        <h3 className="font-display text-lg font-semibold text-ink">
          Active pickups
        </h3>
        {active.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              tone="primary"
              icon={<FlaskIcon className="h-7 w-7" />}
              title="No active pickups"
              body="When a patient confirms your store, their pickup code appears here."
            />
          </div>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {active.map((order) => (
              <OrderCard key={order.id} order={order} onCancel={() => void cancelOrder(order.id)} />
            ))}
          </ul>
        )}
      </section>

      {/* Recent */}
      {recent.length > 0 ? (
        <section>
          <h3 className="font-display text-lg font-semibold text-ink">
            Recent
          </h3>
          <ul className="mt-3 grid gap-2">
            {recent.slice(0, 8).map((order) => (
              <li
                key={order.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-mono font-semibold text-ink">
                    #{order.pickupCode}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {order.items.length} item
                    {order.items.length === 1 ? "" : "s"} ·{" "}
                    {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <StatusBadge status={order.status} kind="order" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "primary" | "accent" | "muted";
}) {
  const toneClass =
    tone === "primary"
      ? "text-primary"
      : tone === "accent"
        ? "text-accent"
        : "text-ink-muted";
  return (
    <div>
      <p className={`font-display text-2xl font-semibold ${toneClass}`}>
        {value}
      </p>
      <p className="mt-0.5 text-xs font-medium tracking-wide text-ink-muted uppercase">
        {label}
      </p>
    </div>
  );
}

function OrderCard({ order, onCancel }: { order: OrderDTO; onCancel: () => void }) {
  const expires = new Date(order.reservationExpiresAt);
  const minutesLeft = Math.max(0, Math.floor((expires.getTime() - Date.now()) / 60_000));
  const expiresLabel =
    minutesLeft === 0
      ? "expiring now"
      : minutesLeft < 60
        ? `expires in ${minutesLeft} min`
        : `expires in ${Math.floor(minutesLeft / 60)}h ${minutesLeft % 60}m`;
  return (
    <li className="rounded-2xl border border-primary/30 bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-3xl font-semibold tracking-[0.3em] text-primary">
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
            <span className="font-medium text-ink">{item.name}</span> ×{" "}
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
        className="mt-3 rounded-lg border border-danger/30 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/5"
      >
        Cancel reservation
      </button>
    </li>
  );
}
