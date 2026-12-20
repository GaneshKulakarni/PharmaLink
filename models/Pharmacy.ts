import { Schema, model, models, type Model, Types } from "mongoose";

/**
 * Pharmacy verification states (PRD §7). Ordered by trust level:
 *   registered → documents_submitted → verified
 * with needs_more_information / rejected / expired / suspended as admin states.
 */
export const PHARMACY_VERIFICATION_STATUSES = [
  "registered",
  "documents_submitted",
  "needs_more_information",
  "verified",
  "expired",
  "suspended",
  "rejected",
] as const;

export type PharmacyVerificationStatus =
  (typeof PHARMACY_VERIFICATION_STATUSES)[number];

export type AccountIdentityStatus =
  | "pending"
  | "verified"
  | "mismatch"
  | "needs_review";

export interface IInventoryItem {
  medicineId: Types.ObjectId; // ref medicines
  inStock: boolean;
  quantity?: number;
  lastUpdated: Date;
}

export interface IOperatingHours {
  open: string; // "09:00" (24h)
  close: string; // "21:00" (24h)
}

export interface IPharmacyVerification {
  status: PharmacyVerificationStatus;
  drugLicenseNumber?: string;
  drugLicenseDocumentUrl?: string;
  drugLicenseExpiry?: Date;
  pharmacistName?: string;
  pharmacistRegistrationNumber?: string;
  pharmacistDocumentUrl?: string;
  storePhotoUrls: string[];
  accountIdentityStatus?: AccountIdentityStatus;
  adminNotes?: string;
  reviewedBy?: Types.ObjectId; // ref users (admin)
  reviewedAt?: Date;
}

export interface IPharmacy {
  userId: Types.ObjectId; // ref users
  storeName: string;
  address: string;
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  operatingHours: IOperatingHours;
  inventory: IInventoryItem[];
  reliabilityScore: number; // 0–100, recalculated per fulfilled/mismatched order
  confirmationAccuracy: number; // 0–100, % of confirmed reservations fulfilled
  averageResponseSeconds: number; // rolling average response time
  totalOrders: number;
  isVerified: boolean; // convenience flag == verification.status === "verified"
  /** True for virtual-city prototype stores that auto-respond for testing. */
  isSimulated?: boolean;
  verification: IPharmacyVerification;
  createdAt: Date;
  updatedAt: Date;
}

const pharmacySchema = new Schema<IPharmacy>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    storeName: { type: String, required: true, trim: true, maxlength: 160 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        required: true,
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords: number[]) =>
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: "coordinates must be [lng, lat] within valid ranges",
        },
      },
    },
    operatingHours: {
      open: {
        type: String,
        default: "09:00",
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
      close: {
        type: String,
        default: "21:00",
        match: /^([01]\d|2[0-3]):[0-5]\d$/,
      },
    },
    inventory: [
      {
        medicineId: {
          type: Schema.Types.ObjectId,
          ref: "Medicine",
          required: true,
        },
        inStock: { type: Boolean, default: false },
        quantity: { type: Number, default: 0, min: 0 },
        lastUpdated: { type: Date, default: Date.now },
      },
    ],
    reliabilityScore: { type: Number, default: 100, min: 0, max: 100 },
    confirmationAccuracy: { type: Number, default: 100, min: 0, max: 100 },
    averageResponseSeconds: { type: Number, default: 0, min: 0 },
    totalOrders: { type: Number, default: 0, min: 0 },
    isVerified: { type: Boolean, default: false, index: true },
    isSimulated: { type: Boolean, default: false, index: true },
    verification: {
      status: {
        type: String,
        enum: PHARMACY_VERIFICATION_STATUSES,
        default: "registered",
        index: true,
      },
      drugLicenseNumber: { type: String, trim: true, index: true },
      drugLicenseDocumentUrl: { type: String },
      drugLicenseExpiry: { type: Date },
      pharmacistName: { type: String, trim: true },
      pharmacistRegistrationNumber: { type: String, trim: true },
      pharmacistDocumentUrl: { type: String },
      storePhotoUrls: { type: [String], default: [] },
      accountIdentityStatus: {
        type: String,
        enum: ["pending", "verified", "mismatch", "needs_review"],
        default: "pending",
      },
      adminNotes: { type: String, maxlength: 2000 },
      reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
      reviewedAt: { type: Date },
    },
  },
  { timestamps: true }
);

// Radius queries via $geoNear — required index (PRD §8).
pharmacySchema.index({ location: "2dsphere" });
pharmacySchema.index({ storeName: "text" });

export const Pharmacy: Model<IPharmacy> =
  (models.Pharmacy as Model<IPharmacy>) ||
  model<IPharmacy>("Pharmacy", pharmacySchema);
