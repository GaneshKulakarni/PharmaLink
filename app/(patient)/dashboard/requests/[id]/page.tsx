import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { LiveMatching } from "@/components/request/LiveMatching";
import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";

export default async function RequestDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) redirect("/login");

  await connectDb();
  const request = await Request.findById(params.id).lean();
  if (!request) notFound();
  // Ownership: only the owning patient (or an admin) may view this request.
  if (
    request.patientId.toString() !== session.user.id &&
    session.user.role !== "admin"
  ) {
    notFound();
  }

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

      <section className="mx-auto max-w-4xl px-5 pt-8 pb-20 sm:px-6">
        <Link
          href="/dashboard"
          className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-ink-muted backdrop-blur-md transition hover:border-primary/40 hover:text-ink"
        >
          <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          All requests
        </Link>

        <div className="mt-5">
          <LiveMatching
            requestId={params.id}
            pickupBy={new Date(request.pickupBy).toISOString()}
          />
        </div>
      </section>
    </main>
  );
}
