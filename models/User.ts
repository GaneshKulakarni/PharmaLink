import { Schema, model, models, type Model } from "mongoose";
import { USER_ROLES } from "@/lib/constants";

export type UserRole = (typeof USER_ROLES)[number];

export interface IUser {
  role: UserRole;
  name: string;
  email?: string; // unique (sparse), OTP-verified for email login
  emailVerifiedAt?: Date;
  phone?: string; // optional/sparse unique (kept for legacy seeded accounts & SMS fallback)
  phoneVerifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    role: { type: String, enum: USER_ROLES, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
      index: true,
    },
    emailVerifiedAt: { type: Date },
    phone: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      match: /^[6-9]\d{9}$/,
    },
    phoneVerifiedAt: { type: Date },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  (models.User as Model<IUser>) || model<IUser>("User", userSchema);
