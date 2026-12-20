"use client";

import { useCallback, useEffect, useState } from "react";
import { Skeleton } from "@/components/shared/Skeleton";
import { PillIcon, PlusIcon, SearchIcon } from "@/components/icons";
import { SCHEDULE_CLASSES } from "@/lib/constants";

interface MedicineItem {
  id: string;
  genericName: string;
  strength: string;
  brandNames: string[];
  requiresRx: boolean;
  scheduleClass: (typeof SCHEDULE_CLASSES)[number];
}

interface CatalogResponse {
  items: MedicineItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function MedicineCatalogManager() {
  const [data, setData] = useState<CatalogResponse | null>(null);
  const [query, setQuery] = useState("");
  const [rxFilter, setRxFilter] = useState<"all" | "rx" | "otc">("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<MedicineItem | "new" | null>(null);
  const [genericName, setGenericName] = useState("");
  const [strength, setStrength] = useState("");
  const [brandInput, setBrandInput] = useState("");
  const [requiresRx, setRequiresRx] = useState(false);
  const [scheduleClass, setScheduleClass] =
    useState<(typeof SCHEDULE_CLASSES)[number]>("OTC");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: query.trim(),
        rx: rxFilter,
        page: String(page),
        limit: "10",
      });
      const res = await fetch(`/api/admin/medicines?${params.toString()}`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) {
        setData(body.data);
      }
    } catch {
      setError("Could not load medicine catalog.");
    } finally {
      setLoading(false);
    }
  }, [query, rxFilter, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCatalog();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [fetchCatalog]);

  const openCreate = () => {
    setError(null);
    setFeedback(null);
    setGenericName("");
    setStrength("");
    setBrandInput("");
    setRequiresRx(false);
    setScheduleClass("OTC");
    setEditing("new");
  };

  const openEdit = (item: MedicineItem) => {
    setError(null);
    setFeedback(null);
    setGenericName(item.genericName);
    setStrength(item.strength);
    setBrandInput(item.brandNames.join(", "));
    setRequiresRx(item.requiresRx);
    setScheduleClass(item.scheduleClass);
    setEditing(item);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    setFeedback(null);

    const payload = {
      genericName: genericName.trim(),
      strength: strength.trim(),
      brandNames: brandInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      requiresRx,
      scheduleClass,
    };

    try {
      const isNew = editing === "new";
      const res = await fetch(
        isNew ? "/api/admin/medicines" : `/api/admin/medicines/${editing.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not save medicine.");
        return;
      }
      setFeedback(
        isNew
          ? `Added ${payload.genericName} ${payload.strength}.`
          : `Updated ${payload.genericName} ${payload.strength}.`
      );
      setEditing(null);
      await fetchCatalog();
    } catch {
      setError("Network error while saving medicine.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: MedicineItem) => {
    if (
      !window.confirm(
        `Delete ${item.genericName} ${item.strength} from the master catalog?`
      )
    ) {
      return;
    }
    setDeletingId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/medicines/${item.id}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not delete medicine.");
        return;
      }
      setFeedback(`Removed ${item.genericName} ${item.strength}.`);
      await fetchCatalog();
    } catch {
      setError("Network error while deleting medicine.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-56 flex-1 sm:max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search generic, brand, strength…"
              className="h-10 w-full rounded-xl border border-border bg-surface-muted/40 pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-xl border border-border bg-surface-muted/60 p-1 text-xs font-semibold">
            {(["all", "rx", "otc"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRxFilter(key);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1 transition ${
                  rxFilter === key
                    ? "bg-surface text-primary shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {key === "all" ? "All" : key === "rx" ? "Rx only" : "OTC"}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-95"
        >
          <PlusIcon className="h-4 w-4" />
          Add medicine
        </button>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-success/30 bg-success/10 px-4 py-2.5 text-xs font-semibold text-success">
          {feedback}
        </div>
      ) : null}

      {error && !editing ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-xs font-semibold text-danger"
        >
          {error}
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        {loading && !data ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-12 text-center">
            <PillIcon className="mx-auto mb-3 h-9 w-9 text-ink-muted/50" />
            <p className="text-sm font-bold text-ink">No medicines found</p>
            <p className="mt-1 text-xs text-ink-muted">
              Try a different filter or add a new medicine to the catalog.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted/50 font-mono text-[10px] tracking-wider text-ink-muted uppercase">
                <tr>
                  <th className="px-4 py-3">Generic Name</th>
                  <th className="px-4 py-3">Strength</th>
                  <th className="px-4 py-3">Brands</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-surface-muted/35"
                  >
                    <td className="px-4 py-3 font-bold text-ink">
                      {item.genericName}
                    </td>
                    <td className="px-4 py-3 font-mono text-ink-muted">
                      {item.strength || "—"}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-ink-muted">
                      {item.brandNames.length > 0
                        ? item.brandNames.join(", ")
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          item.requiresRx
                            ? "border-danger/30 bg-danger/10 text-danger"
                            : "border-success/30 bg-success/10 text-success"
                        }`}
                      >
                        {item.requiresRx ? `Rx · ${item.scheduleClass}` : "OTC"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-primary/40 hover:text-primary"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          disabled={deletingId === item.id}
                          className="rounded-lg border border-danger/30 px-2.5 py-1 text-[11px] font-semibold text-danger transition hover:bg-danger/10 disabled:opacity-50"
                        >
                          {deletingId === item.id ? "…" : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data && data.total > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/30 px-4 py-3 text-xs text-ink-muted">
            <span>
              Showing <strong className="text-ink">{data.items.length}</strong> of{" "}
              <strong className="text-ink">{data.total}</strong> medicines
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-border bg-surface px-3 py-1 font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-40"
              >
                Prev
              </button>
              <span className="font-mono text-[11px]">
                Page {data.page} / {data.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="rounded-lg border border-border bg-surface px-3 py-1 font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Add / Edit Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-ink">
              {editing === "new" ? "Add medicine to catalog" : "Edit medicine"}
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Keep generic names and strengths standardized so matching stays accurate.
            </p>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-ink">
                  Generic name *
                </label>
                <input
                  type="text"
                  required
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  placeholder="e.g. Paracetamol"
                  className="h-10 w-full rounded-xl border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink">
                    Strength
                  </label>
                  <input
                    type="text"
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    placeholder="e.g. 650mg"
                    className="h-10 w-full rounded-xl border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-ink">
                    Schedule class
                  </label>
                  <select
                    value={scheduleClass}
                    onChange={(e) => {
                      const val = e.target.value as (typeof SCHEDULE_CLASSES)[number];
                      setScheduleClass(val);
                      if (val !== "OTC") setRequiresRx(true);
                    }}
                    className="h-10 w-full rounded-xl border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                  >
                    {SCHEDULE_CLASSES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-ink">
                  Brand aliases (comma-separated)
                </label>
                <input
                  type="text"
                  value={brandInput}
                  onChange={(e) => setBrandInput(e.target.value)}
                  placeholder="e.g. Dolo 650, Calpol"
                  className="h-10 w-full rounded-xl border border-border bg-surface-muted/40 px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-muted/40 px-3 py-2.5 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={requiresRx}
                  onChange={(e) => setRequiresRx(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Requires prescription upload gate (PRD §15)
              </label>

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
                >
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setError(null);
                  }}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 disabled:opacity-55"
                >
                  {saving ? "Saving…" : editing === "new" ? "Add medicine" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
