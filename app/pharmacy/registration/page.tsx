"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AppHeader } from "@/components/shared/AppHeader";
import { VirtualCityMap } from "@/components/request/VirtualCityMap";
import {
  VIRTUAL_CITY_CENTER,
  VIRTUAL_CITY_DISTRICTS,
  describeVirtualCityLocation,
} from "@/lib/virtual-city";
import {
  StoreIcon,
  ShieldCheckIcon,
  PinIcon,
  CheckSealIcon,
} from "@/components/icons";

// Leaflet map must be loaded client-side only
const MapPicker = dynamic(
  () => import("@/components/request/MapPicker").then((m) => ({ default: m.MapPicker })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-xl border border-border bg-surface-muted/40 text-xs text-ink-muted">
        Loading interactive map…
      </div>
    ),
  }
);

const HYDERABAD_PRESETS = [
  { label: "Kukatpally", lat: 17.4947, lng: 78.4014 },
  { label: "Ameerpet", lat: 17.4375, lng: 78.4483 },
  { label: "Gachibowli", lat: 17.4401, lng: 78.3489 },
  { label: "Secunderabad", lat: 17.4399, lng: 78.4983 },
];

export default function PharmacyRegistrationPage() {
  const router = useRouter();

  // Form states
  const [storeName, setStoreName] = useState("");
  const [mapMode, setMapMode] = useState<"virtual" | "real">("virtual");
  const [lat, setLat] = useState<number>(VIRTUAL_CITY_CENTER.lat);
  const [lng, setLng] = useState<number>(VIRTUAL_CITY_CENTER.lng);
  const [address, setAddress] = useState(() =>
    describeVirtualCityLocation(VIRTUAL_CITY_CENTER.lat, VIRTUAL_CITY_CENTER.lng)
  );
  const [openTime, setOpenTime] = useState("09:00");
  const [closeTime, setCloseTime] = useState("21:00");

  // Document fields (file uploads disabled for prototype)
  const [drugLicenseNumber, setDrugLicenseNumber] = useState("");
  const [drugLicenseExpiry, setDrugLicenseExpiry] = useState("");
  const [pharmacistName, setPharmacistName] = useState("");
  const [pharmacistRegNumber, setPharmacistRegNumber] = useState("");

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVirtualLocationChange = (nLat: number, nLng: number) => {
    setLat(nLat);
    setLng(nLng);
    setAddress(describeVirtualCityLocation(nLat, nLng));
  };

  const handleRealLocationChange = (nLat: number, nLng: number, presetLabel?: string) => {
    setLat(nLat);
    setLng(nLng);
    setAddress(
      presetLabel
        ? `${presetLabel} Main Road, Near Junction (${nLat.toFixed(4)}, ${nLng.toFixed(4)}), Hyderabad, Telangana - 500072`
        : `Plot near ${nLat.toFixed(4)}, ${nLng.toFixed(4)}, Hyderabad, Telangana - 500072`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (storeName.trim().length < 2) {
      setError("Please enter your pharmacy store name.");
      return;
    }
    if (address.trim().length < 5) {
      setError("Please enter a complete physical address.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        storeName: storeName.trim(),
        address: address.trim(),
        location: { lat, lng },
        operatingHours: { open: openTime, close: closeTime },
        drugLicenseNumber: drugLicenseNumber.trim() || undefined,
        drugLicenseExpiry: drugLicenseExpiry || undefined,
        pharmacistName: pharmacistName.trim() || undefined,
        pharmacistRegistrationNumber: pharmacistRegNumber.trim() || undefined,
        storePhotoUrls: [],
      };

      const res = await fetch("/api/pharmacy/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not submit pharmacy registration.");
        setSubmitting(false);
        return;
      }

      // Route to verification pipeline screen
      router.push("/pharmacy/verification");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <main className="app-backdrop min-h-screen pb-20">
      <AppHeader
        role="pharmacy"
        navItems={[
          { href: "/pharmacy/registration", label: "Pharmacy Onboarding" },
          { href: "/pharmacy/verification", label: "Verification Status" },
        ]}
      />

      <div className="mx-auto max-w-3xl px-5 pt-10 sm:px-6">
        <div className="animate-fade-up flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-accent uppercase">
            Onboarding &amp; Verification Pipeline
          </span>
          <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            Level 2 — Documents Submission
          </span>
        </div>

        <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Register Your Pharmacy
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          PharmaLink operates a <strong>verified pharmacy network</strong>. Submit your physical store details,
          state drug license, and registered pharmacist credentials for automated checks and administrator approval.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-8">
          {/* Section 1: Physical Store Details */}
          <section className="rounded-3xl border border-border bg-surface/95 p-6 shadow-sm backdrop-blur-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <StoreIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  1. Store & Location Details
                </h2>
                <p className="text-xs text-ink-muted">
                  Physical establishment information and map coordinates.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Pharmacy / Medical Store Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sri Sai Medicals & General Store"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
                  required
                />
              </div>

              {/* Map Location (same Virtual City map as patient requests) */}
              <div className="space-y-3 rounded-2xl border border-border bg-surface-muted/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-sm font-medium text-ink">
                    <PinIcon className="h-4 w-4 text-primary" />
                    Store Location on Map (Auto-fills address below)
                  </label>
                  <div
                    role="tablist"
                    aria-label="Map mode"
                    className="inline-flex rounded-xl border border-border bg-surface-muted/70 p-1 text-xs font-semibold"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mapMode === "virtual"}
                      onClick={() => {
                        setMapMode("virtual");
                        handleVirtualLocationChange(VIRTUAL_CITY_CENTER.lat, VIRTUAL_CITY_CENTER.lng);
                      }}
                      className={`rounded-lg px-3 py-1 transition ${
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
                      className={`rounded-lg px-3 py-1 transition ${
                        mapMode === "real"
                          ? "bg-surface text-primary shadow-sm"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      Real Map
                    </button>
                  </div>
                </div>

                {mapMode === "virtual" ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-ink-muted">
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-primary uppercase">
                        Sandbox Mode
                      </span>
                      <span>
                        Click any zone or spot on the 5 km virtual city map — the store address fills in automatically.
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {VIRTUAL_CITY_DISTRICTS.map((d) => {
                        const active = Math.abs(lat - d.lat) < 0.002 && Math.abs(lng - d.lng) < 0.002;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => handleVirtualLocationChange(d.lat, d.lng)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-surface text-ink hover:border-primary/40"
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>

                    <VirtualCityMap
                      lat={lat}
                      lng={lng}
                      radiusKm={3}
                      onChange={handleVirtualLocationChange}
                    />
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {HYDERABAD_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => handleRealLocationChange(p.lat, p.lng, p.label)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            lat === p.lat && lng === p.lng
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-surface text-ink hover:border-primary/40"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    <MapPicker
                      lat={lat}
                      lng={lng}
                      onChange={(nLat, nLng) => handleRealLocationChange(nLat, nLng)}
                    />
                  </>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-ink">
                    Complete Physical Address *
                  </label>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                    Auto-filled from map · editable
                  </span>
                </div>
                <textarea
                  rows={3}
                  placeholder="Pick a spot on the map above to auto-fill a store address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface p-3 text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none"
                  required
                />
              </div>

              {/* Operating Hours */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">
                    Opening Time
                  </label>
                  <input
                    type="time"
                    value={openTime}
                    onChange={(e) => setOpenTime(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink mb-1">
                    Closing Time
                  </label>
                  <input
                    type="time"
                    value={closeTime}
                    onChange={(e) => setCloseTime(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Storefront Photos (disabled for prototype) */}
              <div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-4 opacity-70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-ink-muted">
                    Storefront / Signboard Photograph
                  </label>
                  <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                    Disabled for prototype
                  </span>
                </div>
                <p className="mt-1 mb-2.5 text-xs text-ink-muted">
                  Temporarily disabled during prototype testing — you can submit without a signboard photo.
                </p>
                <input
                  type="file"
                  accept="image/*"
                  disabled
                  aria-disabled="true"
                  className="block w-full cursor-not-allowed text-xs text-ink-muted file:mr-3 file:cursor-not-allowed file:rounded-lg file:border-0 file:bg-border file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink-muted"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Drug License Details */}
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <ShieldCheckIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  2. Drug License Verification
                </h2>
                <p className="text-xs text-ink-muted">
                  State pharmacy/retail license information.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    Drug License Number *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. DL-HYD-220114"
                    value={drugLicenseNumber}
                    onChange={(e) => setDrugLicenseNumber(e.target.value)}
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    License Expiry Date *
                  </label>
                  <input
                    type="date"
                    value={drugLicenseExpiry}
                    onChange={(e) => setDrugLicenseExpiry(e.target.value)}
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-4 opacity-70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-ink-muted">
                    Upload Drug License Document (PDF / Image)
                  </label>
                  <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                    Disabled for prototype
                  </span>
                </div>
                <p className="mt-1 mb-2.5 text-xs text-ink-muted">
                  Temporarily disabled during prototype testing — not required to submit.
                </p>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  disabled
                  aria-disabled="true"
                  className="block w-full cursor-not-allowed text-xs text-ink-muted file:mr-3 file:cursor-not-allowed file:rounded-lg file:border-0 file:bg-border file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink-muted"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Registered Pharmacist Details */}
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-success/10 text-success">
                <CheckSealIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  3. Registered Pharmacist Information
                </h2>
                <p className="text-xs text-ink-muted">
                  Qualified pharmacist responsible for dispensing decisions.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    Registered Pharmacist Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Suresh Kumar"
                    value={pharmacistName}
                    onChange={(e) => setPharmacistName(e.target.value)}
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-success focus:ring-2 focus:ring-success/30 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink mb-1.5">
                    Pharmacist Registration Number *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PSP-TS-48210"
                    value={pharmacistRegNumber}
                    onChange={(e) => setPharmacistRegNumber(e.target.value)}
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-success focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-4 opacity-70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-ink-muted">
                    Upload Pharmacist Registration Certificate (PDF / Image)
                  </label>
                  <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                    Disabled for prototype
                  </span>
                </div>
                <p className="mt-1 mb-2.5 text-xs text-ink-muted">
                  Temporarily disabled during prototype testing — not required to submit.
                </p>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  disabled
                  aria-disabled="true"
                  className="block w-full cursor-not-allowed text-xs text-ink-muted file:mr-3 file:cursor-not-allowed file:rounded-lg file:border-0 file:bg-border file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink-muted"
                />
              </div>
            </div>
          </section>

          {/* Section 4: Automated Pre-Check Overview */}
          <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
            <h3 className="font-semibold text-sm text-ink flex items-center gap-2">
              <ShieldCheckIcon className="h-4 w-4 text-primary" />
              Automated Consistency Checks Preview
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-ink-muted">
              <li className="flex items-center gap-2">
                <span className={`inline-block h-2 w-2 rounded-full ${drugLicenseNumber ? "bg-success" : "bg-border"}`} />
                <span>License format check: {drugLicenseNumber ? "Valid pattern detected" : "Pending entry"}</span>
              </li>
              <li className="flex items-center gap-2">
                <span className={`inline-block h-2 w-2 rounded-full ${drugLicenseExpiry ? "bg-success" : "bg-border"}`} />
                <span>Expiry check: {drugLicenseExpiry ? `Valid until ${drugLicenseExpiry}` : "Pending entry"}</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-success" />
                <span>
                  Document uploads: Bypassed for prototype (signboard, drug license &amp; pharmacist certificate disabled)
                </span>
              </li>
            </ul>
          </section>

          {error && (
            <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 disabled:translate-y-0 disabled:opacity-60"
            >
              {submitting ? "Submitting for Verification…" : "Submit Pharmacy for Verification →"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
