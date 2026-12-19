import { Schema, model, models, type Model } from "mongoose";
import { USER_ROLES } from "@/lib/constants";

export type UserRole = (typeof USER_ROLES)[number];

export interface IUser {
  role: UserRole;
  name: string;
  phone: string; // unique, OTP-verified
  phoneVerifiedAt?: Date;
  email?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    role: { type: String, enum: USER_ROLES, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: {
      type: String,
      required: true,
      unique: true,
      index: true,
      match: /^[6-9]\d{9}$/,
    },
    phoneVerifiedAt: { type: Date },
    email: { type: String, trim: true, lowercase: true },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  (models.User as Model<IUser>) || model<IUser>("User", userSchema);
