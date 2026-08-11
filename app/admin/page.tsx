import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ShieldCheckIcon } from "@/components/icons";
import Link from "next/link";

export default async function AdminDashboardPage() {
  const session = await getServerSession(getAuthOptions());

  return (
    <main className="min-h-screen bg-surface-muted/30">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[{ href: "/admin", label: "Verifications" }]}
      />

      <section className="mx-auto max-w-4xl px-6 py-10">
        <p className="font-mono text-xs tracking-widest text-primary uppercase">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheckIcon className="h-3.5 w-3.5" />
            Admin
          </span>
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
          Verification queue
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Review pharmacy documents, approve verifications, and audit
          decisions. The full admin workflow ships in the next phase of the
          build.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-ink">
              Today
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              <Stat label="Awaiting" value="—" />
              <Stat label="Approved" value="—" />
              <Stat label="Rejected" value="—" />
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-ink">
              Network health
            </h2>
            <ul className="mt-3 space-y-1 text-sm text-ink-muted">
              <li>
                Total verified pharmacies: <span className="font-semibold text-ink">—</span>
              </li>
              <li>
                Avg reliability score: <span className="font-semibold text-ink">—</span>
              </li>
              <li>
                Avg confirmation accuracy:{" "}
                <span className="font-semibold text-ink">—</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6">
          <EmptyState
            tone="primary"
            icon={<ShieldCheckIcon className="h-7 w-7" />}
            title="Admin verification flow ships next"
            body="Pharmacy self-registration and the admin approval queue are next on the roadmap. The data model (Pharmacy.verification, VerificationAudit) is already in place."
            action={
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                Back to home
              </Link>
            }
          />
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-2xl font-semibold text-ink">{value}</p>
      <p className="mt-0.5 text-xs font-medium tracking-wide text-ink-muted uppercase">
        {label}
      </p>
    </div>
  );
}
