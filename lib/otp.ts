import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectDb } from "@/lib/db";
import { OtpVerification } from "@/models/OtpVerification";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendOtpSms } from "@/lib/sms";
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  OTP_SEND_RATE_LIMIT,
  OTP_TTL_MINUTES,
} from "@/lib/constants";

/**
 * Phone OTP lifecycle (PRD §23): generate → bcrypt-hash → store → send →
 * verify (single-use, expiring, attempt-capped, rate-limited per phone).
 * The plaintext code only ever leaves the server via SMS (or the dev
 * console when SMS_PROVIDER=console).
 */

export class OtpError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "OtpError";
  }
}

/** Issue a fresh OTP for a phone number and deliver it. */
export async function requestOtp(phone: string): Promise<void> {
  const normalized = phone.replace(/\D/g, "");

  // In-memory burst guard + durable hourly cap in the DB (PRD §16).
  const burst = checkRateLimit(`otp:${normalized}`, OTP_SEND_RATE_LIMIT, 60 * 60 * 1000);
  if (!burst.allowed) {
    throw new OtpError(
      "Too many OTP requests for this number. Please wait a while before trying again.",
      429
    );
  }

  await connectDb();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await OtpVerification.countDocuments({
    phone: normalized,
    createdAt: { $gte: hourAgo },
  });
  if (recentCount >= OTP_SEND_RATE_LIMIT) {
    throw new OtpError(
      "Too many OTP requests for this number. Please wait a while before trying again.",
      429
    );
  }

  // Invalidate any still-live codes for this phone.
  await OtpVerification.updateMany(
    { phone: normalized, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  const code = Array.from({ length: OTP_LENGTH }, () =>
    String(crypto.randomInt(0, 10))
  ).join("");
  const codeHash = await bcrypt.hash(code, 10);

  await OtpVerification.create({
    phone: normalized,
    codeHash,
    expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
    attempts: 0,
    consumedAt: null,
  });

  await sendOtpSms(normalized, code);
}

/** Verify a submitted code. Consumes it atomically on success. */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const normalized = phone.replace(/\D/g, "");
  await connectDb();

  const record = await OtpVerification.findOne({
    phone: normalized,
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
