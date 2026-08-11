"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { phoneSchema } from "@/lib/validation";
import type { UserRole } from "@/models/User";
import { AdminIcon, StoreIcon, UserIcon } from "@/components/icons";

const ROLE_OPTIONS: {
  value: UserRole;
  label: string;
  description: string;
  icon: typeof UserIcon;
  tone: string;
}[] = [
  {
    value: "patient",
    label: "I need medicines",
    description: "Find and reserve medicines at nearby pharmacies.",
    icon: UserIcon,
    tone: "primary",
  },
  {
    value: "pharmacy",
    label: "I run a pharmacy",
    description: "Respond to requests from patients near your store.",
    icon: StoreIcon,
    tone: "accent",
  },
  {
    value: "admin",
    label: "Admin / verifier",
    description: "Verify pharmacies and manage the network.",
    icon: AdminIcon,
    tone: "muted",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("patient");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    const phoneResult = phoneSchema.safeParse(phone);
    if (!phoneResult.success) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        name: name.trim(),
        phone: phoneResult.data,
        role,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Could not sign you in. Check your details and try again.");
        return;
      }

      // Role comes from the signed session (existing accounts keep their DB role).
      const sessionResponse = await fetch("/api/auth/session");
      const session = await sessionResponse.json().catch(() => null);
      const sessionRole = session?.user?.role as UserRole | undefined;

      if (sessionRole === "pharmacy") router.push("/pharmacy");
      else if (sessionRole === "admin") router.push("/admin");
      else router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Couldn't sign in. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      badge="Pilot access"
      title="Sign in to PharmaLink"
      subtitle="Enter your name and mobile number. New number? We'll create your account automatically."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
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
            placeholder="e.g. Aarav Sharma"
            value={name}
            disabled={loading}
            onChange={(event) => setName(event.target.value)}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted/60 transition focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none disabled:opacity-50"
          />
        </div>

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
              onChange={(event) =>
                setPhone(event.target.value.replace(/\D/g, ""))
              }
              className="w-full px-3 text-base text-ink placeholder:text-ink-muted/60 focus:outline-none disabled:opacity-50"
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 block text-sm font-medium text-ink">
            I am joining as a…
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
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Continue"}
        </button>
      </form>
    </AuthShell>
  );
}
