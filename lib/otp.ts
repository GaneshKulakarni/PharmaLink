import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectDb } from "@/lib/db";
import { OtpVerification } from "@/models/OtpVerification";
import { User } from "@/models/User";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendOtpEmail } from "@/lib/email";
import { getEnv } from "@/lib/env";
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  OTP_SEND_RATE_LIMIT,
  OTP_TTL_MINUTES,
} from "@/lib/constants";

/**
 * Email OTP lifecycle: validate email -> generate -> bcrypt-hash -> store ->
 * send -> verify (single-use, expiring, attempt-capped, rate-limited per email).
 *
 * Optional admin passcode support: if `ADMIN_STATIC_OTP` is explicitly set in
 * `.env.local`, existing DB users with `role === "admin"` authenticate using
 * that fixed 6-digit passcode instead of receiving an email OTP. Non-admin
 * accounts (patients & pharmacy owners) always use normal email OTP.
 */

export type OtpDeliveryMode = "smtp" | "resend" | "console" | "admin_pin";

export class OtpError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "OtpError";
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function safeEqualPin(submitted: string, expected: string): boolean {
  const a = Buffer.from(submitted, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function isExistingAdmin(email: string): Promise<boolean> {
  await connectDb();
  const user = await User.findOne({ email }).select("role").lean();
  return user?.role === "admin";
}

/** Issue a fresh OTP for an email address and deliver it (or signal admin PIN mode). */
export async function requestOtp(email: string): Promise<OtpDeliveryMode> {
  const normalized = normalizeEmail(email);
  const env = getEnv();

  // Existing admin accounts can use the env-configured static passcode instead
  // of sending an email OTP. Patients and pharmacy owners always receive email OTP.
  if (env.ADMIN_STATIC_OTP && (await isExistingAdmin(normalized))) {
    return "admin_pin";
  }

  // In-memory burst guard + durable hourly cap in the DB.
  const burst = checkRateLimit(
    `otp:email:${normalized}`,
    OTP_SEND_RATE_LIMIT,
    60 * 60 * 1000
  );
  if (!burst.allowed) {
    throw new OtpError(
      "Too many verification codes requested for this email. Please wait a while before trying again.",
      429
    );
  }

  await connectDb();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await OtpVerification.countDocuments({
    email: normalized,
    createdAt: { $gte: hourAgo },
  });
  if (recentCount >= OTP_SEND_RATE_LIMIT) {
    throw new OtpError(
      "Too many verification codes requested for this email. Please wait a while before trying again.",
      429
    );
  }

  // Invalidate any still-live codes for this email.
  await OtpVerification.updateMany(
    { email: normalized, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  const code = Array.from({ length: OTP_LENGTH }, () =>
    String(crypto.randomInt(0, 10))
  ).join("");
  const codeHash = await bcrypt.hash(code, 10);

  await OtpVerification.create({
    email: normalized,
    codeHash,
    expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
    attempts: 0,
    consumedAt: null,
  });

  return sendOtpEmail(normalized, code);
}

/** Verify a submitted code for an email address. Consumes email OTPs atomically on success. */
export async function verifyOtp(email: string, code: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  const env = getEnv();

  // Optional static passcode for existing admin accounts ONLY (rate-limited).
  if (env.ADMIN_STATIC_OTP && (await isExistingAdmin(normalized))) {
    const attemptLimit = checkRateLimit(
      `admin-pin-verify:${normalized}`,
      OTP_MAX_ATTEMPTS,
      15 * 60 * 1000
    );
    if (!attemptLimit.allowed) return false;
    return safeEqualPin(code.trim(), env.ADMIN_STATIC_OTP);
  }

  await connectDb();

  const record = await OtpVerification.findOne({
    email: normalized,
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!record) return false;

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await OtpVerification.updateOne(
      { _id: record._id },
      { $set: { consumedAt: new Date() } }
    );
    return false;
  }

  const ok = await bcrypt.compare(code, record.codeHash);
  if (!ok) {
    await OtpVerification.updateOne(
      { _id: record._id },
      { $inc: { attempts: 1 } }
    );
    return false;
  }

  // Atomic single-use consume: exactly one concurrent verify can win.
  const consumed = await OtpVerification.updateOne(
    { _id: record._id, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );
  return consumed.modifiedCount === 1;
}
