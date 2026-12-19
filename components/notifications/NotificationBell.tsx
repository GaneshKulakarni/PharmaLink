"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellIcon } from "@/components/icons";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  url: string | null;
  createdAt: string;
}

interface NotificationsResponse {
  unreadCount: number;
  notifications: NotificationItem[];
}

/** Header bell: unread badge + dropdown, polled every 15s. Hidden when signed out. */
export function NotificationBell() {
  const router = useRouter();
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) {
        setVisible(false);
        return;
      }
      const body = await res.json().catch(() => null);
      if (body?.data) {
        setData(body.data);
        setVisible(true);
      }
    } catch {
      // bell is decorative when offline — keep last known state
    }
  }, []);

  useEffect(() => {
    void refresh();
    const t = window.setInterval(refresh, 15000);
    return () => window.clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const openNotification = async (n: NotificationItem) => {
    setOpen(false);
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n.id }),
      });
    } catch {
      // navigation still proceeds
    }
    if (n.url) router.push(n.url);
    void refresh();
  };

  if (!visible) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={data && data.unreadCount > 0 ? `${data.unreadCount} unread notifications` : "Notifications"}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface/70 text-ink-muted backdrop-blur-md transition hover:border-primary/40 hover:text-ink"
      >
        <BellIcon className="h-5 w-5" />
        {data && data.unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
            {data.unreadCount > 99 ? "99+" : data.unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            <Link href="/notifications" onClick={() => setOpen(false)} className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {!data || data.notifications.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-ink-muted">No notifications yet.</li>
            ) : (
              data.notifications.slice(0, 8).map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => void openNotification(n)}
                    className={`block w-full px-4 py-3 text-left transition hover:bg-surface-muted/60 ${n.read ? "" : "bg-primary/5"}`}
                  >
                    <p className="text-sm font-semibold text-ink">{n.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{n.body}</p>
                    <p className="mt-1 text-[10px] text-ink-muted">
                      {new Date(n.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </p>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
