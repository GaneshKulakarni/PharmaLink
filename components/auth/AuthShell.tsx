import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { LogoMark } from "@/components/icons";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  badge?: string;
}

/**
 * Centered card shell shared by the login/register pages. Adds a soft
 * gradient backdrop, an oversized decorative pill behind the card, and a
 * small top badge (e.g. "Pilot access") so the auth screen feels like
 * part of the same product as the marketing site.
 */
export function AuthShell({ title, subtitle, children, badge }: AuthShellProps) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface-muted/40 px-4 py-12">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      {/* Decorative backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute top-0 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute right-0 bottom-0 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, var(--color-border) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
      </div>

      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-primary transition-opacity hover:opacity-80"
          >
            <LogoMark className="h-9 w-9 text-primary" />
            <span className="font-display text-2xl font-semibold tracking-tight">
              {APP_NAME}
            </span>
          </Link>
          {badge ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
              {badge}
            </span>
          ) : null}
        </div>

        <div className="rounded-2xl border border-border bg-surface p-8 shadow-xl shadow-primary/5">
          <h1 className="font-display text-2xl font-semibold text-ink">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        <p className="mt-6 text-center text-xs text-ink-muted">
          By continuing you agree to the pilot terms. We never share your
          phone number with pharmacies until you confirm a pickup.
        </p>
      </div>
    </main>
  );
}
