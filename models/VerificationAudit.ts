import { Schema, model, models, type Model, Types } from "mongoose";

export const VERIFICATION_AUDIT_ACTIONS = [
  "submitted",
  "requested_more_info",
  "approved",
  "rejected",
  "suspended",
  "reverified",
] as const;

export type VerificationAuditAction =
  (typeof VERIFICATION_AUDIT_ACTIONS)[number];

export interface IVerificationAudit {
  pharmacyId: Types.ObjectId; // ref pharmacies
  adminId: Types.ObjectId; // ref users
  action: VerificationAuditAction;
  notes?: string;
  createdAt: Date;
}

const verificationAuditSchema = new Schema<IVerificationAudit>(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    action: {
      type: String,
      enum: VERIFICATION_AUDIT_ACTIONS,
      required: true,
    },
    notes: { type: String, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

verificationAuditSchema.index({ pharmacyId: 1, createdAt: -1 });

export const VerificationAudit: Model<IVerificationAudit> =
  (models.VerificationAudit as Model<IVerificationAudit>) ||
  model<IVerificationAudit>("VerificationAudit", verificationAuditSchema);
