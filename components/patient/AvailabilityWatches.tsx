"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BellIcon } from "@/components/icons";

interface WatchItem {
  id: string;
  sourceRequestId: string | null;
  items: { medicineId: string; name: string; quantity: number }[];
  radiusKm: number;
  status: "active" | "matched";
  matchedStoreCount: number;
  bestFulfillmentPercent: number;
  lastCheckedAt: string | null;
  createdAt: string;
}

interface CheckResult {
  matchedStoreCount: number;
  bestFulfillmentPercent: number;
  matchedStores: {
    pharmacyId: string;
    storeName: string;
    distanceKm: number;
    fulfillmentPercent: number;
  }[];
  status: "active" | "matched";
}

export function AvailabilityWatches() {
  const [watches, setWatches] = useState<WatchItem[] | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, CheckResult>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/watches", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (res.ok && Array.isArray(body?.data)) {
        setWatches(body.data);
      } else {
        setWatches([]);
      }
    } catch {
      setWatches([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const checkNow = async (id: string) => {
    setCheckingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/watches/${id}/check`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.data) {
        setError(body?.error ?? "Could not check availability.");
        return;
      }
      setResults((prev) => ({ ...prev, [id]: body.data }));
      await load();
    } catch {
      setError("Network error while checking availability.");
    } finally {
      setCheckingId(null);
    }
  };

  const removeWatch = async (id: string) => {
    setRemovingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/watches/${id}`, { method: "DELETE" });
      if (res.ok) {
        setWatches((prev) => prev?.filter((w) => w.id !== id) ?? []);
      }
    } catch {
      setError("Could not remove watch.");
    } finally {
      setRemovingId(null);
    }
  };

  if (!watches || watches.length === 0) return null;

  return (
    <div className="mb-10">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold text-ink">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <BellIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          Availability watches ({watches.length})
        </h2>
        <p className="text-xs text-ink-muted">
          Checks saved pharmacy stock inside your radius
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2 text-xs font-semibold text-danger"
        >
          {error}
        </p>
      ) : null}

      <ul className="mt-3.5 grid gap-3 sm:grid-cols-2">
        {watches.map((w) => {
          const check = results[w.id];
          const summary =
            w.items.length <= 2
              ? w.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")
              : `${w.items
                  .slice(0, 2)
                  .map((i) => `${i.name} ×${i.quantity}`)
                  .join(", ")} +${w.items.length - 2} more`;

          return (
            <li
              key={w.id}
              className={`rounded-3xl border bg-surface/95 p-5 shadow-sm ${
                w.status === "matched"
                  ? "border-success/40 bg-success/5"
                  : "border-border"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">
                    {summary}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {w.radiusKm} km radius
                    {w.lastCheckedAt
                      ? ` · Checked ${new Date(w.lastCheckedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`
                      : ""}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    w.status === "matched"
                      ? "border-success/30 bg-success/10 text-success"
                      : "border-primary/25 bg-primary/10 text-primary"
                  }`}
                >
                  {w.status === "matched"
                    ? `${w.matchedStoreCount} store${w.matchedStoreCount === 1 ? "" : "s"} in stock`
                    : "Watching"}
                </span>
              </div>

              {check ? (
                <div className="mt-3 rounded-xl border border-border bg-surface-muted/50 px-3 py-2 text-[11px] text-ink-muted">
                  {check.matchedStores.length === 0 ? (
                    <span>No verified stores inside {w.radiusKm} km currently list these items in stock.</span>
                  ) : (
                    <ul className="space-y-1">
                      {check.matchedStores.slice(0, 3).map((s) => (
                        <li
                          key={s.pharmacyId}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-semibold text-ink">
                            {s.storeName} ({s.distanceKm} km)
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              s.fulfillmentPercent === 100
                                ? "text-success"
                                : "text-accent"
                            }`}
                          >
                            {s.fulfillmentPercent}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => void checkNow(w.id)}
                  disabled={checkingId === w.id}
                  className="rounded-xl border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/20 disabled:opacity-55"
                >
                  {checkingId === w.id ? "Checking…" : "Check now"}
                </button>
                {w.sourceRequestId ? (
                  <Link
                    href={`/dashboard/new?repeat=${w.sourceRequestId}`}
                    className="rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition hover:opacity-90"
                  >
                    Repeat request →
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => void removeWatch(w.id)}
                  disabled={removingId === w.id}
                  className="ml-auto rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-muted transition hover:text-danger disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
