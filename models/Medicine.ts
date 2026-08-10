import { Schema, model, models, type Model } from "mongoose";
import { SCHEDULE_CLASSES } from "@/lib/constants";

export type ScheduleClass = (typeof SCHEDULE_CLASSES)[number];

export interface IMedicine {
  genericName: string; // "Paracetamol"
  brandNames: string[]; // ["Dolo 650", "Calpol"]
  requiresRx: boolean; // product safety gate (PRD §6)
  scheduleClass?: ScheduleClass;
  strength: string; // "650mg"
  createdAt: Date;
  updatedAt: Date;
}

const medicineSchema = new Schema<IMedicine>(
  {
    genericName: { type: String, required: true, trim: true, index: true },
    brandNames: {
      type: [String],
      required: true,
      default: [],
      set: (names: string[]) => [
        ...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean)),
      ],
    },
    requiresRx: { type: Boolean, required: true, default: false, index: true },
    scheduleClass: {
      type: String,
      enum: SCHEDULE_CLASSES,
      default: "OTC",
    },
    strength: { type: String, required: true, trim: true, default: "" },
  },
  { timestamps: true }
);

// Text index over canonical + brand names for as-you-type autocomplete (PRD §8).
medicineSchema.index(
  { genericName: "text", brandNames: "text" },
  { name: "medicine_search_text" }
);
medicineSchema.index({ brandNames: 1 });

export const Medicine: Model<IMedicine> =
  (models.Medicine as Model<IMedicine>) ||
  model<IMedicine>("Medicine", medicineSchema);
