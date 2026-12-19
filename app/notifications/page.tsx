import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { NotificationsList } from "@/components/notifications/NotificationsList";

export default async function NotificationsPage() {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) redirect("/login");

  return (
    <main className="min-h-screen bg-surface-muted/30">
      <AppHeader userName={session.user.name ?? undefined} role={session.user.role} />
      <section className="mx-auto max-w-3xl px-6 py-10">
        <p className="font-mono text-xs tracking-widest text-primary uppercase">Notifications</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-ink">Your updates</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Pharmacy responses, reservation confirmations and expiry reminders — in-app first, then push/SMS.
        </p>
        <div className="mt-6">
          <NotificationsList />
        </div>
      </section>
    </main>
  );
}
