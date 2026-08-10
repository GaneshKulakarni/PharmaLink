import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";

/** Recent requests for the patient dashboard (server-side query). */
export async function getPatientRequests(patientId: string, limit = 10) {
  await connectDb();
  return Request.find({ patientId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}
