import Link from "next/link";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { RequestWizard } from "@/components/request/RequestWizard";
import { SparkIcon } from "@/components/icons";

export default async function NewRequestPage() {
  const session = await getServerSession(getAuthOptions());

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

      <section className="mx-auto max-w-2xl px-5 pt-8 pb-20 sm:px-6">
        <Link
          href="/dashboard"
          className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-ink-muted backdrop-blur-md transition hover:border-primary/40 hover:text-ink"
        >
          <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          Back to dashboard
        </Link>

        <div className="animate-fade-up mt-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
            <SparkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            New Broadcast
          </span>
          <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Find your medicines
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            One request, every verified pharmacy around you. Confirmed stock is reserved for your pickup — no store-hopping.
          </p>
        </div>

        <div className="mt-8">
          <RequestWizard />
        </div>
      </section>
    </main>
  );
}
