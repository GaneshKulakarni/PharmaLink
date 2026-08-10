import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { IncomingRequests } from "@/components/pharmacy/IncomingRequests";

export default async function PharmacyDashboardPage() {
  const session = await getServerSession(getAuthOptions());

  return (
    <main className="min-h-screen bg-surface-muted">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        navItems={[{ href: "/pharmacy", label: "Incoming requests" }]}
      />

      <section className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="font-display text-3xl font-semibold text-ink">
          Pharmacy dashboard
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Answer patient requests item-by-item. Availability you confirm is
          timestamped and becomes a reservation when the patient selects you.
        </p>

        <div className="mt-8">
          <IncomingRequests />
        </div>
      </section>
    </main>
  );
}
