"use client";

import { useEffect, useRef, useState } from "react";
import type { MedicineDTO } from "@/types";

interface MedicineSearchProps {
  onSelect: (medicine: MedicineDTO) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * Debounced autocomplete against /api/medicines/search.
 * Searches canonical generic names + brand aliases (PRD §5 #10).
 */
export function MedicineSearch({
  onSelect,
  disabled,
  placeholder = "Search medicine name or brand…",
}: MedicineSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MedicineDTO[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/medicines/search?q=${encodeURIComponent(q)}`
        );
        const body = await response.json().catch(() => null);
        if (id !== requestId.current) return;
        setResults(Array.isArray(body?.data) ? body.data : []);
        setOpen(true);
      } catch {
        if (id === requestId.current) setResults([]);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (medicine: MedicineDTO) => {
    onSelect(medicine);
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative">
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </span>
        <input
          type="text"
          value={query}
          disabled={disabled}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          className="h-11 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-base text-ink placeholder:text-ink-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none disabled:opacity-50"
        />
        {loading ? (
          <span className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-ink-muted">
            Searching…
          </span>
        ) : null}
      </div>

      {open && results.length > 0 ? (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-border bg-surface py-1 shadow-lg"
        >
          {results.map((medicine) => (
            <li key={medicine.id} role="option" aria-selected="false">
              <button
                type="button"
                onClick={() => handleSelect(medicine)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-muted"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {medicine.genericName}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">
                    {medicine.strength} ·{" "}
                    {medicine.brandNames.slice(0, 3).join(", ")}
                  </span>
                </span>
                {medicine.requiresRx ? (
                  <span className="shrink-0 rounded-full bg-danger/10 px-2 py-0.5 text-[10px] font-semibold text-danger">
                    Rx required
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                    OTC
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : open && !loading && query.trim().length >= 2 ? (
        <div className="absolute z-30 mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-ink-muted shadow-lg">
          No matching medicines found.
        </div>
      ) : null}
    </div>
  );
}
