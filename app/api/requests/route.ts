import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { Medicine } from "@/models/Medicine";
import { createRequestSchema } from "@/lib/validation";
import { findVerifiedPharmaciesNear } from "@/lib/geospatial";
import {
  MAX_ACTIVE_REQUESTS_PER_PATIENT,
  MAX_BROADCAST_RADIUS_KM,
} from "@/lib/constants";
import { User } from "@/models/User";
import { notifyNewRequestToPharmacies } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rate-limit";

const MAX_PICKUP_AHEAD_MS = 48 * 60 * 60 * 1000; // 48 hours

/**
 * POST /api/requests
 * Body: { items, radiusKm, pickupBy, location, prescriptionUrls? }
 *
 * Creates a patient request and broadcasts it — a Response document is
 * inserted for every verified pharmacy within the radius (PRD §8.1).
 * Requests containing Rx medicines are blocked until a prescription is
 * uploaded (PRD §15 upload gate).
 */
export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  const rate = checkRateLimit(`create-request:${user.id}`, 10, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "You're creating requests too quickly. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { items, radiusKm, pickupBy, location, prescriptionUrls } = parsed.data;

  const pickupAt = new Date(pickupBy);
  const now = Date.now();
  if (pickupAt.getTime() < now + 15 * 60 * 1000) {
    return NextResponse.json(
      { error: "Pickup deadline must be at least 15 minutes from now." },
      { status: 400 }
    );
  }
  if (pickupAt.getTime() > now + MAX_PICKUP_AHEAD_MS) {
    return NextResponse.json(
      { error: "Pickup deadline cannot be more than 48 hours ahead." },
      { status: 400 }
    );
  }
  if (radiusKm > MAX_BROADCAST_RADIUS_KM) {
    return NextResponse.json(
      { error: `Radius cannot exceed ${MAX_BROADCAST_RADIUS_KM} km.` },
      { status: 400 }
    );
  }

  try {
    await connectDb();

    // Anti-spam (PRD §5 #12): cap concurrent live requests per patient.
    const activeCount = await Request.countDocuments({
      patientId: user.id,
      status: { $in: ["broadcasting", "matched"] },
    });
    if (activeCount >= MAX_ACTIVE_REQUESTS_PER_PATIENT) {
      return NextResponse.json(
        {
          error: `You already have ${activeCount} active requests. Wait for them to finish or cancel one.`,
        },
        { status: 429 }
      );
    }

    // Canonical-medicine validation: every item must exist in the master and
    // Rx items require an uploaded prescription (PRD §15 gate).
    const medicineIds = [...new Set(items.map((i) => i.medicineId))];
    const medicines = await Medicine.find({ _id: { $in: medicineIds } }).lean();
    const found = new Set(medicines.map((m) => m._id.toString()));
    for (const item of items) {
      if (!found.has(item.medicineId)) {
        return NextResponse.json(
          { error: `"${item.name}" is not in the medicine catalog.` },
          { status: 422 }
        );
      }
    }

    const rxItems = medicines.filter((m) => m.requiresRx);
    if (rxItems.length > 0 && prescriptionUrls.length === 0) {
      return NextResponse.json(
        {
          error: `${rxItems[0].genericName} needs a prescription. Upload the prescription to continue.`,
        },
        { status: 422 }
      );
    }

    const request = await Request.create({
      patientId: user.id,
      items,
      radiusKm,
      pickupBy: pickupAt,
      expiresAt: pickupAt,
      location: {
        type: "Point",
        coordinates: [location.lng, location.lat],
      },
      status: "broadcasting",
      prescriptionUrls,
    });

    // Broadcast: one pending Response per eligible verified pharmacy.
    const nearby = await findVerifiedPharmaciesNear(location, radiusKm, pickupAt);
    if (nearby.length > 0) {
      await Response.insertMany(
        nearby.map((pharmacy) => ({
          requestId: request._id,
          pharmacyId: pharmacy.pharmacyId,
          itemsAvailable: items.map((item) => ({
            medicineId: item.medicineId,
            available: false,
          })),
          fulfillmentPercent: 0,
          status: "pending",
          respondedAt: null,
        }))
      );

      // Fan-out notifications: in-app + push, SMS fallback to pharmacy owners.
      const owners = await User.find({
        _id: { $in: nearby.map((p) => p.userId) },
      })
        .select("phone")
        .lean();
      const phoneById = new Map(owners.map((o) => [o._id.toString(), o.phone]));
      await notifyNewRequestToPharmacies({
        recipients: nearby.map((p) => ({
          userId: p.userId,
          phone: phoneById.get(p.userId),
        })),
        requestId: request._id.toString(),
        itemCount: items.length,
        pickupBy: pickupAt,
      }).catch((notifyError) => console.error("[requests/notify]", notifyError));
    }

    return NextResponse.json(
      {
        data: {
          id: request._id.toString(),
          status: request.status,
          broadcastTo: nearby.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return serverError(error, "requests/create");
  }
}

/**
 * GET /api/requests
 * Lists the signed-in patient's requests, newest first.
 */
export async function GET() {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  try {
    await connectDb();
    const requests = await Request.find({ patientId: user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return NextResponse.json({
      data: requests.map((request) => ({
        id: request._id.toString(),
        items: request.items,
        radiusKm: request.radiusKm,
        pickupBy: request.pickupBy.toISOString(),
        status: request.status,
        createdAt: request.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return serverError(error, "requests/list");
  }
}
