import { Schema, model, models, type Model, Types } from "mongoose";
import { ORDER_STATUSES } from "@/lib/constants";

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface IOrder {
  requestId: Types.ObjectId; // ref requests
  pharmacyId: Types.ObjectId; // ref pharmacies
  patientId: Types.ObjectId; // ref users
  pickupCode: string; // 4–6 digits, verified manually at pickup (MVP)
  reservationExpiresAt: Date; // pickup deadline + grace period
  status: OrderStatus;
  createdAt: Date;
  fulfilledAt?: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "Request",
      required: true,
      unique: true,
    },
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    pickupCode: {
      type: String,
      required: true,
      match: /^\d{4,6}$/,
      index: true,
    },
    reservationExpiresAt: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "awaiting_pickup",
      index: true,
    },
    fulfilledAt: { type: Date },
  },
  { timestamps: true }
);

// Lookups by "whose order is this and is it still live".
orderSchema.index({ patientId: 1, status: 1 });
orderSchema.index({ pharmacyId: 1, status: 1 });

export const Order: Model<IOrder> =
  (models.Order as Model<IOrder>) || model<IOrder>("Order", orderSchema);
