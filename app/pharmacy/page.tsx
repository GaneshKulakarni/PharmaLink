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
    <main className="min-h-screen bg-surface-muted/30">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[
          { href: "/pharmacy", label: "Incoming requests" },
          { href: "/pharmacy/inventory", label: "Inventory" },
          { href: "/pharmacy/orders", label: "Active pickups" },
        ]}
      />

      <section className="mx-auto max-w-3xl px-6 py-10">
        <p className="font-mono text-xs tracking-widest text-accent uppercase">
          <span className="inline-flex items-center gap-1.5">
            <StoreIcon className="h-3.5 w-3.5" />
            Pharmacy
          </span>
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
          Answer patient requests
        </h1>
        <p className="mt-2 max-w-xl text-sm text-ink-muted">
          Tick available medicines per request. Once a patient confirms your
          store, the items are reserved for their pickup.
        </p>

        <div className="mt-8">
          <IncomingRequests />
        </div>
      </section>
    </main>
  );
}
