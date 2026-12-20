import nodemailer, { type Transporter } from "nodemailer";
import { getEnv } from "@/lib/env";
import { APP_NAME, OTP_TTL_MINUTES } from "@/lib/constants";

/**
 * Transactional email delivery supporting 3 swappable providers:
 *
 * - EMAIL_PROVIDER=smtp    -> Gmail / custom SMTP via nodemailer (App Password;
 *                             sends to ANY inbox with NO custom domain needed)
 * - EMAIL_PROVIDER=resend  -> Resend REST API (requires RESEND_API_KEY & EMAIL_FROM)
 * - EMAIL_PROVIDER=console -> prints previews to the server terminal (local dev)
 *
 * Prototype `@pharmalink.local` addresses are automatically skipped on live
 * providers so virtual-city stores never cause bounces or waste sending quota.
 */

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** If true, throw on live delivery failure (used for login OTP). */
  strict?: boolean;
}

export interface SendEmailResult {
  sent: boolean;
  provider: "smtp" | "resend" | "console" | "skipped";
  id?: string;
  error?: string;
}

export class EmailDeliveryError extends Error {
  constructor(
    message: string,
    public readonly status: number = 502
  ) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

let cachedSmtpKey = "";
let cachedTransporter: Transporter | null = null;

function getSmtpTransporter(params: {
  host: string;
  port: number;
  user: string;
  pass: string;
}): Transporter {
  const key = `${params.host}:${params.port}:${params.user}:${params.pass.length}`;
  if (cachedTransporter && cachedSmtpKey === key) return cachedTransporter;

  cachedSmtpKey = key;
  cachedTransporter = nodemailer.createTransport({
    host: params.host,
    port: params.port,
    secure: params.port === 465,
    auth: {
      user: params.user,
      pass: params.pass,
    },
  });
  return cachedTransporter;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBaseUrl(): string {
  try {
    return (getEnv().NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
  } catch {
    return "http://localhost:3000";
  }
}

export function isSimulatedEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith("@pharmalink.local");
}

export function getEmailProviderStatus() {
  const env = getEnv();
  const resendKeyConfigured = Boolean(env.RESEND_API_KEY?.trim());
  const fromConfigured = Boolean(env.EMAIL_FROM?.trim());
  const smtpConfigured = Boolean(env.SMTP_USER?.trim() && env.SMTP_PASS?.trim());
  const fromPreview =
    env.EMAIL_PROVIDER === "smtp"
      ? env.EMAIL_FROM?.trim() || (env.SMTP_USER?.trim() ? `${APP_NAME} <${env.SMTP_USER.trim()}>` : null)
      : env.EMAIL_FROM?.trim() || null;

  return {
    provider: env.EMAIL_PROVIDER,
    resendKeyConfigured,
    fromConfigured,
    smtpConfigured,
    fromPreview,
    ready:
      env.EMAIL_PROVIDER === "console" ||
      (env.EMAIL_PROVIDER === "smtp" && smtpConfigured) ||
      (env.EMAIL_PROVIDER === "resend" && resendKeyConfigured && fromConfigured),
  };
}

function buildEmailLayout(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  highlightLabel?: string;
  highlightValue?: string;
  ctaLabel?: string;
  ctaPath?: string;
  footer?: string;
}): string {
  const ctaUrl = params.ctaPath ? `${getBaseUrl()}${params.ctaPath}` : null;

  return `
    <div style="margin:0;padding:24px;background:#eef4f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f241c;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;border:1px solid #d8e5df;overflow:hidden;">
        <div style="padding:20px 28px;background:#072a20;color:#eaf5f1;">
          <span style="font-size:16px;font-weight:700;letter-spacing:-0.01em;">${escapeHtml(APP_NAME)}<span style="color:#44c49f;">.</span></span>
          <span style="float:right;font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#93d7c1;padding-top:4px;">${escapeHtml(params.eyebrow)}</span>
        </div>
        <div style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#0f241c;">${escapeHtml(params.heading)}</h1>
          <div style="font-size:14px;line-height:1.65;color:#4f665e;">
            ${params.bodyHtml}
          </div>
          ${
            params.highlightValue
              ? `
            <div style="margin:22px 0;padding:18px;text-align:center;background:#f4f8f6;border-radius:14px;border:1px dashed #146350;">
              ${
                params.highlightLabel
                  ? `<div style="font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#4f665e;margin-bottom:6px;">${escapeHtml(params.highlightLabel)}</div>`
                  : ""
              }
              <div style="font-family:'IBM Plex Mono',Menlo,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.3em;color:#146350;">${escapeHtml(params.highlightValue)}</div>
            </div>
          `
              : ""
          }
          ${
            ctaUrl && params.ctaLabel
              ? `
            <div style="margin:24px 0 4px;">
              <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#146350;color:#f4faf8;text-decoration:none;font-size:14px;font-weight:700;">${escapeHtml(params.ctaLabel)} &rarr;</a>
            </div>
          `
              : ""
          }
        </div>
        <div style="padding:16px 28px;border-top:1px solid #e1ebe6;background:#f8fbf9;font-size:11px;line-height:1.5;color:#5c736b;">
          ${escapeHtml(
            params.footer ??
              `${APP_NAME} — Verified local pharmacy availability & reservation network.`
          )}
        </div>
      </div>
    </div>
  `;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const env = getEnv();
  const to = input.to.trim().toLowerCase();

  if (!to || !to.includes("@")) {
    return { sent: false, provider: "skipped", error: "Missing recipient email." };
  }

  if (env.EMAIL_PROVIDER === "smtp") {
    if (isSimulatedEmail(to)) {
      return { sent: false, provider: "skipped" };
    }
    const user = env.SMTP_USER?.trim();
    // Google displays App Passwords grouped with spaces — strip whitespace cleanly.
    const pass = env.SMTP_PASS?.replace(/\s+/g, "");
    if (!user || !pass) {
      const msg =
        "EMAIL_PROVIDER is set to 'smtp', but SMTP_USER or SMTP_PASS is missing in .env.local.";
      console.error("[email/smtp]", msg);
      if (input.strict) throw new Error(msg);
      return { sent: false, provider: "smtp", error: msg };
    }

    try {
      const transporter = getSmtpTransporter({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        user,
        pass,
      });
      const from = env.EMAIL_FROM?.trim() || `${APP_NAME} <${user}>`;
      const info = await transporter.sendMail({
        from,
        to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      return {
        sent: true,
        provider: "smtp",
        id: info.messageId,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "SMTP send failed.";
      console.error("[email/smtp] failed", msg);
      if (input.strict) {
        throw new Error("Could not deliver email via Gmail SMTP. Check SMTP_USER and App Password.");
      }
      return { sent: false, provider: "smtp", error: msg };
    }
  }

  if (env.EMAIL_PROVIDER === "resend") {
    if (isSimulatedEmail(to)) {
      return { sent: false, provider: "skipped" };
    }
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
      const msg =
        "EMAIL_PROVIDER is set to 'resend', but RESEND_API_KEY or EMAIL_FROM is missing.";
      console.error("[email/resend]", msg);
      if (input.strict) throw new Error(msg);
      return { sent: false, provider: "resend", error: msg };
    }

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [to],
          subject: input.subject,
          text: input.text,
          html: input.html,
        }),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const detail =
          (body as { message?: string } | null)?.message ||
          `Resend HTTP ${res.status}`;
        console.error("[email/resend] failed", res.status, detail);
        if (input.strict) {
          if (
            res.status === 403 &&
            /only send testing emails/i.test(detail)
          ) {
            throw new EmailDeliveryError(
              process.env.NODE_ENV !== "production"
                ? "Resend test mode (onboarding@resend.dev) can only deliver to your Resend account email. Verify a domain in Resend or switch EMAIL_PROVIDER=smtp in .env.local to email any address."
                : "Email delivery is currently restricted for this address. Please contact support.",
              403
            );
          }
          throw new EmailDeliveryError(
            "Could not deliver email. Please try again.",
            502
          );
        }
        return { sent: false, provider: "resend", error: detail };
      }

      return {
        sent: true,
        provider: "resend",
        id: (body as { id?: string } | null)?.id,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Email send failed.";
      if (input.strict) throw err;
      console.error("[email/resend] exception", msg);
      return { sent: false, provider: "resend", error: msg };
    }
  }

  console.log(`\n[DEV EMAIL] To: ${to} | Subject: ${input.subject}\n${input.text}\n`);
  return { sent: true, provider: "console" };
}

/** 1. Login / Sign-up 6-digit OTP verification email. */
export async function sendOtpEmail(
  email: string,
  code: string
): Promise<"smtp" | "resend" | "console"> {
  const result = await sendEmail({
    to: email,
    subject: `${code} is your ${APP_NAME} verification code`,
    text: `Your ${APP_NAME} verification code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes and can only be used once. If you did not request this, you can safely ignore this email.`,
    html: buildEmailLayout({
      eyebrow: "Email Verification",
      heading: "Verify your email address",
      bodyHtml: `<p style="margin:0;">Enter this 6-digit one-time code to sign in to ${escapeHtml(APP_NAME)}. It expires in <strong>${OTP_TTL_MINUTES} minutes</strong> and can only be used once.</p>`,
      highlightLabel: "Verification code",
      highlightValue: code,
      footer:
        "If you didn't request this code, you can safely ignore this email.",
    }),
    strict: true,
  });
  return result.provider === "smtp" || result.provider === "resend"
    ? result.provider
    : "console";
}

/** 2. Patient reservation confirmation + private pickup pass email. */
export async function sendReservationConfirmedEmail(params: {
  to: string;
  storeName: string;
  address?: string;
  pickupCode: string;
  pickupBy?: Date;
  requestId: string;
  itemsCount?: number;
}): Promise<SendEmailResult> {
  const deadline = params.pickupBy
    ? params.pickupBy.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : null;

  return sendEmail({
    to: params.to,
    subject: `Pickup confirmed at ${params.storeName} — Code ${params.pickupCode}`,
    text: `Your reservation at ${params.storeName}${params.address ? ` (${params.address})` : ""} is confirmed. Pickup code: ${params.pickupCode}.${deadline ? ` Pickup by: ${deadline}.` : ""} Show this code at the counter and pay printed retail MRP.`,
    html: buildEmailLayout({
      eyebrow: "Reservation Confirmed",
      heading: `Ready to pack at ${params.storeName}`,
      bodyHtml: `
        <p style="margin:0 0 10px;">Your ${params.itemsCount ? `<strong>${params.itemsCount}</strong> medicine${params.itemsCount === 1 ? "" : "s"} are` : "reservation is"} locked and being prepared for counter pickup.</p>
        ${params.address ? `<p style="margin:0 0 8px;"><strong>Store address:</strong> ${escapeHtml(params.address)}</p>` : ""}
        ${deadline ? `<p style="margin:0;"><strong>Pickup deadline:</strong> ${escapeHtml(deadline)}</p>` : ""}
      `,
      highlightLabel: "Private counter pickup code",
      highlightValue: params.pickupCode,
      ctaLabel: "View reservation details",
      ctaPath: `/dashboard/requests/${params.requestId}`,
      footer: "Show this code at the pharmacy counter. Pay standard printed MRP directly at pickup.",
    }),
  });
}

/** 3. Pharmacy owner alert when a patient confirms a reservation. */
export async function sendPharmacyOrderAlertEmail(params: {
  to: string;
  storeName: string;
  pickupCode: string;
  itemsCount?: number;
}): Promise<SendEmailResult> {
  return sendEmail({
    to: params.to,
    subject: `Confirmed order to pack — Code ${params.pickupCode} (${params.storeName})`,
    text: `A patient confirmed your store ${params.storeName}. Please pack the ${params.itemsCount ?? "reserved"} medicine(s) and verify pickup code ${params.pickupCode} when the patient arrives.`,
    html: buildEmailLayout({
      eyebrow: "Pack for Pickup",
      heading: "New confirmed reservation",
      bodyHtml: `<p style="margin:0;">A patient confirmed <strong>${escapeHtml(params.storeName)}</strong>${params.itemsCount ? ` for <strong>${params.itemsCount}</strong> item${params.itemsCount === 1 ? "" : "s"}` : ""}. Please set the medicines aside and verify the code below at the counter.</p>`,
      highlightLabel: "Expected pickup code",
      highlightValue: params.pickupCode,
      ctaLabel: "Open active pickups",
      ctaPath: "/pharmacy/orders",
    }),
  });
}

/** 4. Availability watch alert when watched medicines come back in stock. */
export async function sendAvailabilityWatchEmail(params: {
  to: string;
  itemSummary: string;
  radiusKm: number;
  matchedStoreCount: number;
  repeatPath: string;
}): Promise<SendEmailResult> {
  return sendEmail({
    to: params.to,
    subject: `Back in stock nearby — ${params.matchedStoreCount} store${params.matchedStoreCount === 1 ? "" : "s"} matched`,
    text: `Good news! ${params.matchedStoreCount} verified pharmacy(ies) within ${params.radiusKm} km now list ${params.itemSummary} in stock. Open ${getBaseUrl()}${params.repeatPath} to broadcast your request.`,
    html: buildEmailLayout({
      eyebrow: "Availability Watch",
      heading: "Your watched medicines are back in stock",
      bodyHtml: `
        <p style="margin:0 0 10px;"><strong>${params.matchedStoreCount}</strong> verified pharmac${params.matchedStoreCount === 1 ? "y" : "ies"} inside <strong>${params.radiusKm} km</strong> now list your watched items in stock:</p>
        <p style="margin:0;padding:12px 14px;border-radius:10px;background:#f4f8f6;border:1px solid #d8e5df;color:#0f241c;font-weight:600;">${escapeHtml(params.itemSummary)}</p>
      `,
      ctaLabel: "Repeat request now",
      ctaPath: params.repeatPath,
    }),
  });
}

/** 5. Pharmacy verification decision email (approved / needs info / rejected / suspended / reverified). */
export async function sendPharmacyVerificationEmail(params: {
  to: string;
  storeName: string;
  action: "approved" | "reverified" | "requested_more_info" | "rejected" | "suspended";
  notes?: string;
}): Promise<SendEmailResult> {
  const copy: Record<
    typeof params.action,
    { subject: string; eyebrow: string; heading: string; body: string; cta: string; path: string }
  > = {
    approved: {
      subject: `${params.storeName} is now verified on ${APP_NAME}`,
      eyebrow: "Verification Approved",
      heading: "Your pharmacy is live!",
      body: `Great news — ${params.storeName} has been approved and is now eligible to receive nearby patient medicine broadcasts.`,
      cta: "Open pharmacy dashboard",
      path: "/pharmacy",
    },
    reverified: {
      subject: `${params.storeName} has been re-verified on ${APP_NAME}`,
      eyebrow: "Re-verified",
      heading: "Your pharmacy is live again",
      body: `${params.storeName} has been re-verified by an administrator and can receive patient requests again.`,
      cta: "Open pharmacy dashboard",
      path: "/pharmacy",
    },
    requested_more_info: {
      subject: `Action required: more info needed for ${params.storeName}`,
      eyebrow: "Additional Info Needed",
      heading: "Please update your verification documents",
      body: `An administrator reviewed ${params.storeName} and requested additional details before approval.`,
      cta: "Resubmit documents",
      path: "/pharmacy/verification",
    },
    rejected: {
      subject: `Verification update for ${params.storeName}`,
      eyebrow: "Verification Update",
      heading: "Application could not be approved",
      body: `Your verification submission for ${params.storeName} was not approved at this time.`,
      cta: "View verification status",
      path: "/pharmacy/verification",
    },
    suspended: {
      subject: `${params.storeName} has been temporarily suspended`,
      eyebrow: "Account Notice",
      heading: "Pharmacy access suspended",
      body: `${params.storeName} has been paused from receiving new patient requests by an administrator.`,
      cta: "View status details",
      path: "/pharmacy/verification",
    },
  };

  const c = copy[params.action];
  return sendEmail({
    to: params.to,
    subject: c.subject,
    text: `${c.heading} — ${c.body}${params.notes ? ` Note: ${params.notes}` : ""}`,
    html: buildEmailLayout({
      eyebrow: c.eyebrow,
      heading: c.heading,
      bodyHtml: `
        <p style="margin:0 0 12px;">${escapeHtml(c.body)}</p>
        ${
          params.notes
            ? `<div style="padding:12px 14px;border-left:3px solid #e06d38;background:#fff8f4;border-radius:8px;color:#0f241c;font-size:13px;"><strong>Admin note:</strong> ${escapeHtml(params.notes)}</div>`
            : ""
        }
      `,
      ctaLabel: c.cta,
      ctaPath: c.path,
    }),
  });
}
