"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/shared/Skeleton";
import {
  ClockIcon,
  ShieldCheckIcon,
  StoreIcon,
  UserIcon,
} from "@/components/icons";

interface PharmacyProfileData {
  id: string;
  storeName: string;
  address: string;
  operatingHours: {
    open: string;
    close: string;
  };
  verificationStatus: string;
  isVerified: boolean;
  pharmacistName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-border bg-surface-muted/40 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-primary focus:bg-surface focus:outline-none";

export function PharmacySettingsForm() {
  const [profile, setProfile] = useState<PharmacyProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const [storeName, setStoreName] = useState("");
  const [address, setAddress] = useState("");
  const [openTime, setOpenTime] = useState("09:00");
  const [closeTime, setCloseTime] = useState("21:00");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/pharmacy/profile");
        const body = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok || !body?.data) {
          setError(body?.error ?? "Could not load pharmacy settings.");
          return;
        }
        const data: PharmacyProfileData = body.data;
        setProfile(data);
        setStoreName(data.storeName);
        setAddress(data.address);
        setOpenTime(data.operatingHours.open);
        setCloseTime(data.operatingHours.close);
        setOwnerName(data.ownerName);
        setOwnerPhone(data.ownerPhone);
      } catch {
        if (active) setError("Network error while loading settings.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const is24x7 = openTime === "00:00" && closeTime === "00:00";

  const handleToggle24x7 = () => {
    setSavedMessage(null);
    if (is24x7) {
      setOpenTime("09:00");
      setCloseTime("21:00");
    } else {
      setOpenTime("00:00");
      setCloseTime("00:00");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMessage(null);

    const cleanedPhone = ownerPhone.replace(/\D/g, "");
    if (cleanedPhone && !/^[6-9]\d{9}$/.test(cleanedPhone)) {
      setError("Enter a valid 10-digit Indian mobile number, or leave it blank.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/pharmacy/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: storeName.trim(),
          address: address.trim(),
          operatingHours: { open: openTime, close: closeTime },
          ownerName: ownerName.trim(),
          ownerPhone: cleanedPhone,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not save changes.");
        return;
      }

      setOwnerPhone(cleanedPhone);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              storeName: body?.data?.storeName ?? storeName.trim(),
              address: body?.data?.address ?? address.trim(),
              operatingHours: body?.data?.operatingHours ?? {
                open: openTime,
                close: closeTime,
              },
              ownerName: body?.data?.ownerName ?? ownerName.trim(),
              ownerPhone: body?.data?.ownerPhone ?? cleanedPhone,
            }
          : prev
      );
      setSavedMessage("Store settings saved.");
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!profile) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
      >
        {error ?? "No pharmacy profile found."}
      </p>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
      {savedMessage ? (
        <p
          role="status"
          className="rounded-xl border border-success/30 bg-success/5 px-4 py-3 text-sm font-medium text-success"
        >
          {savedMessage}
        </p>
      ) : null}

      {/* Verification overview */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheckIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink">Verification status</p>
              <StatusBadge status={profile.verificationStatus} kind="verification" />
            </div>
            <p className="text-xs text-ink-muted">
              License documents and drug license numbers are managed on the verification page.
            </p>
          </div>
        </div>
        <Link
          href="/pharmacy/verification"
          className="rounded-lg border border-border bg-surface-muted/50 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-surface-muted"
        >
          View verification →
        </Link>
      </div>

      {/* Store details & opening hours */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <StoreIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Store profile &amp; hours
            </h2>
            <p className="text-xs text-ink-muted">
              Shown to patients once you answer a request or confirm a reservation.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="storeName" className="block text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Store name
            </label>
            <input
              id="storeName"
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={storeName}
              onChange={(e) => {
                setStoreName(e.target.value);
                setSavedMessage(null);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="storeAddress" className="block text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Store address
            </label>
            <textarea
              id="storeAddress"
              rows={2}
              required
              minLength={5}
              maxLength={500}
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setSavedMessage(null);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-ink-muted uppercase">
              <ClockIcon className="h-4 w-4 text-primary" aria-hidden="true" />
              Operating hours
            </div>
            <button
              type="button"
              onClick={handleToggle24x7}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                is24x7
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-surface-muted/50 text-ink-muted hover:border-primary/40 hover:text-ink"
              }`}
            >
              {is24x7 ? "✓ Open 24×7" : "Set open 24×7"}
            </button>
          </div>

          <div>
            <label htmlFor="openTime" className="block text-xs font-medium text-ink-muted">
              Opening time
            </label>
            <input
              id="openTime"
              type="time"
              required
              disabled={is24x7}
              value={openTime}
              onChange={(e) => {
                setOpenTime(e.target.value);
                setSavedMessage(null);
              }}
              className={`${INPUT_CLASS} disabled:opacity-60`}
            />
          </div>

          <div>
            <label htmlFor="closeTime" className="block text-xs font-medium text-ink-muted">
              Closing time
            </label>
            <input
              id="closeTime"
              type="time"
              required
              disabled={is24x7}
              value={closeTime}
              onChange={(e) => {
                setCloseTime(e.target.value);
                setSavedMessage(null);
              }}
              className={`${INPUT_CLASS} disabled:opacity-60`}
            />
          </div>
        </div>
      </section>

      {/* Owner contact details */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <UserIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Contact details
            </h2>
            <p className="text-xs text-ink-muted">
              Used for reservation alerts and admin verification follow-ups.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ownerName" className="block text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Owner / contact name
            </label>
            <input
              id="ownerName"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={ownerName}
              onChange={(e) => {
                setOwnerName(e.target.value);
                setSavedMessage(null);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="ownerPhone" className="block text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Contact mobile (optional)
            </label>
            <input
              id="ownerPhone"
              type="tel"
              inputMode="numeric"
              placeholder="10-digit mobile number"
              maxLength={10}
              value={ownerPhone}
              onChange={(e) => {
                setOwnerPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                setSavedMessage(null);
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="ownerEmail" className="block text-xs font-semibold tracking-wider text-ink-muted uppercase">
              Verified login email
            </label>
            <input
              id="ownerEmail"
              type="email"
              readOnly
              value={profile.ownerEmail}
              className={`${INPUT_CLASS} cursor-not-allowed opacity-75`}
            />
            <p className="mt-1 text-xs text-ink-muted">
              Order alerts and OTP verification codes are sent to this email.
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:opacity-95 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}
