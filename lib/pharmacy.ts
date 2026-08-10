import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";

/** The pharmacy profile owned by the signed-in pharmacy user. */
export async function getPharmacyForUser(userId: string) {
  await connectDb();
  return Pharmacy.findOne({ userId }).lean();
}
