"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { BellIcon, ShieldCheckIcon, SparkIcon, StoreIcon } from "@/components/icons";

interface IncomingRequest {
  responseId: string;
  requestId: string;
  distanceKm: number;
  pickupBy: string;
  status: string;
  prescriptionUrls?: string[];
  items: {
    medicineId: string;
    name: string;
    quantity: number;
    inventoryInStock?: boolean | null;
  }[];
  responseStatus: string;
  itemsAvailable: { medicineId: string; available: boolean; availableQuantity?: number | null }[];
}

function isPdfUrl(url: string): boolean {
  return url.toLowerCase().split("?")[0].endsWith(".pdf");
}

interface PharmacyData {
  pharmacy: { id: string; storeName: string; verified: boolean } | null;
  requests: IncomingRequest[];
}

function formatPickupTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function usePickupCountdown(iso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);
  const diffMs = new Date(iso).getTime() - now;
  const past = diffMs <= 0;
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return { past, label: `${minutes}m ${seconds.toString().padStart(2, "0")}s` };
}

export function IncomingRequests() {
  const [data, setData] = useState<PharmacyData | null>(null);
  const [toggles, setToggles] = useState<Record<string, boolean>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [previewRx, setPreviewRx] = useState<{ url: string; label: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!previewRx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewRx(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewRx]);

  const fetchQueue = useCallback(async () => {
    try {
      const response = await fetch("/api/pharmacy/requests");
      const body = await response.json().catch(() => null);
      if (response.ok && body?.data) {
        setData(body.data);
        setError(null);
      }
    } catch {
      // keep the last known queue on transient errors
    }
  }, []);

  useEffect(() => {
    fetchQueue();
    timerRef.current = setInterval(fetchQueue, 4000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fetchQueue]);

  const toggleItem = (requestId: string, medicineId: string) => {
    setToggles((current) => {
      const key = `${requestId}:${medicineId}`;
      return { ...current, [key]: !current[key] };
    });
  };

  const submitResponse = async (request: IncomingRequest) => {
    setSubmitting(request.requestId);
    setError(null);
    setFeedback(null);
    try {
      const items = request.items.map((item) => {
        const key = `${request.requestId}:${item.medicineId}`;
        // Default from the pharmacy inventory pre-check when untouched.
        const available = toggles[key] ?? item.inventoryInStock ?? false;
        const availableQuantity = available
          ? Math.max(0, Math.min(quantities[key] ?? item.quantity, item.quantity))
          : 0;
        return {
          medicineId: item.medicineId,
          available: availableQuantity > 0,
          availableQuantity,
        };
      });
      const response = await fetch(
        `/api/pharmacy/responses/${request.requestId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        }
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not submit the response.");
        return;
      }
      setFeedback(`Response sent for ${request.items.length} item(s).`);
      await fetchQueue();
    } catch {
      setError("Network error while submitting. Try again.");
    } finally {
      setSubmitting(null);
    }
  };

  if (!data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!data.pharmacy) {
    return (
      <EmptyState
        tone="accent"
        icon={<StoreIcon className="h-7 w-7" />}
        title="No pharmacy profile yet"
        body="Create your store profile and complete verification to start receiving patient requests. Registration opens in the next phase of the build."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs tracking-widest text-ink-muted uppercase">
            Incoming
          </p>
          <h2 className="font-display mt-0.5 text-xl font-semibold text-ink">
            {data.pharmacy.storeName}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {data.pharmacy.verified ? (
            <StatusBadge status="verified" kind="verification" />
          ) : null}
          <Link
            href="/pharmacy/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-primary/40 hover:bg-surface-muted"
          >
            <BellIcon className="h-4 w-4" />
            Active pickups
          </Link>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p
          role="status"
          className="rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm text-success"
        >
          {feedback}
        </p>
      ) : null}

      {data.requests.length === 0 ? (
        <EmptyState
          tone="primary"
          icon={<SparkIcon className="h-7 w-7" />}
          title="No active requests"
          body="When a patient broadcasts a request within your radius, it appears here with item-by-item availability checkboxes."
        />
      ) : (
        <ul className="space-y-4">
          {data.requests.map((request) => (
            <RequestCard
              key={request.requestId}
              request={request}
              toggles={toggles}
              quantities={quantities}
              onToggle={toggleItem}
              onQuantity={(requestId, medicineId, qty) =>
                setQuantities((current) => ({
                  ...current,
                  [`${requestId}:${medicineId}`]: qty,
                }))
              }
              onSubmit={submitResponse}
              onPreviewRx={(url, label) => setPreviewRx({ url, label })}
              submitting={submitting}
            />
          ))}
        </ul>
      )}

      {previewRx ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewRx.label}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewRx(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted/50 px-5 py-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
                  Private Prescription File
                </p>
                <p className="truncate text-sm font-semibold text-ink">
                  {previewRx.label}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewRx.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-primary/40 hover:bg-surface-muted"
                >
                  Open in new tab ↗
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewRx(null)}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-canvas/70 p-4">
              {isPdfUrl(previewRx.url) ? (
                <iframe
                  src={previewRx.url}
                  title={previewRx.label}
                  className="h-[70vh] w-full rounded-lg border border-border bg-white"
                />
              ) : (
                <Image
                  src={previewRx.url}
                  alt={previewRx.label}
                  width={1200}
                  height={1600}
                  unoptimized
                  className="max-h-[70vh] w-auto rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RequestCard({
  request,
  toggles,
  quantities,
  onToggle,
  onQuantity,
  onSubmit,
  onPreviewRx,
  submitting,
}: {
  request: IncomingRequest;
  toggles: Record<string, boolean>;
  quantities: Record<string, number>;
  onToggle: (requestId: string, medicineId: string) => void;
  onQuantity: (requestId: string, medicineId: string, qty: number) => void;
  onSubmit: (request: IncomingRequest) => Promise<void>;
  onPreviewRx: (url: string, label: string) => void;
  submitting: string | null;
}) {
  const rxUrls = request.prescriptionUrls ?? [];
  const countdown = usePickupCountdown(request.pickupBy);
  const minutesLeft = (new Date(request.pickupBy).getTime() - Date.now()) / 60_000;
  const urgent = !countdown.past && minutesLeft < 30;
  const answeredCount = request.items.filter((item) => {
    const key = `${request.requestId}:${item.medicineId}`;
    if (request.responseStatus === "sent") {
      return (
        request.itemsAvailable.find((a) => a.medicineId === item.medicineId)
          ?.available ?? false
      );
    }
    return toggles[key] ?? item.inventoryInStock ?? false;
  }).length;

  return (
    <li className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/40 px-5 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <StoreIcon className="h-3.5 w-3.5" />
            {request.distanceKm.toFixed(1)} km away
          </span>
          <span aria-hidden="true">·</span>
          <span>
            pickup by{" "}
            <span className="font-semibold text-ink">
              {formatPickupTime(request.pickupBy)}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {request.responseStatus === "sent" ? (
            <StatusBadge status="sent" kind="response" />
          ) : (
            <StatusBadge status="pending" kind="response" />
          )}
          <span
            className={`font-mono rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              countdown.past
                ? "bg-ink-muted/10 text-ink-muted"
                : urgent
                  ? "bg-accent/15 text-accent"
                  : "bg-primary/10 text-primary"
            }`}
          >
            {countdown.past ? "Past pickup" : countdown.label}
          </span>
        </div>
      </div>

      <ul className="divide-y divide-border">
        {rxUrls.length > 0 ? (
          <li className="flex flex-wrap items-center justify-between gap-2 bg-primary/5 px-5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {rxUrls.length === 1
                ? "Prescription attached"
                : `${rxUrls.length} prescriptions attached`}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {rxUrls.map((url, idx) => {
                const kind = isPdfUrl(url) ? "PDF" : "Image";
                const label = `Prescription ${idx + 1} (${kind})`;
                return (
                  <button
                    key={url}
                    type="button"
                    onClick={() => onPreviewRx(url, label)}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-surface px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:border-primary/50 hover:bg-primary/10"
                  >
                    View Rx #{idx + 1}
                    <span className="font-mono text-[10px] font-normal text-ink-muted">
                      {kind}
                    </span>
                  </button>
                );
              })}
            </div>
          </li>
        ) : null}
        {request.items.map((item) => {
          const key = `${request.requestId}:${item.medicineId}`;
          const available = toggles[key] ?? item.inventoryInStock ?? false;
          const alreadyAnswered =
            request.responseStatus === "sent" &&
            request.itemsAvailable.find(
              (a) => a.medicineId === item.medicineId
            )?.available;
          const effective =
            request.responseStatus === "sent" ? alreadyAnswered : available;
          const readOnly = request.responseStatus === "sent";
          const qtyValue = quantities[key] ?? item.quantity;

          return (
            <li
              key={item.medicineId}
              className="flex items-center justify-between gap-3 px-5 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {item.name}
                </p>
                <p className="text-xs text-ink-muted">
                  Requested × {item.quantity}
                  {item.inventoryInStock != null && !readOnly
                    ? ` · inventory: ${item.inventoryInStock ? "in stock" : "not in stock"}`
                    : ""}
                </p>
                {effective && !readOnly ? (
                  <label className="mt-1.5 flex items-center gap-2 text-xs text-ink-muted">
                    Available qty
                    <input
                      type="number"
                      min={0}
                      max={item.quantity}
                      value={qtyValue}
                      aria-label={`Available quantity for ${item.name}`}
                      onChange={(e) =>
                        onQuantity(
                          request.requestId,
                          item.medicineId,
                          Math.max(0, Math.min(Number(e.target.value) || 0, item.quantity))
                        )
                      }
                      className="h-8 w-16 rounded-md border border-border bg-surface px-2 text-sm text-ink"
                    />
                    <span>of {item.quantity}</span>
                  </label>
                ) : null}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={effective}
                disabled={readOnly}
                onClick={() => onToggle(request.requestId, item.medicineId)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  readOnly ? "cursor-default opacity-90" : ""
                } ${effective ? "bg-success" : "bg-border"}`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform ${
                    effective ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-muted/30 px-5 py-3">
        <p className="text-xs text-ink-muted">
          {answeredCount} of {request.items.length} marked available
        </p>
        <button
          type="button"
          disabled={submitting !== null || request.responseStatus === "sent"}
          onClick={() => onSubmit(request)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow-sm transition-all hover:-translate-y-0.5 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting === request.requestId
            ? "Sending…"
            : request.responseStatus === "sent"
              ? "Response sent"
              : "Check availability"}
        </button>
      </div>
    </li>
  );
}
