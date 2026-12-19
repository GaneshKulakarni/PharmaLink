import { Schema, model, models, type Model } from "mongoose";

/**
 * One-time passcode record (PRD §23 phone-first OTP auth).
 * Only a bcrypt hash of the code is stored — never the plaintext.
 * Single-use: `consumedAt` is set atomically on successful verify.
 */
export interface IOtpVerification {
  phone: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  consumedAt?: Date | null;
  createdAt: Date;
}

const otpSchema = new Schema<IOtpVerification>(
  {
    phone: { type: String, required: true, index: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    attempts: { type: Number, default: 0 },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

otpSchema.index({ phone: 1, createdAt: -1 });

export const OtpVerification: Model<IOtpVerification> =
  (models.OtpVerification as Model<IOtpVerification>) ||
  model<IOtpVerification>("OtpVerification", otpSchema);
