"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MedicineSearch } from "@/components/request/MedicineSearch";
import {
  DEFAULT_RADIUS_KM,
  PICKUP_DEADLINE_MINUTES,
  RADIUS_OPTIONS_KM,
} from "@/lib/constants";
import type { MedicineDTO } from "@/types";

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

export function RequestWizard() {
  const router = useRouter();
  const [items, setItems] = useState<WizardItem[]>([]);
  const [radiusKm, setRadiusKm] = useState<number>(DEFAULT_RADIUS_KM);
  const [pickupMinutes, setPickupMinutes] = useState<number>(180);
  const [lat, setLat] = useState(DEMO_LOCATIONS[0].lat);
  const [lng, setLng] = useState(DEMO_LOCATIONS[0].lng);
  const [prescriptions, setPrescriptions] = useState<PrescriptionUpload[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rxItems = items.filter((item) => item.requiresRx);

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
      current
        .map((item) =>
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
          pickupBy: new Date(Date.now() + pickupMinutes * 60_000).toISOString(),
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
      {/* 1 — Medicines */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          1. Add medicines
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Search by generic name or brand — e.g. “dolo” finds paracetamol.
        </p>

        <div className="mt-4">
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
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          2. Search radius
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          We broadcast to verified pharmacies within this distance.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {RADIUS_OPTIONS_KM.map((radius) => (
            <button
              key={radius}
              type="button"
              onClick={() => setRadiusKm(radius)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                radiusKm === radius
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface hover:border-primary/40"
              }`}
            >
              {radius} km
            </button>
          ))}
        </div>
      </section>

      {/* 3 — Pickup deadline */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          3. Pickup deadline
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Pharmacies must confirm availability before this time.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {PICKUP_DEADLINE_MINUTES.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => setPickupMinutes(minutes)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                pickupMinutes === minutes
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface hover:border-primary/40"
              }`}
            >
              by {formatPickupTime(minutes)}
              <span className="block text-[10px] font-normal opacity-80">
                ~{minutes / 60} hr
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4 — Pickup location */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          4. Pickup location
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Choose a demo locality or enter coordinates directly.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {DEMO_LOCATIONS.map((location) => (
            <button
              key={location.label}
              type="button"
              onClick={() => {
                setLat(location.lat);
                setLng(location.lng);
              }}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                lat === location.lat && lng === location.lng
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface hover:border-primary/40"
              }`}
            >
              {location.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-muted">
              Latitude
            </span>
            <input
              type="number"
              step="0.0001"
              value={lat}
              onChange={(event) => setLat(Number(event.target.value))}
              className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-muted">
              Longitude
            </span>
            <input
              type="number"
              step="0.0001"
              value={lng}
              onChange={(event) => setLng(Number(event.target.value))}
              className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* 5 — Prescription gate (only when needed) */}
      {rxItems.length > 0 ? (
        <section className="rounded-2xl border border-danger/30 bg-danger/5 p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            5. Prescription required
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            These medicines need a valid prescription (PRD §15 upload gate):
            <span className="mt-1 block font-medium text-ink">
              {rxItems.map((item) => item.genericName).join(", ")}
            </span>
          </p>

          <div className="mt-4">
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

      {/* Summary + submit */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-ink-muted">
            <span className="font-semibold text-ink">{items.length}</span>{" "}
            medicine{items.length === 1 ? "" : "s"} ·{" "}
            <span className="font-semibold text-ink">{radiusKm} km</span> radius
            · pickup by{" "}
            <span className="font-semibold text-ink">
              {formatPickupTime(pickupMinutes)}
            </span>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={submit}
            disabled={submitting || items.length === 0}
            className="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-2 focus:outline-offset-2 focus:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Broadcasting…" : "Broadcast to pharmacies"}
          </button>
        </div>
      </section>
    </div>
  );
}
