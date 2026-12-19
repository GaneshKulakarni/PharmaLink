import { Schema, model, models, type Model, Types } from "mongoose";
import { RESPONSE_STATUSES } from "@/lib/constants";

export type ResponseStatus = (typeof RESPONSE_STATUSES)[number];

export interface IResponseItem {
  medicineId: Types.ObjectId;
  available: boolean;
  /** Partial availability: units actually confirmable (absent = full requested qty). */
  availableQuantity?: number;
}

export interface IResponse {
  requestId: Types.ObjectId; // ref requests
  pharmacyId: Types.ObjectId; // ref pharmacies
  itemsAvailable: IResponseItem[];
  fulfillmentPercent: number; // computed at submit time
  status: ResponseStatus;
  version: number; // optimistic locking (PRD §5 #4)
  respondedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const responseSchema = new Schema<IResponse>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "Request",
      required: true,
      index: true,
    },
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    itemsAvailable: [
      {
        medicineId: {
          type: Schema.Types.ObjectId,
          ref: "Medicine",
          required: true,
        },
        available: { type: Boolean, required: true },
        availableQuantity: { type: Number, min: 0 },
      },
    ],
    fulfillmentPercent: { type: Number, default: 0, min: 0, max: 100 },
    status: {
      type: String,
      enum: RESPONSE_STATUSES,
      default: "pending",
      index: true,
    },
    version: { type: Number, default: 0 },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// One response per store per request (PRD §8) — enforced at the DB level so
// concurrent submissions can't create duplicate rows.
responseSchema.index(
  { requestId: 1, pharmacyId: 1 },
  { unique: true, name: "one_response_per_request_per_pharmacy" }
);

export const Response: Model<IResponse> =
  (models.Response as Model<IResponse>) ||
  model<IResponse>("Response", responseSchema);
