import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthOptions } from "@/lib/auth";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { AppHeader } from "@/components/shared/AppHeader";
import { PharmacySettingsForm } from "@/components/pharmacy/PharmacySettingsForm";
import { StoreIcon } from "@/components/icons";

export default async function PharmacySettingsPage() {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) redirect("/login");

  const pharmacy = await getPharmacyForUser(session.user.id);
  if (!pharmacy) redirect("/pharmacy/registration");

  return (
    <main className="app-backdrop min-h-screen">
      <AppHeader
        userName={session.user.name ?? undefined}
        role={session.user.role}
        navItems={[
          { href: "/pharmacy", label: "Incoming requests" },
          { href: "/pharmacy/inventory", label: "Inventory" },
          { href: "/pharmacy/orders", label: "Active pickups" },
          { href: "/pharmacy/settings", label: "Settings" },
        ]}
      />

      <section className="mx-auto max-w-3xl px-5 pt-10 pb-20 sm:px-6">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
            <StoreIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Pharmacy Settings
          </span>
          <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Store info &amp; hours
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            Keep your store name, address, operating hours, and contact phone up to date for patients and verification admins.
          </p>
        </div>

        <div className="mt-8">
          <PharmacySettingsForm />
        </div>
      </section>
    </main>
  );
}
