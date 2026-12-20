import { Schema, model, models, type Model, Types } from "mongoose";

export interface INotification {
  userId: Types.ObjectId; // ref users — the recipient
  title: string;
  body: string;
  type: "request_incoming" | "response_new" | "order_confirmed" | "order_fulfilled" | "escalation" | "reminder" | "availability_watch" | "system";
  read: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        "request_incoming",
        "response_new",
        "order_confirmed",
        "order_fulfilled",
        "escalation",
        "reminder",
        "availability_watch",
        "system",
      ],
      required: true,
    },
    read: { type: Boolean, default: false, index: true },
    metadata: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

// Per-user feed: most recent first, unread counts via `read: false`.
notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification: Model<INotification> =
  (models.Notification as Model<INotification>) ||
  model<INotification>("Notification", notificationSchema);
