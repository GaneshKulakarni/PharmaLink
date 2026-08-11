import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { RequestWizard } from "@/components/request/RequestWizard";
import { SparkIcon } from "@/components/icons";

export default async function NewRequestPage() {
  const session = await getServerSession(getAuthOptions());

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

      <section className="mx-auto max-w-2xl px-6 py-10">
        <div>
          <p className="font-mono text-xs tracking-widest text-primary uppercase">
            <span className="inline-flex items-center gap-1.5">
              <SparkIcon className="h-3.5 w-3.5" />
              New request
            </span>
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
            Find your medicines
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            One request, every verified pharmacy around you. Confirmed stock
            is reserved for your pickup — no store-hopping.
          </p>
        </div>

        <div className="mt-8">
          <RequestWizard />
        </div>
      </section>
    </main>
  );
}
