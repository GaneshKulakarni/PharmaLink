"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton, SkeletonCard } from "@/components/shared/Skeleton";
import { VirtualCityMap } from "@/components/request/VirtualCityMap";
import {
  BroadcastIcon,
  CheckSealIcon,
  ClockIcon,
  PinIcon,
  SparkIcon,
  StoreIcon,
} from "@/components/icons";

interface LiveMatchingProps {
  requestId: string;
  pickupBy: string;
}

interface Item {
  medicineId: string;
  name: string;
  quantity: number;
}

interface ResponseDTO {
  pharmacyId: string;
  storeName: string;
  pharmacyName?: string;
  status: "pending" | "sent" | "expired" | "confirmed" | "rejected" | "released";
  fulfillmentPercent: number;
  distanceKm: number;
  responseSeconds: number | null;
  reliabilityScore: number;
  confirmationAccuracy: number;
  latitude?: number;
  longitude?: number;
  availabilityConfirmedAt: string | null;
  freshUntil: string | null;
  isStale: boolean;
  matchScore: number;
  items: { medicineId: string; available: boolean; availableQuantity?: number | null }[];
}

interface RequestDTO {
  id: string;
  status: string;
  radiusKm: number;
  location?: { lat: number; lng: number };
  pickupBy: string;
  items: Item[];
  escalation: {
    expandedAt: string | null;
    expandedToKm: number | null;
    combinedHintAt: string | null;
    combinedPharmacyIds: string[];
  } | null;
  order: {
    id: string;
    pharmacyId: string;
    pharmacyName: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    pickupCode: string;
    status: string;
    reservationExpiresAt?: string;
  } | null;
  responses: ResponseDTO[];
}

const POLL_INTERVAL_MS = 3000;

function useCountdown(target: string): {
  label: string;
  isUrgent: boolean;
  isPast: boolean;
} {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return { label: "Past pickup time", isUrgent: true, isPast: true };
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const isUrgent = totalSeconds < 30 * 60;
  if (hours > 0) {
    return {
      label: `${hours}h ${minutes}m ${seconds.toString().padStart(2, "0")}s`,
      isUrgent,
      isPast: false,
    };
  }
  return {
    label: `${minutes}m ${seconds.toString().padStart(2, "0")}s`,
    isUrgent,
    isPast: false,
  };
}

export function LiveMatching({
  requestId,
  pickupBy,
}: LiveMatchingProps) {
  const [data, setData] = useState<RequestDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [watchBusy, setWatchBusy] = useState(false);
  const [watchMessage, setWatchMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const response = await fetch(`/api/requests/${requestId}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        setError("Couldn't refresh the request.");
        return;
      }
      const body = await response.json();
      setData(body.data);
      setError(null);
    } catch {
      setError("Network error. Reconnecting…");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void fetchData();
    const interval = window.setInterval(fetchData, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [fetchData]);

  const countdown = useCountdown(pickupBy);

  const [patientActionBusy, setPatientActionBusy] = useState<string | null>(null);
  const [patientActionError, setPatientActionError] = useState<string | null>(null);

  const cancelRequest = async () => {
    setPatientActionBusy("cancel");
    setPatientActionError(null);
    try {
      const response = await fetch(`/api/requests/${requestId}/cancel`, { method: "POST" });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setPatientActionError(body?.error ?? "Could not cancel this request.");
        return;
      }
      await fetchData();
    } catch {
      setPatientActionError("Network error while cancelling. Try again.");
    } finally {
      setPatientActionBusy(null);
    }
  };

  const reportMismatch = async (orderId: string) => {
    setPatientActionBusy("report");
    setPatientActionError(null);
    try {
      const response = await fetch("/api/orders/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setPatientActionError(body?.error ?? "Could not report the mismatch.");
        return;
      }
      await fetchData();
    } catch {
      setPatientActionError("Network error while reporting. Try again.");
    } finally {
      setPatientActionBusy(null);
    }
  };

  const confirm = async (pharmacyId: string) => {
    if (!data) return;
    setConfirming(pharmacyId);
    setConfirmError(null);
    try {
      const response = await fetch(`/api/requests/${data.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pharmacyId }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setConfirmError(body?.error ?? "Could not confirm this pharmacy.");
        return;
      }
      await fetchData();
    } catch {
      setConfirmError("Network error while confirming. Try again.");
    } finally {
      setConfirming(null);
    }
  };

  const createAvailabilityWatch = async () => {
    if (!data) return;
    setWatchBusy(true);
    setWatchMessage(null);
    setPatientActionError(null);
    try {
      const response = await fetch("/api/watches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceRequestId: data.id }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setPatientActionError(body?.error ?? "Could not create availability watch.");
        return;
      }
      if (body?.data?.alreadyWatching) {
        setWatchMessage("Already watching this list — check your dashboard.");
      } else if (body?.data?.matchedStoreCount > 0) {
        setWatchMessage(
          `Watch active — ${body.data.matchedStoreCount} verified store${body.data.matchedStoreCount === 1 ? "" : "s"} currently list full stock! View on dashboard.`
        );
      } else {
        setWatchMessage("Availability watch active! We'll alert you on your dashboard & notifications.");
      }
    } catch {
      setPatientActionError("Network error while creating watch.");
    } finally {
      setWatchBusy(false);
    }
  };

  const live = data?.status === "broadcasting" || data?.status === "matched";
  const hasFullMatch = useMemo(
    () =>
      (data?.responses ?? []).some(
        (r) => r.status === "sent" && r.fulfillmentPercent === 100
      ),
    [data]
  );
  const responded = useMemo(
    () => data?.responses.filter((r) => r.status === "sent") ?? [],
    [data]
  );
  const pending = useMemo(
    () => data?.responses.filter((r) => r.status === "pending") ?? [],
    [data]
  );

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error && !data) {
    return (
      <EmptyState
        tone="primary"
        icon={<SparkIcon className="h-7 w-7" />}
        title="Couldn't load this request"
        body={error}
      />
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Status / countdown banner */}
      <div
        className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm ${
          live
            ? countdown.isUrgent
              ? "border-accent/40 bg-accent/5"
              : "border-primary/30 bg-primary/5"
            : "border-border bg-surface"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] tracking-widest text-ink-muted uppercase">
              {live ? "Live broadcast" : "Closed"}
            </p>
            <h1 className="font-display mt-1 text-2xl font-semibold text-ink">
              {live
                ? `${responded.length}/${data.responses.length} pharmacies responded`
                : "This request has closed"}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <PinIcon className="h-3.5 w-3.5" />
                {data.radiusKm} km radius
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <BroadcastIcon className="h-3.5 w-3.5" />
                {data.items.length} medicine{data.items.length === 1 ? "" : "s"}
              </span>
              <StatusBadge status={data.status} />
            </div>
          </div>
          {live ? (
            <div
              className={`text-right ${countdown.isUrgent ? "text-accent" : "text-ink"}`}
            >
              <p className="font-mono text-[10px] tracking-widest uppercase">
                Pickup in
              </p>
              <p className="font-mono text-3xl font-semibold tabular-nums">
                {countdown.label}
              </p>
            </div>
          ) : null}
        </div>

        {data.escalation?.expandedAt ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary">
            <SparkIcon className="h-4 w-4" />
            <span>
              Broadcast radius was auto-expanded to{" "}
              <strong>{data.escalation.expandedToKm} km</strong> at 50% of
              the pickup window.
            </span>
          </div>
        ) : null}

        {data.escalation?.combinedHintAt ? (
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent">
            <SparkIcon className="h-4 w-4" />
            <span>
              No single store has your full basket. A{" "}
              <strong>split pickup across {data.escalation.combinedPharmacyIds.length}{" "}
              stores</strong> can cover everything.
            </span>
          </div>
        ) : null}
      </div>

      {patientActionError ? (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {patientActionError}
        </p>
      ) : null}

      {watchMessage ? (
        <div className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-xs font-semibold text-success">
          {watchMessage}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          href={`/dashboard/new?repeat=${data.id}`}
          className="rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary transition hover:bg-primary/20"
        >
          Repeat request
        </Link>
        {(!hasFullMatch || ["expired", "cancelled"].includes(data.status)) &&
        !data.order ? (
          <button
            type="button"
            onClick={() => void createAvailabilityWatch()}
            disabled={watchBusy || Boolean(watchMessage)}
            className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-bold text-ink transition hover:border-primary/40 hover:text-primary disabled:opacity-60"
          >
            {watchBusy
              ? "Saving watch…"
              : watchMessage
                ? "Watching ✓"
                : "Watch availability"}
          </button>
        ) : null}
        {live && !data.order ? (
          <button
            type="button"
            onClick={() => void cancelRequest()}
            disabled={patientActionBusy === "cancel"}
            className="rounded-xl border border-danger/30 px-3.5 py-2 text-xs font-bold text-danger transition hover:bg-danger/10 disabled:opacity-60"
          >
            {patientActionBusy === "cancel" ? "Cancelling…" : "Cancel request"}
          </button>
        ) : null}
      </div>

      {/* Confirmed / pickup code panel */}
      {data.order ? (
        <PickupCodePanel
          order={data.order}
          busy={patientActionBusy}
          onReportMismatch={() => void reportMismatch(data.order!.id)}
          onCancelReservation={() => void cancelRequest()}
        />
      ) : null}

      {/* Live Virtual City Radar Map */}
      {data.location && data.responses.length > 0 ? (
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Live pharmacy radar
              </h2>
              <p className="text-xs text-ink-muted">
                Watch connected virtual medicals flip status automatically as responses arrive.
              </p>
            </div>
            {live && pending.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-[11px] font-bold text-warning">
                <span className="h-1.5 w-1.5 rounded-full bg-warning animate-ping" />
                {pending.length} checking stock…
              </span>
            ) : null}
          </div>
          <VirtualCityMap
            lat={data.location.lat}
            lng={data.location.lng}
            radiusKm={data.radiusKm}
            responses={data.responses}
            confirmedPharmacyId={data.order?.pharmacyId ?? null}
            readOnly
            compact
          />
        </div>
      ) : null}

      {/* Responses */}
      <div>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-display text-lg font-semibold text-ink">
            Pharmacy responses
          </h2>
          <p className="text-xs text-ink-muted">
            Ranked by match score — fulfillment, distance, reliability &amp; response speed
          </p>
        </div>

        {data.responses.length === 0 ? (
          <EmptyState
            tone="primary"
            icon={<StoreIcon className="h-7 w-7" />}
            title="No verified pharmacies within range"
            body="Try increasing the radius when you create the next request."
          />
        ) : (
          <ul className="grid gap-3">
            {data.responses.map((response) => (
              <ResponseCard
                key={response.pharmacyId}
                response={response}
                items={data.items}
                isBestMatch={
                  response.status === "sent" &&
                  responded[0]?.pharmacyId === response.pharmacyId
                }
                isHighlighted={
                  data.escalation?.combinedPharmacyIds.includes(
                    response.pharmacyId
                  ) ?? false
                }
                canConfirm={
                  live &&
                  response.status === "sent" &&
                  response.fulfillmentPercent > 0
                }
                confirming={confirming === response.pharmacyId}
                confirmError={
                  confirming === response.pharmacyId ? confirmError : null
                }
                onConfirm={() => confirm(response.pharmacyId)}
              />
            ))}
          </ul>
        )}
      </div>

      {pending.length > 0 ? (
        <p className="text-center text-xs text-ink-muted">
          {pending.length} pharmacy{pending.length === 1 ? " is" : "ies are"}{" "}
          still being notified…
        </p>
      ) : null}
    </div>
  );
}

function PickupCodePanel({
  order,
  busy,
  onReportMismatch,
  onCancelReservation,
}: {
  order: {
    id: string;
    pharmacyId: string;
    pharmacyName: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    pickupCode: string;
    status: string;
  };
  busy: string | null;
  onReportMismatch: () => void;
  onCancelReservation: () => void;
}) {
  const directionsUrl =
    order.latitude != null && order.longitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${order.latitude},${order.longitude}`
      : order.address
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.address)}`
        : null;
  return (
    <div className="relative overflow-hidden rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-[#062b21] via-[#073a2c] to-[#041812] p-6 text-emerald-50 shadow-2xl shadow-black/30">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-emerald-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(110, 231, 183, 0.35) 1px, transparent 0)",
          backgroundSize: "20px 20px",
        }}
      />
      <div className="relative grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-3 py-1 font-mono text-[11px] font-bold tracking-widest text-emerald-300 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Pickup confirmed
          </span>
          <h2 className="font-display mt-3 text-2xl font-bold tracking-tight text-white">
            Walk in with this code
          </h2>
          <p className="mt-1 text-sm text-emerald-100/80">
            Show this at the counter. The pharmacist will mark your order as fulfilled.
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-400/40 bg-[#041812]/80 px-6 py-4 text-center shadow-inner">
          <p className="font-mono text-3xl font-bold tracking-[0.3em] text-emerald-300">
            {order.pickupCode}
          </p>
          <p className="mt-1 text-[11px] font-semibold tracking-wide text-emerald-100/75 uppercase">
            {order.status.replace(/_/g, " ")}
          </p>
        </div>
      </div>

      {order.pharmacyName || directionsUrl || order.status === "awaiting_pickup" ? (
        <div className="relative mt-5 flex flex-wrap items-center gap-2.5 border-t border-emerald-400/20 pt-4">
          {order.pharmacyName ? (
            <span className="text-sm font-medium text-emerald-50/90">
              {order.pharmacyName}
              {order.address ? ` · ${order.address}` : ""}
            </span>
          ) : null}
          <span className="flex-1" />
          {directionsUrl ? (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-[#041812] shadow-sm transition hover:bg-emerald-300"
            >
              Get directions
            </a>
          ) : null}
          {order.status === "awaiting_pickup" ? (
            <>
              <button
                type="button"
                onClick={onReportMismatch}
                disabled={busy !== null}
                className="rounded-xl border border-emerald-300/35 px-3.5 py-2 text-xs font-semibold text-emerald-50 transition hover:bg-emerald-400/10 disabled:opacity-60"
              >
                {busy === "report" ? "Reporting…" : "Report stock mismatch"}
              </button>
              <button
                type="button"
                onClick={onCancelReservation}
                disabled={busy !== null}
                className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-60"
              >
                {busy === "cancel" ? "Cancelling…" : "Cancel reservation"}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface ResponseCardProps {
  response: ResponseDTO;
  items: Item[];
  isBestMatch: boolean;
  isHighlighted: boolean;
  canConfirm: boolean;
  confirming: boolean;
  confirmError: string | null;
  onConfirm: () => void;
}

function ResponseCard({
  response,
  items,
  isBestMatch,
  isHighlighted,
  canConfirm,
  confirming,
  confirmError,
  onConfirm,
}: ResponseCardProps) {
  const tone =
    response.fulfillmentPercent >= 80
      ? "success"
      : response.fulfillmentPercent >= 40
        ? "warning"
        : "danger";
  const toneClass =
    tone === "success"
      ? "border-success/30 bg-success/5"
      : tone === "warning"
        ? "border-warning/30 bg-warning/5"
        : "border-border bg-surface";

  return (
    <li
      className={`rounded-2xl border p-4 transition-all ${toneClass} ${
        isHighlighted
          ? "ring-2 ring-accent/60 ring-offset-2 ring-offset-surface"
          : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <StoreIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold text-ink">{response.storeName}</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {response.status === "sent"
                ? response.responseSeconds != null
                  ? `Responded in ${response.responseSeconds}s`
                  : "Responded"
                : response.status === "pending"
                  ? "Pending"
                  : response.status}
              {response.distanceKm ? ` · ${response.distanceKm.toFixed(1)} km` : ""}
            </p>
            {response.availabilityConfirmedAt ? (
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted">
                <ClockIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Availability confirmed at{" "}
                {new Date(response.availabilityConfirmedAt).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
                {response.isStale ? (
                  <span className="font-semibold text-warning">· may have changed</span>
                ) : response.freshUntil ? (
                  <>
                    {" · fresh until "}
                    {new Date(response.freshUntil).toLocaleTimeString("en-IN", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </>
                ) : null}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isBestMatch ? (
            <span className="rounded-full bg-success px-2.5 py-0.5 text-xs font-semibold text-white">
              Best match
            </span>
          ) : null}
          {isHighlighted ? (
            <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">
              Split pickup
            </span>
          ) : null}
          <span
            className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
            title="Match score combines fulfillment, distance, reliability and response speed"
          >
            Match {response.matchScore}
          </span>
          <ReliabilityBadge
            score={response.reliabilityScore}
            accuracy={response.confirmationAccuracy}
          />
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold tracking-wide text-ink-muted uppercase">
            Fulfillment
          </span>
          <span
            className={`font-semibold ${
              tone === "success"
                ? "text-success"
                : tone === "warning"
                  ? "text-warning"
                  : "text-ink"
            }`}
          >
            {response.fulfillmentPercent}%
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
          <div
            className={`h-full rounded-full transition-all ${
              tone === "success"
                ? "bg-success"
                : tone === "warning"
                  ? "bg-warning"
                  : "bg-ink-muted/40"
            }`}
            style={{ width: `${Math.max(2, response.fulfillmentPercent)}%` }}
          />
        </div>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {response.items.map((item) => {
          const med = items.find((i) => i.medicineId === item.medicineId);
          return (
            <li
              key={item.medicineId}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                item.available
                  ? "border-success/20 bg-success/5 text-success"
                  : "border-border bg-surface text-ink-muted"
              }`}
            >
              <span aria-hidden="true">{item.available ? "✓" : "✕"}</span>
              <span className="truncate">
                {med?.name ?? "Medicine"}{" "}
                <span className="text-ink-muted">
                  ×{item.availableQuantity ?? med?.quantity ?? 1}
                  {item.availableQuantity != null &&
                  med &&
                  item.availableQuantity < med.quantity
                    ? ` of ${med.quantity} (partial)`
                    : ""}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      {canConfirm ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {confirmError ? (
            <p role="alert" className="text-xs text-danger">
              {confirmError}
            </p>
          ) : (
            <span className="text-xs text-ink-muted">
              Reserve and get a pickup code.
            </span>
          )}
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 disabled:translate-y-0 disabled:opacity-60"
          >
            {confirming ? "Reserving…" : "Confirm this pharmacy"}
            <CheckSealIcon className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </li>
  );
}

function ReliabilityBadge({
  score,
  accuracy,
}: {
  score: number;
  accuracy: number;
}) {
  const tone =
    score >= 80 ? "success" : score >= 60 ? "warning" : "danger";
  const cls =
    tone === "success"
      ? "bg-success/10 text-success"
      : tone === "warning"
        ? "bg-warning/10 text-warning"
        : "bg-danger/10 text-danger";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}
      title={`${accuracy}% confirmation accuracy`}
    >
      <CheckSealIcon className="h-3.5 w-3.5" />
      {score}
    </span>
  );
}
