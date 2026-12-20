"use client";

import { useEffect, useState } from "react";

interface EmailStatus {
  provider: "smtp" | "resend" | "console";
  resendKeyConfigured: boolean;
  smtpConfigured: boolean;
  fromConfigured: boolean;
  fromPreview: string | null;
  ready: boolean;
}

export function EmailStatusBar() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [to, setTo] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/email-test", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!cancelled && res.ok && body?.data) setStatus(body.data);
      } catch {
        // leave hidden
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status) return null;

  const isLive = status.provider === "smtp" || status.provider === "resend";
  const providerLabel =
    status.provider === "smtp"
      ? "Gmail SMTP"
      : status.provider === "resend"
        ? "Resend"
        : "Console (dev)";

  const sendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/email-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: to.trim() }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setMessage({ kind: "err", text: body?.error ?? "Test email failed." });
        return;
      }
      setMessage({
        kind: "ok",
        text:
          body?.data?.provider === "smtp"
            ? `Sent via Gmail SMTP! Check ${to.trim()} (id: ${body.data.id ?? "ok"}).`
            : body?.data?.provider === "resend"
              ? `Sent via Resend! Check ${to.trim()} (id: ${body.data.id ?? "ok"}).`
              : `Logged in server terminal (EMAIL_PROVIDER=console). Set EMAIL_PROVIDER=smtp or resend to send real emails.`,
      });
    } catch {
      setMessage({ kind: "err", text: "Network error sending test email." });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-5 rounded-2xl border border-border bg-surface px-5 py-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-bold uppercase tracking-wider ${
              isLive && status.ready
                ? "border-success/30 bg-success/10 text-success"
                : isLive
                  ? "border-danger/30 bg-danger/10 text-danger"
                  : "border-warning/30 bg-warning/10 text-warning"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLive && status.ready
                  ? "bg-success"
                  : isLive
                    ? "bg-danger"
                    : "bg-warning"
              }`}
            />
            Email: {providerLabel}
          </span>
          <span className="text-ink-muted">
            {isLive && status.ready
              ? `Sending from ${status.fromPreview}`
              : status.provider === "smtp"
                ? "Missing SMTP_USER or SMTP_PASS in .env.local"
                : status.provider === "resend"
                  ? "Missing RESEND_API_KEY or EMAIL_FROM in .env.local"
                  : "Emails print in server terminal · Set EMAIL_PROVIDER=smtp or resend for real inbox delivery"}
          </span>
        </div>

        <form onSubmit={sendTest} className="flex flex-wrap items-center gap-2">
          <input
            type="email"
            required
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="test@example.com"
            aria-label="Test email recipient"
            className="h-9 w-52 rounded-xl border border-border bg-surface-muted/40 px-3 text-xs text-ink placeholder:text-ink-muted focus:border-primary focus:bg-surface focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending}
            className="h-9 rounded-xl border border-primary/35 bg-primary/10 px-3.5 text-xs font-bold text-primary transition hover:bg-primary/20 disabled:opacity-55"
          >
            {sending ? "Sending…" : "Send test email"}
          </button>
        </form>
      </div>

      {message ? (
        <p
          role="status"
          className={`mt-2.5 text-xs font-semibold ${
            message.kind === "ok" ? "text-success" : "text-danger"
          }`}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
