import Link from "next/link";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { AvailabilityWatches } from "@/components/patient/AvailabilityWatches";
import { getPatientRequests } from "@/lib/requests";
import { PlusIcon, SparkIcon, BroadcastIcon, CheckSealIcon, ClockIcon } from "@/components/icons";

function formatDate(iso: Date): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatRelative(iso: Date): string {
  const diffMs = iso.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const minutes = Math.round(abs / 60_000);
  if (minutes < 60) return diffMs >= 0 ? `in ${minutes} min` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return diffMs >= 0 ? `in ${hours} hr` : `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return diffMs >= 0 ? `in ${days} d` : `${days} d ago`;
}

export default async function PatientDashboardPage() {
  const session = await getServerSession(getAuthOptions());
  const requests = session?.user?.id
    ? await getPatientRequests(session.user.id)
    : [];

  const live = requests.filter((r) =>
    ["broadcasting", "matched"].includes(r.status)
  );
  const past = requests.filter(
    (r) => !["broadcasting", "matched"].includes(r.status)
  );
  const completedCount = requests.filter((r) =>
    ["confirmed", "fulfilled"].includes(r.status)
  ).length;

  return (
    <main className="app-backdrop min-h-screen">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/dashboard/new", label: "New request" },
        ]}
      />

      <section className="mx-auto max-w-5xl px-5 pt-10 pb-8 sm:px-6">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
              <SparkIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Patient Dashboard
            </span>
            <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Hi, {session?.user?.name?.split(" ")[0] ?? "there"}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
              Broadcast a medicine list once — every verified pharmacy around you responds at the same time.
            </p>
          </div>
          <Link
            href="/dashboard/new"
            className="btn-shimmer inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PlusIcon className="h-4 w-4" aria-hidden="true" />
            New request
          </Link>
        </div>

        {/* Summary Stat Strip */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface/90 p-4 shadow-sm backdrop-blur-sm">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <BroadcastIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-2xl leading-none font-bold text-ink">
                {live.length}
              </p>
              <p className="mt-1 text-xs font-medium text-ink-muted">
                Active broadcasts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface/90 p-4 shadow-sm backdrop-blur-sm">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success">
              <CheckSealIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-2xl leading-none font-bold text-ink">
                {completedCount}
              </p>
              <p className="mt-1 text-xs font-medium text-ink-muted">
                Confirmed &amp; fulfilled
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface/90 p-4 shadow-sm backdrop-blur-sm">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <ClockIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-2xl leading-none font-bold text-ink">
                {requests.length}
              </p>
              <p className="mt-1 text-xs font-medium text-ink-muted">
                Total requests
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-20 sm:px-6">
        <AvailabilityWatches />

        {live.length > 0 ? (
          <div className="mb-10">
            <h2 className="font-display flex items-center gap-2.5 text-lg font-bold text-ink">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
              </span>
              Live now
            </h2>
            <ul className="mt-3.5 grid gap-4 sm:grid-cols-2">
              {live.map((request) => (
                <RequestCard
                  key={request._id.toString()}
                  request={request}
                  live
                />
              ))}
            </ul>
          </div>
        ) : null}

        <div>
          <div className="flex items-end justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">
              {live.length > 0 ? "Previous requests" : "Your requests"}
            </h2>
            <p className="text-xs font-medium text-ink-muted">
              Showing {Math.min(past.length, 10)} most recent
            </p>
          </div>

          {requests.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                tone="primary"
                icon={<SparkIcon className="h-7 w-7" />}
                title="No requests yet"
                body="Add your medicines, choose a radius and pickup deadline, and broadcast to nearby verified pharmacies."
                action={
                  <Link
                    href="/dashboard/new"
                    className="btn-shimmer inline-flex items-center gap-1.5 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5"
                  >
                    <PlusIcon className="h-4 w-4" aria-hidden="true" />
                    Create your first request
                  </Link>
                }
              />
            </div>
          ) : past.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border bg-surface/90 p-6 shadow-sm">
              <Skeleton className="h-4 w-40" />
              <p className="mt-2 text-sm text-ink-muted">
                Once a request closes (confirmed, expired, or cancelled) it will appear here.
              </p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2">
              {past.map((request) => (
                <RequestCard
                  key={request._id.toString()}
                  request={request}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

interface RequestCardProps {
  request: {
    _id: { toString(): string };
    items: { name: string; quantity: number }[];
    pickupBy: Date;
    radiusKm: number;
    status: string;
  };
  live?: boolean;
}

function RequestCard({ request, live }: RequestCardProps) {
  const summary =
    request.items.length <= 2
      ? request.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")
      : `${request.items
          .slice(0, 2)
          .map((i) => `${i.name} ×${i.quantity}`)
          .join(", ")} +${request.items.length - 2} more`;

  return (
    <li>
      <div
        className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border bg-surface/95 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
          live
            ? "border-accent/45 hover:border-accent hover:shadow-accent/10"
            : "border-border hover:border-primary/45 hover:shadow-primary/10"
        }`}
      >
        {live ? (
          <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-accent via-warning to-accent" />
        ) : null}
        <Link href={`/dashboard/requests/${request._id.toString()}`} className="block">
          <div className="flex items-start justify-between gap-3">
            <p className="line-clamp-2 text-sm font-bold text-ink group-hover:text-primary">
              {summary}
            </p>
            <StatusBadge status={request.status} />
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium">
              {request.items.length} item{request.items.length === 1 ? "" : "s"}
            </span>
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium">
              {request.radiusKm} km radius
            </span>
            <span className="font-medium">
              {live
                ? `Pickup ${formatRelative(new Date(request.pickupBy))}`
                : `Pickup ${formatDate(request.pickupBy)}`}
            </span>
          </div>
        </Link>
        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3.5">
          <Link
            href={`/dashboard/requests/${request._id.toString()}`}
            className={`inline-flex items-center gap-1 text-sm font-bold ${
              live ? "text-accent" : "text-primary"
            }`}
          >
            <span>{live ? "Watch live matches" : "View request details"}</span>
            <span
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-1"
            >
              →
            </span>
          </Link>
          <Link
            href={`/dashboard/new?repeat=${request._id.toString()}`}
            className="rounded-lg border border-border bg-surface-muted/60 px-2.5 py-1 text-[11px] font-bold text-ink transition hover:border-primary/40 hover:text-primary"
          >
            Repeat
          </Link>
        </div>
      </div>
    </li>
  );
}
