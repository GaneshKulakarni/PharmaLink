"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { phoneSchema, otpSchema } from "@/lib/validation";
import type { UserRole } from "@/models/User";
import { AdminIcon, StoreIcon, UserIcon, ShieldCheckIcon } from "@/components/icons";

const ROLE_OPTIONS: {
  value: UserRole;
  label: string;
  description: string;
  icon: typeof UserIcon;
  tone: string;
}[] = [
  {
    value: "patient",
    label: "Patient / Consumer",
    description: "Search, compare, and reserve medicines at verified nearby pharmacies.",
    icon: UserIcon,
    tone: "primary",
  },
  {
    value: "pharmacy",
    label: "Pharmacy Owner",
    description: "Onboard your store, verify license & pharmacist credentials, and fulfill orders.",
    icon: StoreIcon,
    tone: "accent",
  },
  {
    value: "admin",
    label: "Admin / Verifier",
    description: "Existing admin accounts only (provisioned by the network operator) — new phone numbers cannot self-register as admin.",
    icon: AdminIcon,
    tone: "muted",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("patient");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Preselect the role from landing-page links (?role=pharmacy etc.).
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("role");
    if (requested === "pharmacy" || requested === "admin" || requested === "patient") {
      setRole(requested);
    }
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const phoneResult = phoneSchema.safeParse(phone);
    if (!phoneResult.success) {
      setError("Please enter a valid 10-digit Indian mobile number (e.g., 9876543210).");
      return;
    }

    if (name.trim().length < 2) {
      setError("Please enter your name.");
      return;
    }

    setSendingOtp(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not send the OTP. Please try again.");
        return;
      }
      setStep("otp");
    } catch {
      setError("Network error while sending the OTP. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const otpResult = otpSchema.safeParse(otp);
    if (!otpResult.success) {
      setError("Enter a 6-digit OTP code (e.g. 123456).");
      return;
    }

    setLoading(true);

    try {
      const result = await signIn("credentials", {
        phone: phone.trim(),
        name: name.trim(),
        role,
        otp: otp.trim(),
        redirect: false,
      });

      if (!result || result.error) {
        setError("Authentication failed. Please check your credentials and try again.");
        setLoading(false);
        return;
      }

      // Read current session to determine routing
      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await sessionRes.json().catch(() => null);
      const userRole = sessionData?.user?.role as UserRole | undefined;

      if (userRole === "patient") {
        router.push("/dashboard");
      } else if (userRole === "admin") {
        router.push("/admin");
      } else if (userRole === "pharmacy") {
        // Check pharmacy profile status
        const profileRes = await fetch("/api/pharmacy/register");
        const profileData = await profileRes.json().catch(() => null);
        
        if (!profileData?.data) {
          router.push("/pharmacy/registration");
        } else if (profileData.data.verificationStatus !== "verified") {
          router.push("/pharmacy/verification");
        } else {
          router.push("/pharmacy");
        }
      } else {
        router.push("/dashboard");
      }

      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  };

  return (
    <AuthShell
      badge="Verified Pharmacy Network"
      title={step === "phone" ? "Sign in to PharmaLink" : "Verify Mobile Number"}
      subtitle={
        step === "phone"
          ? "Enter your mobile number to receive a one-time passcode. New accounts are provisioned automatically."
          : `We sent a 6-digit verification code to +91 ${phone}.`
      }
    >
      {step === "phone" ? (
        <form onSubmit={handleSendOtp} className="space-y-5">
          <div>
            <label
              htmlFor="login-phone"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Mobile number
            </label>
            <div className="flex h-11 overflow-hidden rounded-lg border border-border bg-surface transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
              <span className="flex items-center border-r border-border bg-surface-muted px-3 text-sm font-semibold text-ink-muted">
                +91
              </span>
              <input
                id="login-phone"
                type="tel"
                autoComplete="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="9876543210"
                value={phone}
                disabled={loading}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                className="w-full px-3 text-base text-ink placeholder:text-ink-muted/60 focus:outline-none disabled:opacity-50"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-name"
              className="mb-1.5 block text-sm font-medium text-ink"
            >
              Full name
            </label>
            <input
              id="login-name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Ramesh Kumar"
              value={name}
              disabled={loading}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted/60 transition focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none disabled:opacity-50"
              required
            />
          </div>

          <fieldset>
            <legend className="mb-2 block text-sm font-medium text-ink">
              Select your account role
            </legend>
            <div className="grid gap-2.5">
              {ROLE_OPTIONS.map((option) => {
                const selected = role === option.value;
                const Icon = option.icon;
                return (
                  <label
                    key={option.value}
                    className={`group flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all ${
                      selected
                        ? "border-primary bg-primary/5 shadow-sm shadow-primary/10"
                        : "border-border bg-surface hover:border-primary/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={option.value}
                      checked={selected}
                      disabled={loading}
                      onChange={() => setRole(option.value)}
                      className="sr-only"
                    />
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        selected
                          ? "bg-primary text-primary-foreground"
                          : option.tone === "accent"
                            ? "bg-accent/10 text-accent"
                            : option.tone === "muted"
                              ? "bg-ink-muted/10 text-ink-muted"
                              : "bg-primary/10 text-primary"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {option.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading || sendingOtp || phone.length < 10}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60"
          >
            {sendingOtp ? "Sending code…" : "Send Verification Code →"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          {/* Test mode banner */}
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-primary">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldCheckIcon className="h-4 w-4" />
              One-time passcode sent
            </p>
            <p className="mt-1 text-ink-muted">
              Enter the 6-digit code sent to +91 {phone}. It expires in 10 minutes and can be used once.
              In local development (SMS_PROVIDER=console) the code is printed in the server terminal.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-otp"
                className="block text-sm font-medium text-ink"
              >
                6-digit OTP
              </label>
              <button
                type="button"
                onClick={() => setStep("phone")}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Change number
              </button>
            </div>
            <input
              id="login-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              placeholder="123456"
              value={otp}
              disabled={loading}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="font-mono h-12 w-full rounded-lg border border-border bg-surface px-3 text-center text-2xl font-bold tracking-[0.4em] text-ink transition focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none disabled:opacity-50"
              required
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60"
            >
              {loading ? "Verifying…" : "Verify & Sign In"}
            </button>

            <button
              type="button"
              onClick={() => setStep("phone")}
              className="inline-flex w-full items-center justify-center py-2 text-xs font-medium text-ink-muted hover:text-ink"
            >
              ← Back to mobile entry
            </button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
