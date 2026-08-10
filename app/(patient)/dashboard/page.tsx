import Link from "next/link";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { getPatientRequests } from "@/lib/requests";
import type { RequestStatus } from "@/models/Request";

function formatDate(iso: Date): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function PatientDashboardPage() {
  const session = await getServerSession(getAuthOptions());
  const requests = session?.user?.id
    ? await getPatientRequests(session.user.id)
    : [];

  return (
    <main className="min-h-screen bg-surface">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        navItems={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/dashboard/new", label: "New request" },
        ]}
      />

      <section className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold text-ink">
              Hi, {session?.user?.name?.split(" ")[0] ?? "there"}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Broadcast a medicine list once — every verified pharmacy around
              you responds at the same time.
            </p>
          </div>
          <Link
            href="/dashboard/new"
            className="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
          >
            + New request
          </Link>
        </div>

        <div className="mt-10">
          <h2 className="font-display text-xl font-semibold text-ink">
            Your requests
          </h2>

          {requests.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border bg-surface-muted p-10 text-center">
              <p className="font-display text-lg font-semibold text-ink">
                No requests yet
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
                Add your medicines, choose a radius and pickup deadline, and
                broadcast to nearby verified pharmacies.
              </p>
              <Link
                href="/dashboard/new"
                className="mt-6 inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Create your first request
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {requests.map((request) => (
                <li key={request._id.toString()}>
                  <Link
                    href={`/dashboard/requests/${request._id.toString()}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface-muted"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {request.items
                          .map((item) => `${item.name} ×${item.quantity}`)
                          .join(", ")}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Pickup by{" "}
                        {formatDate(request.pickupBy)} · {request.radiusKm} km
                        radius
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <StatusBadge status={request.status as RequestStatus} />
                      <span className="text-ink-muted" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
