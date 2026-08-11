import { Schema, model, models, type Model, Types } from "mongoose";
import { REQUEST_STATUSES } from "@/lib/constants";

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface IRequestItem {
  medicineId: Types.ObjectId;
  name: string; // display name snapshot at request time
  quantity: number;
}

export interface IRequestEscalation {
  /** When the request's broadcast radius was auto-expanded (PRD §4.3). */
  expandedAt?: Date;
  expandedToKm?: number;
  /** When a "split across N stores" hint was generated for the patient. */
  combinedHintAt?: Date;
  combinedHint?: {
    pharmacyIds: Types.ObjectId[];
  };
}

export interface IRequest {
  patientId: Types.ObjectId; // ref users
  items: IRequestItem[];
  radiusKm: number;
  pickupBy: Date;
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
    status: RequestStatus;
    prescriptionUrls: string[];
    expiresAt: Date; // broadcast deadline — stale requests expire here
    escalation?: IRequestEscalation;
    createdAt: Date;
    updatedAt: Date;
}

const requestSchema = new Schema<IRequest>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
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
    pickupBy: { type: Date, required: true },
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
      enum: REQUEST_STATUSES,
      default: "broadcasting",
      index: true,
    },
    prescriptionUrls: { type: [String], default: [] },
    expiresAt: { type: Date, required: true, index: true },
    escalation: {
      expandedAt: { type: Date },
      expandedToKm: { type: Number },
      combinedHintAt: { type: Date },
      combinedHint: {
        pharmacyIds: [{ type: Schema.Types.ObjectId, ref: "Pharmacy" }],
      },
    },
  },
  { timestamps: true }
);

// Radius queries + status feeds (PRD §8).
requestSchema.index({ location: "2dsphere" });
requestSchema.index({ status: 1, pickupBy: 1 });

export const Request: Model<IRequest> =
  (models.Request as Model<IRequest>) || model<IRequest>("Request", requestSchema);
