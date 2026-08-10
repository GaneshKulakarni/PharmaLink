"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { RequestStatus } from "@/models/Request";

interface RequestDetailResponse {
  id: string;
  pharmacyId: string;
  pharmacyName: string;
  address: string;
  distanceKm: number;
  reliabilityScore: number;
  itemsAvailable: { medicineId: string; available: boolean }[];
  fulfillmentPercent: number;
  status: string;
  respondedAt: string | null;
  matchScore: number;
}

interface RequestDetailData {
  id: string;
  items: { medicineId: string; name: string; quantity: number }[];
  radiusKm: number;
  pickupBy: string;
  expiresAt: string;
  status: RequestStatus;
  prescriptionUrls: string[];
  createdAt: string;
  order: {
    id: string;
    pharmacyId: string;
    pickupCode: string;
    status: string;
  } | null;
  responses: RequestDetailResponse[];
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const remaining = Math.max(0, new Date(target).getTime() - now);
  const minutes = Math.floor(remaining / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);

  return (
    <span className="font-mono font-semibold text-ink tabular-nums">
      {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
    </span>
  );
}

export function LiveMatching({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [data, setData] = useState<RequestDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchDetail = useCallback(async () => {
    try {
      const response = await fetch(`/api/requests/${requestId}`);
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not load the request.");
        setLoading(false);
        return;
      }
      setData(body.data);
      setError(null);
      setLoading(false);

      // Stop polling once the request reaches a terminal state.
      const status = body.data?.status as RequestStatus | undefined;
      if (status && !["broadcasting", "matched"].includes(status)) {
        if (timerRef.current) clearInterval(timerRef.current);
      }
    } catch {
      setError("Network error while loading the request.");
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    fetchDetail();
    timerRef.current = setInterval(fetchDetail, 3000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [fetchDetail]);

  const confirm = async (pharmacyId: string) => {
    setConfirming(pharmacyId);
    setError(null);
    try {
      const response = await fetch(`/api/requests/${requestId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pharmacyId }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not confirm the reservation.");
        return;
      }
      await fetchDetail();
      router.refresh();
    } catch {
      setError("Network error while confirming. Try again.");
    } finally {
      setConfirming(null);
    }
  };

  const cancel = async () => {
    setError(null);
    try {
      const response = await fetch(`/api/requests/${requestId}`, {
        method: "POST",
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not cancel the request.");
        return;
      }
      await fetchDetail();
      router.refresh();
    } catch {
      setError("Network error while cancelling.");
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
        Loading request…
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-danger/30 bg-danger/5 p-8 text-center">
        <p className="text-sm text-danger">{error}</p>
        <button
          type="button"
          onClick={fetchDetail}
          className="mt-4 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) return null;

  const isLive = ["broadcasting", "matched"].includes(data.status);
  const responded = data.responses.filter((r) => r.status === "sent");
  const pendingCount = data.responses.filter((r) =>
    ["pending"].includes(r.status)
  ).length;

  return (
    <div className="space-y-6">
      {/* Confirmed state — pickup code panel */}
      {data.order ? (
        <section className="rounded-2xl border-2 border-success/40 bg-success/5 p-8 text-center">
          <p className="text-sm font-semibold tracking-wide text-success uppercase">
            Reservation confirmed
          </p>
          <p className="mt-4 font-mono text-5xl font-semibold tracking-[0.3em] text-ink">
            {data.order.pickupCode}
          </p>
          <p className="mt-3 text-sm text-ink-muted">
            Show this code at the pharmacy counter to collect your medicines.
          </p>
          <p className="mt-2 text-xs text-ink-muted">
            Pickup code valid until{" "}
            <span className="font-semibold text-ink">
              {formatTime(data.pickupBy)}
            </span>
          </p>
          <div className="mt-6">
            <StatusBadge status={data.order.status} kind="order" />
          </div>
        </section>
      ) : null}

      {/* Request summary */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <StatusBadge status={data.status} />
            {isLive ? (
              <p className="text-sm text-ink-muted">
                Waiting for pharmacies…{" "}
                <span className="font-medium text-ink">
                  {responded.length}
                </span>{" "}
                responded
                {pendingCount > 0 ? `, ${pendingCount} pending` : ""}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-4 text-sm text-ink-muted">
            <span>
              Pickup by{" "}
              <span className="font-semibold text-ink">
                {formatTime(data.pickupBy)}
              </span>
            </span>
            {isLive ? (
              <span className="flex items-center gap-1.5">
                <Countdown target={data.pickupBy} />
              </span>
            ) : null}
          </div>
        </div>

        <ul className="mt-4 divide-y divide-border">
          {data.items.map((item) => (
            <li
              key={item.medicineId}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <span className="font-medium text-ink">{item.name}</span>
              <span className="text-ink-muted">× {item.quantity}</span>
            </li>
          ))}
        </ul>

        {data.prescriptionUrls.length > 0 ? (
          <p className="mt-3 text-xs text-ink-muted">
            Prescription uploaded — will be verified at pickup.
          </p>
        ) : null}

        {isLive ? (
          <div className="mt-4 flex items-center justify-between">
            <p className="text-xs text-ink-muted">{data.radiusKm} km radius</p>
            <button
              type="button"
              onClick={cancel}
              className="text-sm font-medium text-danger underline-offset-2 hover:underline"
            >
              Cancel request
            </button>
          </div>
        ) : null}
      </section>

      {/* Live responses */}
      <section>
        <h2 className="font-display text-xl font-semibold text-ink">
          {isLive ? "Pharmacy responses" : "Response summary"}
        </h2>
        {isLive && responded.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <p className="font-display text-lg font-semibold text-ink">
              Searching verified pharmacies…
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
              Pharmacies within {data.radiusKm} km have been notified. Their
              item-by-item confirmations will appear here live.
            </p>
          </div>
        ) : null}

        {data.responses.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {data.responses.map((response) => (
              <li
                key={response.id}
                className={`rounded-2xl border bg-surface p-5 ${
                  response.status === "confirmed"
                    ? "border-success/50"
                    : "border-border"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-semibold text-ink">
                        {response.pharmacyName}
                      </p>
                      <StatusBadge status={response.status} kind="response" />
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {response.distanceKm} km · reliability{" "}
                      {response.reliabilityScore}% · responded{" "}
                      {response.respondedAt
                        ? formatTime(response.respondedAt)
                        : "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-sm font-bold text-primary">
                      {response.fulfillmentPercent}% match
                    </span>
                    {response.status === "sent" && !data.order ? (
                      <button
                        type="button"
                        disabled={confirming !== null}
                        onClick={() => confirm(response.pharmacyId)}
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {confirming === response.pharmacyId
                          ? "Reserving…"
                          : "Reserve here"}
                      </button>
                    ) : null}
                  </div>
                </div>

                <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                  {data.items.map((item) => {
                    const availability = response.itemsAvailable.find(
                      (a) => a.medicineId === item.medicineId
                    );
                    const available =
                      availability?.available ?? false;
                    return (
                      <li
                        key={item.medicineId}
                        className="flex items-center justify-between rounded-lg bg-surface-muted px-3 py-2 text-sm"
                      >
                        <span className="text-ink">{item.name}</span>
                        {response.status === "pending" ? (
                          <span className="text-xs text-ink-muted">
                            checking…
                          </span>
                        ) : available ? (
                          <span className="font-semibold text-success">
                            Available
                          </span>
                        ) : (
                          <span className="font-semibold text-danger">
                            Not available
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        ) : null}

        {!isLive && data.responses.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-border bg-surface-muted p-8 text-center text-sm text-ink-muted">
            No pharmacy responses were received for this request.
          </div>
        ) : null}
      </section>
    </div>
  );
}
