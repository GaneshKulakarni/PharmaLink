import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthOptions } from "@/lib/auth";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { AppHeader } from "@/components/shared/AppHeader";
import { IncomingRequests } from "@/components/pharmacy/IncomingRequests";
import { StoreIcon } from "@/components/icons";

export default async function PharmacyDashboardPage() {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) {
    redirect("/login");
  }

  const pharmacy = await getPharmacyForUser(session.user.id);
  if (!pharmacy) {
    redirect("/pharmacy/registration");
  }

  if (pharmacy.verification.status !== "verified" && !pharmacy.isVerified) {
    redirect("/pharmacy/verification");
  }

  return (
    <main className="app-backdrop min-h-screen">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[
          { href: "/pharmacy", label: "Incoming requests" },
          { href: "/pharmacy/inventory", label: "Inventory" },
          { href: "/pharmacy/orders", label: "Active pickups" },
          { href: "/pharmacy/settings", label: "Settings" },
        ]}
      />

      <section className="mx-auto max-w-4xl px-5 pt-10 pb-20 sm:px-6">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-accent uppercase">
            <StoreIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Pharmacy Queue
          </span>
          <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Answer patient requests
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            Tick available medicines per request. Once a patient confirms your store, the items are reserved for their pickup.
          </p>
        </div>

        <div className="mt-8">
          <IncomingRequests />
        </div>
      </section>
    </main>
  );
}
