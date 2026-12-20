import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requestOtp, OtpError } from "@/lib/otp";
import { EmailDeliveryError } from "@/lib/email";
import { emailSchema } from "@/lib/validation";

const otpRequestSchema = z.object({ email: emailSchema });

/**
 * POST /api/auth/otp  { email }
 * Validates the email, issues a 6-digit OTP (hashed at rest, 10-min TTL,
 * rate-limited), and delivers it via email — or the server console when
 * EMAIL_PROVIDER=console.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = otpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." },
      { status: 400 }
    );
  }

  try {
    const delivery = await requestOtp(parsed.data.email);
    return NextResponse.json({ data: { sent: true, delivery } }, { status: 201 });
  } catch (error) {
    if (error instanceof OtpError || error instanceof EmailDeliveryError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[auth/otp] failure", error);
    return NextResponse.json(
      { error: "Could not send the verification code. Please try again." },
      { status: 500 }
    );
  }
}
