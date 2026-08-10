import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { RequestWizard } from "@/components/request/RequestWizard";

export default async function NewRequestPage() {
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

      <section className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="font-display text-3xl font-semibold text-ink">
          New medicine request
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          One request, every pharmacy around you. Confirmed stock is reserved
          for your pickup — no store-hopping.
        </p>

        <div className="mt-8">
          <RequestWizard />
        </div>
      </section>
    </main>
  );
}
