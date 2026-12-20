import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { emailSchema } from "@/lib/validation";
import { getEmailProviderStatus, sendEmail } from "@/lib/email";
import { APP_NAME } from "@/lib/constants";

const testEmailSchema = z.object({ to: emailSchema });

/**
 * GET /api/admin/email-test
 * Returns non-secret email delivery readiness (never exposes API keys).
 */
export async function GET() {
  const { error } = await requireRole(["admin"]);
  if (error) return error;
  return NextResponse.json({ data: getEmailProviderStatus() });
}

/**
 * POST /api/admin/email-test  { to }
 * Sends a real test email (or logs in console mode) so the admin can verify
 * Resend configuration in one click after updating .env.local.
 */
export async function POST(req: NextRequest) {
  const { error } = await requireRole(["admin"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = testEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." },
      { status: 400 }
    );
  }

  try {
    const result = await sendEmail({
      to: parsed.data.to,
      subject: `${APP_NAME} test email`,
      text: `This is a test email from ${APP_NAME}. Your email provider is configured and delivering properly!`,
      html: `<div style="font-family:system-ui,sans-serif;padding:24px;background:#f4f8f6;border-radius:14px;border:1px solid #d8e5df;color:#0f241c;max-width:480px;"><p style="margin:0 0 8px;font-weight:700;color:#146350;">${APP_NAME}</p><h2 style="margin:0 0 10px;font-size:20px;">Email delivery is working!</h2><p style="margin:0;font-size:14px;color:#4f665e;">Your transactional email setup (OTP codes, pickup passes, availability watch alerts, and pharmacy verification updates) is connected and ready.</p></div>`,
    });

    if (!result.sent) {
      return NextResponse.json(
        {
          error:
            result.provider === "skipped"
              ? "Cannot send test email to a @pharmalink.local sandbox address. Use a real inbox."
              : result.error ?? "Email test failed.",
          data: result,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ data: result });
  } catch (err) {
    return serverError(err, "admin/email-test");
  }
}
