"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { SparkIcon } from "@/components/icons";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  url: string | null;
  createdAt: string;
}

/** Full notifications page body: list + mark-all-read + enable-push. */
export function NotificationsList() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [pushState, setPushState] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.data) setItems(body.data.notifications);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = window.setInterval(load, 15000);
    return () => window.clearInterval(t);
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => undefined);
    void load();
  };

  const openItem = async (n: NotificationItem) => {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: n.id }),
    }).catch(() => undefined);
    if (n.url) router.push(n.url);
  };

  const enablePush = async () => {
    setPushState("Checking push configuration…");
    try {
      const cfgRes = await fetch("/api/push/subscribe");
      const cfg = await cfgRes.json().catch(() => null);
      if (!cfg?.data?.configured || !cfg.data.publicKey) {
        setPushState("Web Push is not configured on this deployment yet (set VAPID keys in .env.local). In-app and SMS alerts still work.");
        return;
      }
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushState("This browser does not support Web Push.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState("Notification permission was not granted.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: cfg.data.publicKey,
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      setPushState(res.ok ? "Push alerts enabled for this device. ✓" : "Could not enable push alerts.");
    } catch {
      setPushState("Could not enable push alerts on this device.");
    }
  };

  if (items === null) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void markAllRead()}
          className="rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          Mark all read
        </button>
        <button
          type="button"
          onClick={() => void enablePush()}
          className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Enable push alerts
        </button>
        {pushState ? <p className="text-xs text-ink-muted">{pushState}</p> : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          tone="primary"
          icon={<SparkIcon className="h-7 w-7" />}
          title="No notifications yet"
          body="Pharmacy responses, reservation updates and expiry reminders will appear here."
        />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => void openItem(n)}
                className={`block w-full rounded-2xl border p-4 text-left transition hover:shadow-sm ${
                  n.read ? "border-border bg-surface" : "border-primary/30 bg-primary/5"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-ink">{n.title}</p>
                  {!n.read ? (
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-ink-muted">{n.body}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {new Date(n.createdAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
