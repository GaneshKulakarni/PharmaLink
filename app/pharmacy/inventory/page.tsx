import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthOptions } from "@/lib/auth";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { AppHeader } from "@/components/shared/AppHeader";
import { InventoryManager } from "@/components/pharmacy/InventoryManager";

export default async function PharmacyInventoryPage() {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) redirect("/login");

  const pharmacy = await getPharmacyForUser(session.user.id);
  if (!pharmacy) redirect("/pharmacy/registration");

  return (
    <main className="min-h-screen bg-surface-muted/30">
      <AppHeader
        userName={session.user.name ?? undefined}
        role={session.user.role}
        navItems={[
          { href: "/pharmacy", label: "Incoming requests" },
          { href: "/pharmacy/inventory", label: "Inventory" },
          { href: "/pharmacy/orders", label: "Active pickups" },
        ]}
      />
      <section className="mx-auto max-w-3xl px-6 py-10">
        <p className="font-mono text-xs tracking-widest text-accent uppercase">Pharmacy · Inventory</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-ink sm:text-4xl">
          Your saved inventory
        </h1>
        <div className="mt-8">
          <InventoryManager />
        </div>
      </section>
    </main>
  );
}
