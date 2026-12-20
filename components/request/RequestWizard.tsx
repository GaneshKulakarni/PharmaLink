"use client";

import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MedicineSearch } from "@/components/request/MedicineSearch";
import { VirtualCityMap } from "@/components/request/VirtualCityMap";
import {
  VIRTUAL_CITY_CENTER,
  VIRTUAL_CITY_DISTRICTS,
} from "@/lib/virtual-city";
import {
  DEFAULT_RADIUS_KM,
  PICKUP_DEADLINE_MINUTES,
  RADIUS_OPTIONS_KM,
} from "@/lib/constants";

// Leaflet touches `window` at import time — must be client-only.
const MapPicker = dynamic(
  () => import("@/components/request/MapPicker").then((m) => ({ default: m.MapPicker })),
  { ssr: false, loading: () => (
    <div className="flex h-80 items-center justify-center rounded-2xl border border-border bg-surface-muted/40">
      <span className="text-sm text-ink-muted animate-pulse">Loading map…</span>
    </div>
  )}
);
import type { MedicineDTO } from "@/types";
import {
  ClockIcon,
  PinIcon,
  PillIcon,
  SparkIcon,
  ShieldCheckIcon,
} from "@/components/icons";

interface WizardItem extends MedicineDTO {
  quantity: number;
}

const DEMO_LOCATIONS = [
  { label: "Kukatpally", lat: 17.4947, lng: 78.4014 },
  { label: "Ameerpet", lat: 17.4375, lng: 78.4483 },
  { label: "Gachibowli", lat: 17.4401, lng: 78.3489 },
  { label: "Secunderabad", lat: 17.4399, lng: 78.4983 },
];

interface PrescriptionUpload {
  url: string;
  name: string;
}

function formatPickupTime(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export interface RepeatRequestPreset {
  sourceRequestId: string;
  items: WizardItem[];
  radiusKm: number;
  lat: number;
  lng: number;
}

export function RequestWizard({
  initialRepeat = null,
}: {
  initialRepeat?: RepeatRequestPreset | null;
}) {
  // Portal requires the DOM — only render after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const router = useRouter();
  const [items, setItems] = useState<WizardItem[]>(initialRepeat?.items ?? []);
  const [radiusKm, setRadiusKm] = useState<number>(
    initialRepeat?.radiusKm ?? DEFAULT_RADIUS_KM
  );
  const [pickupMinutes, setPickupMinutes] = useState<number>(180);
  const [useCustomTime, setUseCustomTime] = useState(false);
  // Custom time: stored as "HH:MM" string for the time input
  const [customTime, setCustomTime] = useState<string>(() => {
    const d = new Date(Date.now() + 3 * 60 * 60_000);
    return d.toTimeString().slice(0, 5);
  });

  /** Converts a "HH:MM" time string (today or tomorrow if already past) to minutes-from-now. */
  function customTimeToMinutes(timeStr: string): number {
    const [h, m] = timeStr.split(":").map(Number);
    const target = new Date();
    target.setHours(h, m, 0, 0);
    if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);
    return Math.round((target.getTime() - Date.now()) / 60_000);
  }

  /** The effective pickup minutes (custom or preset). */
  const effectivePickupMinutes = useCustomTime
    ? customTimeToMinutes(customTime)
    : pickupMinutes;
  const [lat, setLat] = useState<number>(
    initialRepeat?.lat ?? VIRTUAL_CITY_CENTER.lat
  );
  const [lng, setLng] = useState<number>(
    initialRepeat?.lng ?? VIRTUAL_CITY_CENTER.lng
  );
  const [mapMode, setMapMode] = useState<"virtual" | "real">("virtual");
  const [localityQuery, setLocalityQuery] = useState("");
  const [geocodingLocality, setGeocodingLocality] = useState(false);
  const [localityMessage, setLocalityMessage] = useState<string | null>(null);

  const searchLocality = async () => {
    const q = localityQuery.trim();
    if (q.length < 3) {
      setLocalityMessage("Type a locality or pincode first (e.g. Kukatpally or 500072).");
      return;
    }
    setGeocodingLocality(true);
    setLocalityMessage(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.data) {
        setLocalityMessage(body?.error ?? "Could not find that place. Try another locality or pincode.");
        return;
      }
      setLat(body.data.lat);
      setLng(body.data.lng);
      setLocalityMessage(`Location set to ${body.data.label}.`);
    } catch {
      setLocalityMessage("Network error while searching. You can also tap the map directly.");
    } finally {
      setGeocodingLocality(false);
    }
  };
  const [prescriptions, setPrescriptions] = useState<PrescriptionUpload[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rxItems = items.filter((item) => item.requiresRx);

  const steps = useMemo(
    () => [
      { key: "medicines", label: "Medicines", icon: PillIcon },
      { key: "radius", label: "Radius", icon: PinIcon },
      { key: "deadline", label: "Deadline", icon: ClockIcon },
      { key: "location", label: "Location", icon: PinIcon },
      ...(rxItems.length > 0
        ? [{ key: "rx", label: "Prescription", icon: ShieldCheckIcon }]
        : []),
      { key: "review", label: "Review", icon: SparkIcon },
    ],
    [rxItems.length]
  );

  const addItem = (medicine: MedicineDTO) => {
    setItems((current) => {
      const existing = current.find((item) => item.id === medicine.id);
      if (existing) {
        return current.map((item) =>
          item.id === medicine.id
            ? { ...item, quantity: Math.min(100, item.quantity + 1) }
            : item
        );
      }
      return [...current, { ...medicine, quantity: 1 }];
    });
    setError(null);
  };

  const updateQuantity = (id: string, delta: number) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item
      )
    );
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const uploadPrescription = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not upload the prescription.");
        return;
      }
      setPrescriptions((current) => [
        ...current,
        { url: body.data.url, name: file.name },
      ]);
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const submit = async () => {
    if (items.length === 0) {
      setError("Add at least one medicine to continue.");
      return;
    }
    if (rxItems.length > 0 && prescriptions.length === 0) {
      setError(
        "This request contains prescription-only medicines. Upload the prescription first."
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            medicineId: item.id,
            name: item.genericName,
            quantity: item.quantity,
          })),
          radiusKm,
          pickupBy: new Date(
            Date.now() + effectivePickupMinutes * 60_000
          ).toISOString(),
          location: { lat, lng },
          prescriptionUrls: prescriptions.map((p) => p.url),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error ?? "Could not create the request.");
        return;
      }
      router.push(`/dashboard/requests/${body.data.id}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {initialRepeat ? (
        <div className="rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-ink">
          <p className="font-bold text-primary">
            Pre-filled from your previous request ({initialRepeat.items.length} medicine
            {initialRepeat.items.length === 1 ? "" : "s"}, {initialRepeat.radiusKm} km radius)
          </p>
          <p className="mt-0.5 text-ink-muted">
            Adjust quantities if needed, pick a fresh pickup deadline
            {rxItems.length > 0 ? ", and re-upload your prescription before broadcasting." : "."}
          </p>
        </div>
      ) : null}

      {/* Stepper */}
      <ol className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3 text-xs">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isLast = index === steps.length - 1;
          return (
            <li key={step.key} className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                <Icon className="h-3.5 w-3.5" />
                {step.label}
              </span>
              {!isLast ? (
                <span aria-hidden="true" className="text-ink-muted/40">
                  →
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* 1 — Medicines */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <header className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <PillIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              1. Add medicines
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Search by generic name or brand — e.g. &ldquo;dolo&rdquo; finds paracetamol.
            </p>
          </div>
        </header>

        <div className="mt-5">
          <MedicineSearch onSelect={addItem} />
        </div>

        {items.length > 0 ? (
          <ul className="mt-4 divide-y divide-border">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {item.genericName}{" "}
                    <span className="font-normal text-ink-muted">
                      {item.strength}
                    </span>
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {item.brandNames.slice(0, 3).join(", ")}
                    {item.requiresRx ? (
                      <span className="ml-2 rounded-full bg-danger/10 px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                        Rx
                      </span>
                    ) : null}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="flex items-center rounded-lg border border-border">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, -1)}
                      disabled={item.quantity <= 1}
                      className="px-2.5 py-1.5 text-ink-muted transition-colors hover:text-ink disabled:opacity-40"
                      aria-label={`Decrease quantity of ${item.genericName}`}
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm font-semibold text-ink">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, 1)}
                      disabled={item.quantity >= 100}
                      className="px-2.5 py-1.5 text-ink-muted transition-colors hover:text-ink disabled:opacity-40"
                      aria-label={`Increase quantity of ${item.genericName}`}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-danger/10 hover:text-danger"
                    aria-label={`Remove ${item.genericName}`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* 2 — Radius */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <header className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <PinIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              2. Search radius
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              We broadcast to verified pharmacies within this distance.
            </p>
          </div>
        </header>
        <div className="mt-5 flex flex-wrap gap-2">
          {RADIUS_OPTIONS_KM.map((radius) => (
            <button
              key={radius}
              type="button"
              onClick={() => setRadiusKm(radius)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                radiusKm === radius
                  ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                  : "border-border bg-surface hover:border-primary/40"
              }`}
            >
              {radius} km
            </button>
          ))}
        </div>
      </section>

      {/* 3 — Pickup deadline */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <header className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <ClockIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              3. Pickup deadline
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Pharmacies must confirm availability before this time.
            </p>
          </div>
        </header>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {PICKUP_DEADLINE_MINUTES.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => { setPickupMinutes(minutes); setUseCustomTime(false); }}
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                !useCustomTime && pickupMinutes === minutes
                  ? "border-accent bg-accent/10 text-ink"
                  : "border-border bg-surface hover:border-accent/40"
              }`}
            >
              <span className="text-sm font-semibold">
                by {formatPickupTime(minutes)}
              </span>
              <span className="text-xs text-ink-muted">
                ~{minutes / 60} hr
              </span>
            </button>
          ))}

          {/* Custom time card */}
          <button
            type="button"
            onClick={() => setUseCustomTime(true)}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
              useCustomTime
                ? "border-accent bg-accent/10 text-ink"
                : "border-border bg-surface hover:border-accent/40"
            }`}
          >
            <span className="text-sm font-semibold">Custom time</span>
            <span className="text-xs text-ink-muted">pick exact</span>
          </button>
        </div>

        {/* Custom time picker — shown only when "Custom time" is selected */}
        {useCustomTime ? (
          <div className="mt-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-ink-muted">
                Enter your exact pickup time
              </span>
              <input
                type="time"
                value={customTime}
                onChange={(e) => setCustomTime(e.target.value)}
                className="h-11 w-full max-w-xs rounded-lg border border-accent/50 bg-surface px-3 text-sm font-semibold text-ink transition focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
              />
            </label>
            {customTimeToMinutes(customTime) < 15 ? (
              <p className="mt-2 text-xs text-danger">
                Pickup time must be at least 15 minutes from now.
              </p>
            ) : (
              <p className="mt-2 text-xs text-ink-muted">
                Deadline set to{" "}
                <span className="font-semibold text-ink">
                  {new Date(
                    Date.now() + customTimeToMinutes(customTime) * 60_000
                  ).toLocaleTimeString("en-IN", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                {customTimeToMinutes(customTime) > 60 * 12
                  ? " (tomorrow)"
                  : ""}
              </p>
            )}
          </div>
        ) : null}
      </section>

      {/* 4 — Pickup location */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PinIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                4. Pickup location
              </h2>
              <p className="mt-0.5 text-sm text-ink-muted">
                {mapMode === "virtual"
                  ? "Prototype 5 km virtual city with 14 connected medicals that auto-respond for testing."
                  : "Click anywhere on the map or drag the pin to set your real location."}
              </p>
            </div>
          </div>

          {/* Map mode switch */}
          <div
            role="tablist"
            aria-label="Map mode"
            className="inline-flex rounded-xl border border-border bg-surface-muted/70 p-1 text-xs font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mapMode === "virtual"}
              onClick={() => setMapMode("virtual")}
              className={`rounded-lg px-3 py-1.5 transition ${
                mapMode === "virtual"
                  ? "bg-surface text-primary shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Virtual City (5 km)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mapMode === "real"}
              onClick={() => setMapMode("real")}
              className={`rounded-lg px-3 py-1.5 transition ${
                mapMode === "real"
                  ? "bg-surface text-primary shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Real Map
            </button>
          </div>
        </header>

        {mapMode === "virtual" ? (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs text-ink-muted">
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-primary uppercase">
                Sandbox Mode
              </span>
              <span>
                All 14 virtual medicals respond automatically in <strong>3–11 seconds</strong> using seeded inventory so you can test matching, ranking, and pickup codes end-to-end.
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {VIRTUAL_CITY_DISTRICTS.map((district) => {
                const active =
                  Math.abs(lat - district.lat) < 0.002 &&
                  Math.abs(lng - district.lng) < 0.002;
                return (
                  <button
                    key={district.id}
                    type="button"
                    onClick={() => {
                      setLat(district.lat);
                      setLng(district.lng);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                        : "border-border bg-surface text-ink hover:border-primary/40"
                    }`}
                  >
                    {district.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <VirtualCityMap
                lat={lat}
                lng={lng}
                radiusKm={radiusKm}
                onChange={(newLat, newLng) => {
                  setLat(newLat);
                  setLng(newLng);
                }}
              />
            </div>
          </>
        ) : (
          <>
            {/* Locality / pincode search — fallback when GPS or map taps are hard (PRD §13 #8) */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={localityQuery}
                onChange={(e) => setLocalityQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void searchLocality();
                  }
                }}
                placeholder="Search locality or pincode — e.g. Kukatpally, 500072"
                aria-label="Search locality or pincode"
                className="h-10 min-w-64 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void searchLocality()}
                disabled={geocodingLocality}
                className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                {geocodingLocality ? "Searching…" : "Find"}
              </button>
            </div>
            {localityMessage ? <p className="mt-2 text-xs text-ink-muted">{localityMessage}</p> : null}

            {/* Quick-jump preset buttons — pan the map to that area (demo presets) */}
            <p className="mt-4 text-[11px] text-ink-muted">
              Demo presets below — or search your locality above / tap the map for your real location.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DEMO_LOCATIONS.map((location) => (
                <button
                  key={location.label}
                  type="button"
                  onClick={() => {
                    setLat(location.lat);
                    setLng(location.lng);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all ${
                    lat === location.lat && lng === location.lng
                      ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                      : "border-border bg-surface hover:border-primary/40"
                  }`}
                >
                  {location.label}
                </button>
              ))}
            </div>

            {/* Interactive map */}
            <div className="mt-4">
              <MapPicker
                lat={lat}
                lng={lng}
                onChange={(newLat, newLng) => {
                  setLat(newLat);
                  setLng(newLng);
                }}
              />
            </div>
          </>
        )}
      </section>

      {/* 5 — Prescription gate (only when needed) */}
      {rxItems.length > 0 ? (
        <section className="rounded-2xl border border-danger/30 bg-danger/5 p-6 shadow-sm">
          <header className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-danger">
              <ShieldCheckIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                5. Prescription required
              </h2>
              <p className="mt-0.5 text-sm text-ink-muted">
                These medicines need a valid prescription (PRD §15 upload gate):
                <span className="mt-1 block font-medium text-ink">
                  {rxItems.map((item) => item.genericName).join(", ")}
                </span>
              </p>
            </div>
          </header>

          <div className="mt-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              disabled={uploading}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                files.forEach((file) => void uploadPrescription(file));
              }}
              className="block w-full text-sm text-ink-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground"
            />
            <p className="mt-2 text-xs text-ink-muted">
              Supported formats: <strong className="text-ink">JPG, JPEG, PNG, WebP, PDF</strong> · Max 5 MB per file (up to 5 files)
            </p>
            {uploading ? (
              <p className="mt-2 text-sm text-ink-muted">Uploading…</p>
            ) : null}
          </div>

          {prescriptions.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {prescriptions.map((prescription) => (
                <li
                  key={prescription.url}
                  className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate text-ink">
                    {prescription.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPrescriptions((current) =>
                        current.filter((p) => p.url !== prescription.url)
                      )
                    }
                    className="shrink-0 text-ink-muted hover:text-danger"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {/* Portal card — rendered on document.body so no parent stacking context can trap it */}
      {mounted && createPortal(
        <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999 }}>
          <section
            className="rounded-2xl border border-primary/35 bg-surface/95 p-4 text-ink shadow-2xl shadow-black/20 backdrop-blur-xl"
            style={{ minWidth: 280, maxWidth: 360 }}
          >
            <div className="flex items-center justify-between gap-3">
              {/* Left: summary text */}
              <div className="min-w-0">
                <p className="truncate text-xs font-bold leading-snug text-ink">
                  <span className="text-primary">
                    {items.length} medicine{items.length === 1 ? "" : "s"}
                  </span>
                  <span className="text-ink-muted"> · </span>
                  {radiusKm} km radius
                </p>
                <p className="mt-0.5 text-[11px] font-medium leading-snug text-ink-muted">
                  by {formatPickupTime(effectivePickupMinutes)}
                </p>
              </div>

              {/* Broadcast button */}
              <button
                type="button"
                onClick={submit}
                disabled={submitting || items.length === 0}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:opacity-95 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting ? "Sending…" : "Broadcast"}
                <span aria-hidden="true">→</span>
              </button>
            </div>

            {error ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] font-semibold leading-snug text-danger"
              >
                {error}
              </p>
            ) : null}
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
