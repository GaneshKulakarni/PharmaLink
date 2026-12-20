import { Schema, model, models, type Model, Types } from "mongoose";

export const WATCH_STATUSES = ["active", "matched", "cancelled"] as const;
export type WatchStatus = (typeof WATCH_STATUSES)[number];

export interface IWatchItem {
  medicineId: Types.ObjectId;
  name: string;
  quantity: number;
}

export interface IAvailabilityWatch {
  patientId: Types.ObjectId;
  sourceRequestId?: Types.ObjectId | null;
  items: IWatchItem[];
  radiusKm: number;
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  status: WatchStatus;
  matchedStoreCount: number;
  bestFulfillmentPercent: number;
  lastCheckedAt?: Date | null;
  matchedAt?: Date | null;
  notifiedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const availabilityWatchSchema = new Schema<IAvailabilityWatch>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sourceRequestId: {
      type: Schema.Types.ObjectId,
      ref: "Request",
      default: null,
    },
    items: [
      {
        medicineId: {
          type: Schema.Types.ObjectId,
          ref: "Medicine",
          required: true,
        },
        name: { type: String, required: true, trim: true },
        quantity: { type: Number, required: true, min: 1, max: 100 },
      },
    ],
    radiusKm: { type: Number, required: true, min: 1, max: 10 },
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
    status: {
      type: String,
      enum: WATCH_STATUSES,
      default: "active",
      index: true,
    },
    matchedStoreCount: { type: Number, default: 0 },
    bestFulfillmentPercent: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    matchedAt: { type: Date, default: null },
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

availabilityWatchSchema.index({ patientId: 1, status: 1, createdAt: -1 });
availabilityWatchSchema.index({ location: "2dsphere" });

export const AvailabilityWatch: Model<IAvailabilityWatch> =
  (models.AvailabilityWatch as Model<IAvailabilityWatch>) ||
  model<IAvailabilityWatch>("AvailabilityWatch", availabilityWatchSchema);
