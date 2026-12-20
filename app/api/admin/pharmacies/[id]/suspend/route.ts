import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Types } from "mongoose";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";
import { notifyPharmacyVerificationUpdate } from "@/lib/notifications";

const suspendSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireRole(["admin"]);
  if (error) return error;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // optional body
  }

  const parsed = suspendSchema.safeParse(body);
  const notes = parsed.success ? parsed.data.notes : undefined;

  try {
    await connectDb();

    const pharmacy = await Pharmacy.findById(params.id);
    if (!pharmacy) {
      return NextResponse.json({ error: "Pharmacy not found." }, { status: 404 });
    }

    pharmacy.isVerified = false;
    pharmacy.verification.status = "suspended";
    pharmacy.verification.reviewedBy = new Types.ObjectId(user.id);
    pharmacy.verification.reviewedAt = new Date();
    pharmacy.verification.adminNotes = notes || "Pharmacy suspended by admin.";

    await pharmacy.save();

    await VerificationAudit.create({
      pharmacyId: pharmacy._id,
      adminId: user.id,
      action: "suspended",
      notes: notes || "Pharmacy verification suspended.",
    });

    await notifyPharmacyVerificationUpdate({
      pharmacyUserId: pharmacy.userId.toString(),
      storeName: pharmacy.storeName,
      action: "suspended",
      notes: notes || undefined,
    }).catch(() => undefined);

    return NextResponse.json({
      data: {
        id: pharmacy._id.toString(),
        verificationStatus: pharmacy.verification.status,
        isVerified: false,
      },
    });
  } catch (err) {
    return serverError(err, "admin/pharmacies/suspend");
  }
}
