"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AuthShell } from "@/components/auth/AuthShell";
import { phoneSchema } from "@/lib/validation";
import type { UserRole } from "@/models/User";

const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] = [
  {
    value: "patient",
    label: "I need medicines",
    description: "Find and reserve medicines at nearby pharmacies.",
  },
  {
    value: "pharmacy",
    label: "I run a pharmacy",
    description: "Respond to requests from patients near your store.",
  },
  {
    value: "admin",
    label: "Admin / verifier",
    description: "Verify pharmacies and manage the network.",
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
      title="Sign in to PharmaLink"
      subtitle="Enter your name and mobile number. New number? We'll create your account automatically."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
            className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="login-phone"
            className="mb-1.5 block text-sm font-medium text-ink"
          >
            Mobile number
          </label>
          <div className="flex h-11 overflow-hidden rounded-lg border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
            <span className="flex items-center border-r border-border bg-surface-muted px-3 text-sm font-medium text-ink-muted">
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
          <legend className="mb-1.5 block text-sm font-medium text-ink">
            I am joining as a…
          </legend>
          <div className="grid gap-3">
            {ROLE_OPTIONS.map((option) => {
              const selected = role === option.value;
              return (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/40"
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
                  <span className="block text-sm font-semibold text-ink">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted">
                    {option.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-2 focus:outline-offset-2 focus:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Login"}
        </button>
      </form>
    </AuthShell>
  );
}
