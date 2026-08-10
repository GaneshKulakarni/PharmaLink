"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/shared/StatusBadge";

interface IncomingRequest {
  responseId: string;
  requestId: string;
  distanceKm: number;
  pickupBy: string;
  status: string;
  items: { medicineId: string; name: string; quantity: number }[];
  responseStatus: string;
  itemsAvailable: { medicineId: string; available: boolean }[];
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

export function IncomingRequests() {
  const [data, setData] = useState<PharmacyData | null>(null);
  const [toggles, setToggles] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
      const items = request.items.map((item) => ({
        medicineId: item.medicineId,
        available: toggles[`${request.requestId}:${item.medicineId}`] ?? false,
      }));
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
      <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
        Loading incoming requests…
      </div>
    );
  }

  if (!data.pharmacy) {
    return (
      <div className="rounded-2xl border border-border bg-surface-muted p-10 text-center">
        <p className="font-display text-lg font-semibold text-ink">
          No pharmacy profile yet
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Create your store profile and complete verification to start
          receiving patient requests. Registration opens in the next phase of
          the build.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-ink-muted">
          Incoming requests for{" "}
          <span className="font-semibold text-ink">{data.pharmacy.storeName}</span>
        </p>
        {data.pharmacy.verified ? (
          <StatusBadge status="verified" kind="verification" />
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p role="status" className="text-sm text-success">
          {feedback}
        </p>
      ) : null}

      {data.requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <p className="font-display text-lg font-semibold text-ink">
            No active requests
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
            When a patient broadcasts a request within your radius, it appears
            here with item-by-item availability checkboxes.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {data.requests.map((request) => (
            <li
              key={request.requestId}
              className="rounded-2xl border border-border bg-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-ink-muted">
                  <span className="font-semibold text-ink">
                    {request.distanceKm} km
                  </span>{" "}
                  away · pickup by{" "}
                  <span className="font-semibold text-ink">
                    {formatPickupTime(request.pickupBy)}
                  </span>
                </div>
                {request.responseStatus === "sent" ? (
                  <StatusBadge status="sent" kind="response" />
                ) : null}
              </div>

              <ul className="mt-4 space-y-2">
                {request.items.map((item) => {
                  const key = `${request.requestId}:${item.medicineId}`;
                  const available = toggles[key] ?? false;
                  const alreadyAnswered =
                    request.responseStatus === "sent" &&
                    request.itemsAvailable.find(
                      (a) => a.medicineId === item.medicineId
                    )?.available;
                  const defaultValue =
                    request.responseStatus === "sent" ? alreadyAnswered : false;

                  return (
                    <li
                      key={item.medicineId}
                      className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">
                          {item.name}
                        </p>
                        <p className="text-xs text-ink-muted">
                          Requested × {item.quantity}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={request.responseStatus === "sent" ? defaultValue : available}
                        onClick={() => toggleItem(request.requestId, item.medicineId)}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                          (request.responseStatus === "sent"
                            ? defaultValue
                            : available)
                            ? "bg-success"
                            : "bg-border"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform ${
                            (request.responseStatus === "sent"
                              ? defaultValue
                              : available)
                              ? "translate-x-5"
                              : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => submitResponse(request)}
                  className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting === request.requestId
                    ? "Sending…"
                    : request.responseStatus === "sent"
                      ? "Update response"
                      : "Check availability"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
