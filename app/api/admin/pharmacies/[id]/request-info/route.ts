import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Types } from "mongoose";
import { Pharmacy } from "@/models/Pharmacy";
import { VerificationAudit } from "@/models/VerificationAudit";
import { notifyPharmacyVerificationUpdate } from "@/lib/notifications";

const requestInfoSchema = z.object({
  notes: z.string().min(1, "Please provide the information needed").max(1000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { user, error } = await requireRole(["admin"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = requestInfoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid notes." },
      { status: 400 }
    );
  }

  try {
    await connectDb();

    const pharmacy = await Pharmacy.findById(params.id);
    if (!pharmacy) {
      return NextResponse.json({ error: "Pharmacy not found." }, { status: 404 });
    }

    pharmacy.isVerified = false;
    pharmacy.verification.status = "needs_more_information";
    pharmacy.verification.accountIdentityStatus = "needs_review";
    pharmacy.verification.adminNotes = parsed.data.notes;
    pharmacy.verification.reviewedBy = new Types.ObjectId(user.id);
    pharmacy.verification.reviewedAt = new Date();

    await pharmacy.save();

    await VerificationAudit.create({
      pharmacyId: pharmacy._id,
      adminId: user.id,
      action: "requested_more_info",
      notes: parsed.data.notes,
    });

    await notifyPharmacyVerificationUpdate({
      pharmacyUserId: pharmacy.userId.toString(),
      storeName: pharmacy.storeName,
      action: "requested_more_info",
      notes: parsed.data.notes,
    }).catch(() => undefined);

    return NextResponse.json({
      data: {
        id: pharmacy._id.toString(),
        verificationStatus: pharmacy.verification.status,
        adminNotes: pharmacy.verification.adminNotes,
      },
    });
  } catch (err) {
    return serverError(err, "admin/pharmacies/request-info");
  }
}
