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
    <main className="min-h-screen bg-surface-muted/30">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/dashboard/new", label: "New request" },
        ]}
      />

      <section className="mx-auto max-w-3xl px-6 py-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted transition-colors hover:text-primary"
        >
          <span aria-hidden="true">←</span> All requests
        </Link>

        <div className="mt-4">
          <LiveMatching
            requestId={params.id}
            pickupBy={new Date(request.pickupBy).toISOString()}
          />
        </div>
      </section>
    </main>
  );
}
