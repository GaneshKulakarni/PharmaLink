"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { StoreIcon } from "@/components/icons";

interface InventoryItem {
  medicineId: string;
  genericName: string;
  brandNames: string[];
  strength: string;
  requiresRx: boolean;
  inStock: boolean;
  saved: boolean;
}

/** Saved-inventory manager (PRD §9.3): toggles used as response pre-checks. */
export function InventoryManager() {
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [pharmacyName, setPharmacyName] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (q: string) => {
    try {
      const res = await fetch(`/api/pharmacy/inventory?q=${encodeURIComponent(q)}`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) {
        setItems(body.data.items);
        setPharmacyName(body.data.pharmacy?.storeName ?? null);
      }
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load("");
  }, [load]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => void load(query), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, load]);

  const toggle = async (item: InventoryItem, next: boolean) => {
    setSavingId(item.medicineId);
    setError(null);
    // Optimistic update, rolled back on failure.
    setItems((current) =>
      current?.map((i) => (i.medicineId === item.medicineId ? { ...i, inStock: next } : i)) ?? current
    );
    try {
      const res = await fetch("/api/pharmacy/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ medicineId: item.medicineId, inStock: next }] }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not save inventory.");
        setItems((current) =>
          current?.map((i) => (i.medicineId === item.medicineId ? { ...i, inStock: item.inStock } : i)) ?? current
        );
        return;
      }
      setDirty((d) => ({ ...d, [item.medicineId]: true }));
    } catch {
      setError("Network error while saving inventory.");
      setItems((current) =>
        current?.map((i) => (i.medicineId === item.medicineId ? { ...i, inStock: item.inStock } : i)) ?? current
      );
    } finally {
      setSavingId(null);
    }
  };

  if (items === null) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (!pharmacyName) {
    return (
      <EmptyState
        tone="accent"
        icon={<StoreIcon className="h-7 w-7" />}
        title="No pharmacy profile yet"
        body="Create your store profile first, then maintain your saved inventory here."
      />
    );
  }

  const inStockCount = items.filter((i) => i.inStock).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Mark what you usually stock. When a patient request arrives, these act as a pre-check
        you can override per request — the final word is always yours at response time.
      </p>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search the medicine catalog…"
        aria-label="Search medicine catalog"
        className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
      />

      {error ? (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <p className="text-xs text-ink-muted">
        Showing {items.length} medicines · {inStockCount} marked in stock
      </p>

      {items.length === 0 ? (
        <EmptyState
          tone="primary"
          icon={<StoreIcon className="h-7 w-7" />}
          title="No medicines match"
          body="Try a different search term."
        />
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {items.map((item) => (
            <li key={item.medicineId} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {item.genericName} <span className="font-normal text-ink-muted">{item.strength}</span>
                  {item.requiresRx ? (
                    <span className="ml-2 rounded-full bg-danger/10 px-1.5 py-0.5 text-[10px] font-semibold text-danger">Rx</span>
                  ) : null}
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {item.brandNames.slice(0, 3).join(", ")}
                  {item.saved ? (dirty[item.medicineId] ? " · saved ✓" : "") : " · not saved yet"}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.inStock}
                aria-label={`In stock: ${item.genericName}`}
                disabled={savingId === item.medicineId}
                onClick={() => void toggle(item, !item.inStock)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${item.inStock ? "bg-success" : "bg-border"}`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform ${item.inStock ? "translate-x-5" : "translate-x-0.5"}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
