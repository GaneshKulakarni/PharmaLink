import { getEnv } from "@/lib/env";
import { APP_NAME, OTP_TTL_MINUTES } from "@/lib/constants";

/**
 * Email OTP delivery.
 * - EMAIL_PROVIDER=resend  -> sends via Resend REST API (requires RESEND_API_KEY & EMAIL_FROM)
 * - EMAIL_PROVIDER=console -> prints the code to the server terminal (local dev)
 */
export async function sendOtpEmail(
  email: string,
  code: string
): Promise<"resend" | "console"> {
  const env = getEnv();

  if (env.EMAIL_PROVIDER === "resend") {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
      throw new Error(
        "EMAIL_PROVIDER is set to 'resend', but RESEND_API_KEY or EMAIL_FROM is missing."
      );
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        subject: `${code} is your ${APP_NAME} verification code`,
        text: `Your ${APP_NAME} verification code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes. If you did not request this, you can safely ignore this email.`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; background: #f4f8f6; border-radius: 16px; border: 1px solid #d8e5df;">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #146350;">${APP_NAME}</p>
            <h1 style="margin: 0 0 12px; font-size: 22px; color: #0f241c;">Verify your email address</h1>
            <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #4f665e;">Enter this 6-digit one-time code to sign in to ${APP_NAME}. It expires in ${OTP_TTL_MINUTES} minutes and can only be used once.</p>
            <div style="padding: 16px; text-align: center; background: #ffffff; border-radius: 12px; border: 1px solid #146350; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.35em; color: #146350;">${code}</div>
            <p style="margin: 20px 0 0; font-size: 12px; color: #4f665e;">If you didn't request this code, you can safely ignore this email.</p>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[email/resend] failed", res.status, detail);
      throw new Error("Could not deliver verification email. Please try again.");
    }

    return "resend";
  }

  console.log(
    `\n[DEV EMAIL OTP] To: ${email} | Code: ${code} | Expires in ${OTP_TTL_MINUTES}m\n`
  );
  return "console";
}
