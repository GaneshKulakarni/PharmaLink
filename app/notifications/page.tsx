import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { NotificationsList } from "@/components/notifications/NotificationsList";
import { BellIcon } from "@/components/icons";

export default async function NotificationsPage() {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) redirect("/login");

  const navItems =
    session.user.role === "pharmacy"
      ? [
          { href: "/pharmacy", label: "Incoming requests" },
          { href: "/pharmacy/inventory", label: "Inventory" },
          { href: "/pharmacy/orders", label: "Active pickups" },
        ]
      : session.user.role === "admin"
        ? [{ href: "/admin", label: "Admin Verification Queue" }]
        : [
            { href: "/dashboard", label: "Dashboard" },
            { href: "/dashboard/new", label: "New request" },
          ];

  return (
    <main className="app-backdrop min-h-screen">
      <AppHeader
        userName={session.user.name ?? undefined}
        role={session.user.role}
        navItems={navItems}
      />
      <section className="mx-auto max-w-3xl px-5 pt-10 pb-20 sm:px-6">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
            <BellIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Notifications
          </span>
          <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Your updates
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            Pharmacy responses, reservation confirmations and expiry reminders — in-app first, then push/SMS.
          </p>
        </div>
        <div className="mt-8">
          <NotificationsList />
        </div>
      </section>
    </main>
  );
}
