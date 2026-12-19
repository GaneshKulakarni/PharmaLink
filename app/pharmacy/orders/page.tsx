import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthOptions } from "@/lib/auth";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { AppHeader } from "@/components/shared/AppHeader";
import { PharmacyOrders } from "@/components/pharmacy/PharmacyOrders";
import { BellIcon } from "@/components/icons";

export default async function PharmacyOrdersPage() {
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
            <BellIcon className="h-3.5 w-3.5" />
            Counter
          </span>
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
          Verify pickups
        </h1>
        <p className="mt-2 max-w-xl text-sm text-ink-muted">
          Ask the patient for their pickup code and mark the order fulfilled
          or mismatched. The reliability score updates automatically.
        </p>

        <div className="mt-8">
          <PharmacyOrders />
        </div>
      </section>
    </main>
  );
}
