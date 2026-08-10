import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { LiveMatching } from "@/components/request/LiveMatching";

export default async function RequestDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(getAuthOptions());

  return (
    <main className="min-h-screen bg-surface-muted">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        navItems={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/dashboard/new", label: "New request" },
        ]}
      />

      <section className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="font-display text-3xl font-semibold text-ink">
          Request status
        </h1>
        <div className="mt-8">
          <LiveMatching requestId={params.id} />
        </div>
      </section>
    </main>
  );
}
