"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { emailSchema, otpSchema } from "@/lib/validation";
import type { UserRole } from "@/models/User";
import {
  AdminIcon,
  StoreIcon,
  UserIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
} from "@/components/icons";

const ROLE_OPTIONS: {
  value: UserRole;
  label: string;
  tag: string;
  description: string;
  icon: typeof UserIcon;
  tone: "primary" | "accent" | "muted";
}[] = [
  {
    value: "patient",
    label: "Patient / Caregiver",
    tag: "Popular",
    description: "Broadcast a medicine list and reserve stock at verified nearby stores.",
    icon: UserIcon,
    tone: "primary",
  },
  {
    value: "pharmacy",
    label: "Pharmacy Owner",
    tag: "Partner",
    description: "Onboard your store, verify license credentials, and confirm reservations.",
    icon: StoreIcon,
    tone: "accent",
  },
  {
    value: "admin",
    label: "Admin / Verifier",
    tag: "Restricted",
    description: "Existing provisioned admin accounts only — new emails cannot self-register.",
    icon: AdminIcon,
    tone: "muted",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("patient");
  const [otp, setOtp] = useState("");
  const [delivery, setDelivery] = useState<"smtp" | "resend" | "console" | "admin_pin" | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Preselect the role from landing-page links (?role=pharmacy etc.).
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("role");
    if (requested === "pharmacy" || requested === "admin" || requested === "patient") {
      setRole(requested);
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  const trimmedEmail = email.trim().toLowerCase();
  const isEmailValid = emailSchema.safeParse(trimmedEmail).success;

  const requestOtpCode = async () => {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: trimmedEmail }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        delivery: null as "smtp" | "resend" | "console" | "admin_pin" | null,
        error: body?.error ?? "Could not send the verification code. Please try again.",
      };
    }
    return {
      ok: true,
      delivery: (body?.data?.delivery as "smtp" | "resend" | "console" | "admin_pin" | undefined) ?? null,
      error: null,
    };
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const emailResult = emailSchema.safeParse(trimmedEmail);
    if (!emailResult.success) {
      setError("Please enter a valid email address (e.g., name@example.com).");
      return;
    }

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    setSendingOtp(true);
    try {
      const result = await requestOtpCode();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDelivery(result.delivery);
      setEmail(emailResult.data);
      setStep("otp");
      setResendCooldown(30);
    } catch {
      setError("Network error while sending the verification code. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || sendingOtp) return;
    setError(null);
    setInfo(null);
    setSendingOtp(true);
    try {
      const result = await requestOtpCode();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDelivery(result.delivery);
      setInfo("A fresh 6-digit verification code has been sent.");
      setResendCooldown(30);
    } catch {
      setError("Network error while resending the code. Please try again.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const otpResult = otpSchema.safeParse(otp);
    if (!otpResult.success) {
      setError("Enter the 6-digit verification code sent to your email.");
      return;
    }

    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: trimmedEmail,
        name: name.trim(),
        role,
        otp: otp.trim(),
        redirect: false,
      });

      if (!result || result.error) {
        setError("Invalid or expired verification code. Please try again.");
        setLoading(false);
        return;
      }

      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await sessionRes.json().catch(() => null);
      const userRole = sessionData?.user?.role as UserRole | undefined;

      if (userRole === "patient") {
        router.push("/dashboard");
      } else if (userRole === "admin") {
        router.push("/admin");
      } else if (userRole === "pharmacy") {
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
      badge="Email Verification"
      title={step === "email" ? "Sign in or create account" : delivery === "admin_pin" ? "Enter admin passcode" : "Verify your email"}
      subtitle={
        step === "email"
          ? "Enter your valid email address to receive a one-time 6-digit code. New accounts are created automatically after verification."
          : delivery === "admin_pin"
            ? `Enter your assigned 6-digit admin passcode for ${email}.`
            : `We sent a 6-digit verification code to ${email}.`
      }
    >
      {/* Compact 2-Step Progress Indicator */}
      <div className="mb-6 flex items-center gap-2 text-[11px] font-bold">
        <div
          className={`flex flex-1 items-center gap-2 rounded-full border px-3 py-1.5 transition-colors ${
            step === "email"
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-success/30 bg-success/10 text-success"
          }`}
        >
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
              step === "email"
                ? "bg-primary text-primary-foreground"
                : "bg-success text-primary-foreground"
            }`}
          >
            {step === "email" ? "1" : "✓"}
          </span>
          <span className="truncate">Email &amp; Role</span>
        </div>
        <div className="h-px w-4 shrink-0 bg-border" aria-hidden="true" />
        <div
          className={`flex flex-1 items-center gap-2 rounded-full border px-3 py-1.5 transition-colors ${
            step === "otp"
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border bg-surface-muted/60 text-ink-muted"
          }`}
        >
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
              step === "otp"
                ? "bg-primary text-primary-foreground"
                : "bg-border text-ink-muted"
            }`}
          >
            2
          </span>
          <span className="truncate">Verify Code</span>
        </div>
      </div>

      {step === "email" ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-email"
                className="block text-xs font-bold tracking-wide text-ink uppercase"
              >
                Email address
              </label>
              {email.length > 0 ? (
                <span
                  className={`text-[11px] font-semibold ${
                    isEmailValid ? "text-success" : "text-ink-muted"
                  }`}
                >
                  {isEmailValid ? "Valid email ✓" : "Enter a valid email"}
                </span>
              ) : null}
            </div>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              disabled={loading || sendingOtp}
              onChange={(e) => setEmail(e.target.value)}
              className="h-12 w-full rounded-xl border border-border bg-surface-muted/40 px-3.5 text-base text-ink placeholder:text-ink-muted/50 transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/25 focus:outline-none disabled:opacity-50"
              required
            />
          </div>

          <div>
            <label
              htmlFor="login-name"
              className="mb-1.5 block text-xs font-bold tracking-wide text-ink uppercase"
            >
              Full name
            </label>
            <input
              id="login-name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Ramesh Kumar"
              value={name}
              disabled={loading || sendingOtp}
              onChange={(e) => setName(e.target.value)}
              className="h-12 w-full rounded-xl border border-border bg-surface-muted/40 px-3.5 text-base text-ink placeholder:text-ink-muted/50 transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/25 focus:outline-none disabled:opacity-50"
              required
            />
          </div>

          <fieldset className="pt-1">
            <legend className="mb-2 block text-xs font-bold tracking-wide text-ink uppercase">
              Choose your role
            </legend>
            <div className="grid gap-2.5">
              {ROLE_OPTIONS.map((option) => {
                const selected = role === option.value;
                const Icon = option.icon;
                return (
                  <label
                    key={option.value}
                    className={`group relative flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-all ${
                      selected
                        ? "border-primary bg-primary/10 shadow-sm shadow-primary/10 ring-1 ring-primary/30"
                        : "border-border bg-surface-muted/30 hover:border-primary/40 hover:bg-surface-muted/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={option.value}
                      checked={selected}
                      disabled={loading || sendingOtp}
                      onChange={() => setRole(option.value)}
                      className="sr-only"
                    />
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : option.tone === "accent"
                            ? "bg-accent/15 text-accent"
                            : option.tone === "muted"
                              ? "bg-surface-muted text-ink-muted"
                              : "bg-primary/15 text-primary"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink">
                          {option.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                            selected
                              ? "bg-primary text-primary-foreground"
                              : "bg-surface-muted text-ink-muted"
                          }`}
                        >
                          {selected ? "Selected" : option.tag}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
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
              className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs font-semibold text-danger"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading || sendingOtp || !isEmailValid}
            className="btn-shimmer group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span>{sendingOtp ? "Sending code…" : "Send verification code"}</span>
            {!sendingOtp ? (
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            ) : null}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div className="rounded-2xl border border-primary/25 bg-primary/10 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-primary">
              <ShieldCheckIcon className="h-4 w-4" />
              {delivery === "admin_pin"
                ? "Admin passcode required"
                : delivery === "console"
                  ? "Code generated (dev console mode)"
                  : "Verification code sent to your inbox"}
            </p>
            <p className="mt-1 leading-relaxed text-ink-muted">
              {delivery === "admin_pin" ? (
                <>
                  No email was sent for this admin profile. Enter your fixed 6-digit admin passcode to continue.
                </>
              ) : delivery === "console" ? (
                <>
                  Email delivery is in local mode (
                  <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px] text-ink">
                    EMAIL_PROVIDER=console
                  </code>
                  ). Check your server terminal for the 6-digit code, or set{" "}
                  <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px] text-ink">
                    RESEND_API_KEY
                  </code>{" "}
                  in <code className="font-mono text-[11px] text-ink">.env.local</code> to send real emails.
                </>
              ) : (
                <>
                  Check your inbox (and spam folder) for a 6-digit code sent to{" "}
                  <strong className="text-ink">{email}</strong>. It expires in 10 minutes and can only be used once.
                </>
              )}
            </p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-otp"
                className="block text-xs font-bold tracking-wide text-ink uppercase"
              >
                6-digit verification code
              </label>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError(null);
                  setInfo(null);
                  setOtp("");
                }}
                className="text-xs font-bold text-primary hover:underline"
              >
                Change email
              </button>
            </div>
            <input
              id="login-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              placeholder="• • • • • •"
              value={otp}
              disabled={loading}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="h-14 w-full rounded-2xl border border-border bg-surface-muted/40 px-4 text-center font-mono text-2xl font-bold tracking-[0.45em] text-ink placeholder:tracking-[0.25em] placeholder:text-ink-muted/40 transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/25 focus:outline-none disabled:opacity-50"
              required
            />
          </div>

          {info ? (
            <p className="rounded-xl border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs font-semibold text-success">
              {info}
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs font-semibold text-danger"
            >
              {error}
            </p>
          ) : null}

          <div className="space-y-2.5">
            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="btn-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {loading ? "Verifying…" : "Verify & sign in"}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError(null);
                  setInfo(null);
                  setOtp("");
                }}
                className="font-semibold text-ink-muted transition hover:text-ink"
              >
                ← Back to details
              </button>
              {delivery !== "admin_pin" ? (
                <button
                  type="button"
                  disabled={resendCooldown > 0 || sendingOtp}
                  onClick={handleResendOtp}
                  className="font-bold text-primary transition hover:underline disabled:cursor-not-allowed disabled:text-ink-muted disabled:no-underline"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                </button>
              ) : null}
            </div>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
