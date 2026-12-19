import { getEnv } from "@/lib/env";

/**
 * SMS delivery abstraction (PRD §21 fallback channel).
 *
 * Providers:
 *  - "console" (dev default): prints the message (incl. OTP codes) to the
 *    server log so the full flow is demoable without a paid provider.
 *  - "msg91" / "twilio": real HTTP sends when keys are configured in env.
 *    If keys are missing we fall back to console logging and say so —
 *    sending must never crash the calling request flow (best-effort).
 */

export interface SmsResult {
  delivered: boolean;
  provider: string;
}

function toE164(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  return phone.startsWith("+") ? phone : `+${digits}`;
}

async function sendViaMsg91(to: string, message: string): Promise<boolean> {
  const env = getEnv();
  if (!env.MSG91_AUTH_KEY) return false;
  try {
    const res = await fetch("https://control.msg91.com/api/v5/flow/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authkey: env.MSG91_AUTH_KEY,
      },
      body: JSON.stringify({
        flow_id: process.env.MSG91_FLOW_ID ?? "",
        sender: env.MSG91_SENDER_ID,
        mobiles: to.replace("+91", ""),
        message,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function sendViaTwilio(to: string, message: string): Promise<boolean> {
  const env = getEnv();
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
    return false;
  }
  try {
    const body = new URLSearchParams({
      To: toE164(to),
      From: env.TWILIO_FROM_NUMBER,
      Body: message,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/** Best-effort SMS send. Never throws. */
export async function sendSms(phone: string, message: string): Promise<SmsResult> {
  const env = getEnv();
  const provider = env.SMS_PROVIDER;

  if (provider === "console") {
    console.log(`[SMS:console] to ${toE164(phone)}: ${message}`);
    return { delivered: true, provider };
  }

  const ok =
    provider === "msg91"
      ? await sendViaMsg91(toE164(phone), message)
      : await sendViaTwilio(toE164(phone), message);

  if (!ok) {
    console.warn(
      `[SMS:${provider}] delivery failed/unconfigured for ${toE164(phone)} — falling back to console log: ${message}`
    );
    console.log(`[SMS:console-fallback] to ${toE164(phone)}: ${message}`);
    return { delivered: false, provider };
  }
  return { delivered: true, provider };
}

/** Convenience sender for OTP codes. */
export async function sendOtpSms(phone: string, code: string): Promise<SmsResult> {
  return sendSms(
    phone,
    `Your PharmaLink verification code is ${code}. It expires in 10 minutes. Do not share it with anyone.`
  );
}
