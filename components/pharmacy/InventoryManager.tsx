"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { PlusIcon, SearchIcon, StoreIcon } from "@/components/icons";
import { SCHEDULE_CLASSES } from "@/lib/constants";

type InventoryFilter = "all" | "saved" | "in_stock" | "out_of_stock";

interface InventoryItem {
  medicineId: string;
  genericName: string;
  brandNames: string[];
  strength: string;
  requiresRx: boolean;
  scheduleClass: string;
  inStock: boolean;
  quantity: number;
  saved: boolean;
  lastUpdated: string | null;
}

interface InventorySummary {
  savedCount: number;
  inStockCount: number;
  totalUnits: number;
}

/**
 * Saved-inventory manager (PRD §9.3):
 * Lets pharmacy owners add new medicines, remove items from their store list,
 * and adjust live stock counts (+ / - / direct number) or toggle availability.
 */
export function InventoryManager() {
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [pharmacyName, setPharmacyName] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<InventoryFilter>("all");
  const [draftQty, setDraftQty] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Add new stock form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newGenericName, setNewGenericName] = useState("");
  const [newStrength, setNewStrength] = useState("");
  const [newBrands, setNewBrands] = useState("");
  const [newQuantity, setNewQuantity] = useState("20");
  const [newSchedule, setNewSchedule] = useState<(typeof SCHEDULE_CLASSES)[number]>("OTC");
  const [newRequiresRx, setNewRequiresRx] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async (q: string, activeFilter: InventoryFilter) => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (activeFilter !== "all") params.set("filter", activeFilter);

      const res = await fetch(`/api/pharmacy/inventory?${params.toString()}`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) {
        setItems(body.data.items);
        setSummary(body.data.summary ?? null);
        setPharmacyName(body.data.pharmacy?.storeName ?? null);
      }
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => void load(query, filter), 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, filter, load]);

  const updateStock = async (
    item: InventoryItem,
    payload: { inStock?: boolean; quantity?: number }
  ) => {
    setSavingId(item.medicineId);
    setError(null);
    setFeedback(null);

    const prevItems = items;
    const prevSummary = summary;

    const nextQty =
      typeof payload.quantity === "number"
        ? Math.max(0, Math.min(100000, payload.quantity))
        : payload.inStock
          ? item.quantity > 0
            ? item.quantity
            : 10
          : 0;
    const nextInStock =
      typeof payload.inStock === "boolean" ? payload.inStock : nextQty > 0;
    const finalQty = nextInStock ? nextQty : 0;

    // Optimistic row & summary update
    setItems((current) =>
      current?.map((i) =>
        i.medicineId === item.medicineId
          ? { ...i, inStock: nextInStock, quantity: finalQty, saved: true }
          : i
      ) ?? current
    );
    setDraftQty((d) => {
      const copy = { ...d };
      delete copy[item.medicineId];
      return copy;
    });

    if (summary) {
      const wasInStock = item.inStock && item.quantity > 0;
      const nowInStock = nextInStock && finalQty > 0;
      setSummary({
        savedCount: item.saved ? summary.savedCount : summary.savedCount + 1,
        inStockCount:
          summary.inStockCount + (nowInStock ? 1 : 0) - (wasInStock ? 1 : 0),
        totalUnits: Math.max(0, summary.totalUnits + (finalQty - item.quantity)),
      });
    }

    try {
      const res = await fetch("/api/pharmacy/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              medicineId: item.medicineId,
              inStock: nextInStock,
              quantity: finalQty,
            },
          ],
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not save inventory.");
        setItems(prevItems);
        setSummary(prevSummary);
        return;
      }
      setDirty((d) => ({ ...d, [item.medicineId]: true }));
    } catch {
      setError("Network error while saving inventory.");
      setItems(prevItems);
      setSummary(prevSummary);
    } finally {
      setSavingId(null);
    }
  };

  const removeStock = async (item: InventoryItem) => {
    setSavingId(item.medicineId);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/pharmacy/inventory?medicineId=${encodeURIComponent(item.medicineId)}`,
        { method: "DELETE" }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not remove item from stock.");
        return;
      }
      setFeedback(`Removed ${item.genericName} ${item.strength} from your store stock.`);
      await load(query, filter);
    } catch {
      setError("Network error while removing stock.");
    } finally {
      setSavingId(null);
    }
  };

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const qty = Math.max(0, Math.min(100000, Number.parseInt(newQuantity, 10) || 0));
    const brands = newBrands
      .split(",")
      .map((b) => b.trim())
      .filter(Boolean);

    setAdding(true);
    try {
      const res = await fetch("/api/pharmacy/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          genericName: newGenericName.trim(),
          strength: newStrength.trim(),
          brandNames: brands,
          requiresRx: newRequiresRx || newSchedule !== "OTC",
          scheduleClass: newSchedule,
          quantity: qty,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not add medicine to stock.");
        return;
      }

      setFeedback(
        `Added ${body.data.genericName} ${body.data.strength} (${qty} units) to your store stock.`
      );
      setNewGenericName("");
      setNewStrength("");
      setNewBrands("");
      setNewQuantity("20");
      setNewSchedule("OTC");
      setNewRequiresRx(false);
      setShowAddForm(false);
      await load(query, filter);
    } catch {
      setError("Network error while adding stock.");
    } finally {
      setAdding(false);
    }
  };

  if (items === null) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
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

  const savedCount = summary?.savedCount ?? items.filter((i) => i.saved).length;
  const inStockCount = summary?.inStockCount ?? items.filter((i) => i.inStock).length;
  const totalUnits =
    summary?.totalUnits ?? items.reduce((acc, i) => acc + (i.quantity || 0), 0);

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="font-mono text-[10px] font-bold tracking-widest text-ink-muted uppercase">
            In Stock
          </p>
          <p className="mt-1 text-2xl font-bold text-primary tabular-nums">{inStockCount}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="font-mono text-[10px] font-bold tracking-widest text-ink-muted uppercase">
            Total Units
          </p>
          <p className="mt-1 text-2xl font-bold text-ink tabular-nums">{totalUnits}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <p className="font-mono text-[10px] font-bold tracking-widest text-ink-muted uppercase">
            Tracked Items
          </p>
          <p className="mt-1 text-2xl font-bold text-ink tabular-nums">{savedCount}</p>
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by generic name, brand, or strength…"
            aria-label="Search medicine catalog"
            className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-3.5 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setError(null);
          }}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-95"
        >
          <PlusIcon className="h-4 w-4" aria-hidden="true" />
          {showAddForm ? "Close form" : "Add new stock"}
        </button>
      </div>

      {/* Add new medicine/stock drawer */}
      {showAddForm ? (
        <form
          onSubmit={handleAddStock}
          className="rounded-2xl border border-primary/25 bg-surface p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h3 className="font-display text-base font-semibold text-ink">
                Add new stock item
              </h3>
              <p className="text-xs text-ink-muted">
                Adds the medicine to your store stock (and makes it searchable in the catalog if new).
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-generic" className="block text-xs font-semibold text-ink-muted">
                Generic name *
              </label>
              <input
                id="inv-generic"
                type="text"
                required
                minLength={2}
                maxLength={140}
                placeholder="e.g. Paracetamol"
                value={newGenericName}
                onChange={(e) => setNewGenericName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inv-strength" className="block text-xs font-semibold text-ink-muted">
                Strength / pack *
              </label>
              <input
                id="inv-strength"
                type="text"
                required
                maxLength={60}
                placeholder="e.g. 650mg or 100ml"
                value={newStrength}
                onChange={(e) => setNewStrength(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inv-brands" className="block text-xs font-semibold text-ink-muted">
                Brand names (comma-separated)
              </label>
              <input
                id="inv-brands"
                type="text"
                placeholder="e.g. Dolo 650, Calpol"
                value={newBrands}
                onChange={(e) => setNewBrands(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-qty" className="block text-xs font-semibold text-ink-muted">
                  Initial stock qty *
                </label>
                <input
                  id="inv-qty"
                  type="number"
                  min={0}
                  max={100000}
                  required
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="inv-schedule" className="block text-xs font-semibold text-ink-muted">
                  Schedule
                </label>
                <select
                  id="inv-schedule"
                  value={newSchedule}
                  onChange={(e) => {
                    const next = e.target.value as (typeof SCHEDULE_CLASSES)[number];
                    setNewSchedule(next);
                    if (next !== "OTC") setNewRequiresRx(true);
                  }}
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-surface-muted/40 px-2.5 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                >
                  {SCHEDULE_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={newRequiresRx}
                onChange={(e) => setNewRequiresRx(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              Prescription required (Rx)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg border border-border px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adding}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm disabled:opacity-60"
              >
                {adding ? "Adding…" : "Save to stock"}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "All Catalog" },
              { id: "saved", label: `My Stock (${savedCount})` },
              { id: "in_stock", label: `In Stock (${inStockCount})` },
              { id: "out_of_stock", label: "Out of Stock" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                filter === tab.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface text-ink-muted hover:border-primary/40 hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-muted">
          Showing {items.length} medicine{items.length === 1 ? "" : "s"}
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {feedback ? (
        <p role="status" className="rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm text-success">
          {feedback}
        </p>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          tone="primary"
          icon={<StoreIcon className="h-7 w-7" />}
          title="No medicines match"
          body="Try a different search term, switch filter tabs, or click Add new stock above."
        />
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface shadow-sm">
          {items.map((item) => {
            const isSaving = savingId === item.medicineId;
            const qtyInput = draftQty[item.medicineId] ?? String(item.quantity);
            const lowStock = item.inStock && item.quantity > 0 && item.quantity <= 5;

            return (
              <li
                key={item.medicineId}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-ink">
                      {item.genericName}{" "}
                      <span className="font-normal text-ink-muted">{item.strength}</span>
                    </p>
                    {item.requiresRx ? (
                      <span className="rounded-full bg-danger/10 px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                        Rx
                      </span>
                    ) : null}
                    {lowStock ? (
                      <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                        Low stock
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-ink-muted">
                    {item.brandNames.length > 0
                      ? item.brandNames.slice(0, 3).join(", ")
                      : "Generic"}
                    {item.saved
                      ? dirty[item.medicineId]
                        ? " · saved ✓"
                        : " · tracked"
                      : " · not in store list"}
                  </p>
                </div>

                {/* Quantity stepper + stock switch + remove */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center rounded-lg border border-border bg-surface-muted/40">
                    <button
                      type="button"
                      aria-label={`Decrease stock for ${item.genericName}`}
                      disabled={isSaving || item.quantity <= 0}
                      onClick={() =>
                        void updateStock(item, {
                          quantity: Math.max(0, item.quantity - 1),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center text-sm font-bold text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      aria-label={`Stock quantity for ${item.genericName}`}
                      disabled={isSaving}
                      value={qtyInput}
                      onChange={(e) =>
                        setDraftQty((d) => ({
                          ...d,
                          [item.medicineId]: e.target.value,
                        }))
                      }
                      onBlur={() => {
                        const raw = draftQty[item.medicineId];
                        if (raw === undefined) return;
                        const parsed = Math.max(
                          0,
                          Math.min(100000, Number.parseInt(raw, 10) || 0)
                        );
                        if (parsed !== item.quantity) {
                          void updateStock(item, { quantity: parsed });
                        } else {
                          setDraftQty((d) => {
                            const copy = { ...d };
                            delete copy[item.medicineId];
                            return copy;
                          });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.currentTarget.blur();
                        }
                      }}
                      className="h-8 w-14 border-x border-border bg-surface text-center font-mono text-xs font-semibold text-ink tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Increase stock for ${item.genericName}`}
                      disabled={isSaving}
                      onClick={() =>
                        void updateStock(item, { quantity: item.quantity + 1 })
                      }
                      className="flex h-8 w-8 items-center justify-center text-sm font-bold text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.inStock}
                    aria-label={`In stock: ${item.genericName}`}
                    disabled={isSaving}
                    onClick={() =>
                      void updateStock(item, { inStock: !item.inStock })
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
                      item.inStock ? "bg-success" : "bg-border"
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        item.inStock ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>

                  {item.saved ? (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void removeStock(item)}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-danger transition hover:border-danger/40 hover:bg-danger/5 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
