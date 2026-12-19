import { Schema, model, models, type Model, Types } from "mongoose";

/** Browser Web Push subscription (PRD §21 priority 1). One row per device endpoint. */
export interface IPushSubscription {
  userId: Types.ObjectId;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: Date;
}

const pushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const PushSubscription: Model<IPushSubscription> =
  (models.PushSubscription as Model<IPushSubscription>) ||
  model<IPushSubscription>("PushSubscription", pushSubscriptionSchema);
