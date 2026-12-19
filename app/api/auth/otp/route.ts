import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requestOtp, OtpError } from "@/lib/otp";
import { phoneSchema } from "@/lib/validation";

const otpRequestSchema = z.object({ phone: phoneSchema });

/**
 * POST /api/auth/otp  { phone }
 * Issues a 6-digit OTP (hashed at rest, 10-min TTL, rate-limited) and
 * delivers it via SMS — or the server console when SMS_PROVIDER=console.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = otpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid phone number." },
      { status: 400 }
    );
  }

  try {
    await requestOtp(parsed.data.phone);
    return NextResponse.json({ data: { sent: true } }, { status: 201 });
  } catch (error) {
    if (error instanceof OtpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[auth/otp] failure", error);
    return NextResponse.json({ error: "Could not send the OTP. Please try again." }, { status: 500 });
  }
}
