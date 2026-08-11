import Link from "next/link";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { getPatientRequests } from "@/lib/requests";
import { PlusIcon, SparkIcon } from "@/components/icons";
import type { RequestStatus } from "@/models/Request";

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

  return (
    <main className="min-h-screen bg-surface-muted/30">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/dashboard/new", label: "New request" },
        ]}
      />

      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-64"
          style={{
            background:
              "linear-gradient(180deg, var(--color-primary)/0.10 0%, transparent 100%)",
          }}
        />
        <div className="relative z-10 mx-auto max-w-5xl px-6 pt-10 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs tracking-widest text-primary uppercase">
                Your dashboard
              </p>
              <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
                Hi, {session?.user?.name?.split(" ")[0] ?? "there"} 👋
              </h1>
              <p className="mt-2 max-w-xl text-sm text-ink-muted">
                Broadcast a medicine list once — every verified pharmacy
                around you responds at the same time.
              </p>
            </div>
            <Link
              href="/dashboard/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <PlusIcon className="h-4 w-4" />
              New request
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-16">
        {live.length > 0 ? (
          <div className="mb-10">
            <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-ink">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
              </span>
              Live now
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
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
          <div className="flex items-end justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">
              {live.length > 0 ? "Previous requests" : "Your requests"}
            </h2>
            <p className="text-xs text-ink-muted">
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5"
                  >
                    <PlusIcon className="h-4 w-4" />
                    Create your first request
                  </Link>
                }
              />
            </div>
          ) : past.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border bg-surface p-6">
              <Skeleton className="h-4 w-40" />
              <p className="mt-2 text-sm text-ink-muted">
                Once a request closes (confirmed, expired, or cancelled) it
                will appear here.
              </p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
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
      <Link
        href={`/dashboard/requests/${request._id.toString()}`}
        className={`group flex h-full flex-col justify-between rounded-2xl border bg-surface p-5 transition-all hover:-translate-y-0.5 hover:shadow-md ${
          live
            ? "border-accent/40 hover:border-accent"
            : "border-border hover:border-primary/40"
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <p className="line-clamp-2 text-sm font-semibold text-ink">
              {summary}
            </p>
            <StatusBadge status={request.status} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
            <span>
              {request.radiusKm} km radius
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {live
                ? `Pickup ${formatRelative(new Date(request.pickupBy))}`
                : `Pickup ${formatDate(request.pickupBy)}`}
            </span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm font-semibold text-primary">
          <span>{live ? "Watch live" : "View request"}</span>
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
            →
          </span>
        </div>
      </Link>
    </li>
  );
}
