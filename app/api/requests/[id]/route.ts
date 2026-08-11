import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { Pharmacy } from "@/models/Pharmacy";
import { Order } from "@/models/Order";
import { haversineDistanceKm } from "@/lib/geospatial";
import { computeMatchScore } from "@/lib/matching";

interface RouteContext {
  params: { id: string };
}

/**
 * GET /api/requests/:id
 * Request detail with every pharmacy response, enriched with distance and a
 * smart match score (fulfillment + distance + reliability + response speed,
 * PRD §11). Used by the live matching screen and request status pages.
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { user, error } = await requireRole(["patient", "admin"]);
  if (error) return error;

  try {
    await connectDb();
    const request = await Request.findById(params.id).lean();
    if (!request) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    if (request.patientId.toString() !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const center = {
      lat: request.location.coordinates[1],
      lng: request.location.coordinates[0],
    };

    const responses = await Response.find({ requestId: request._id }).lean();
    const pharmacyIds = responses.map((r) => r.pharmacyId);
    const pharmacies = await Pharmacy.find({
      _id: { $in: pharmacyIds },
    }).lean();
    const pharmacyById = new Map(
      pharmacies.map((p) => [p._id.toString(), p])
    );

    const requestCreatedAt = request.createdAt.getTime();
    const enriched = responses
      .map((response) => {
        const pharmacy = pharmacyById.get(response.pharmacyId.toString());
        if (!pharmacy) return null;
        const distanceKm = haversineDistanceKm(
          center,
          { lat: pharmacy.location.coordinates[1], lng: pharmacy.location.coordinates[0] }
        );
        const responseSeconds =
          response.respondedAt != null
            ? Math.max(
                0,
                (response.respondedAt.getTime() - requestCreatedAt) / 1000
              )
            : null;

        return {
          id: response._id.toString(),
          pharmacyId: pharmacy._id.toString(),
          pharmacyName: pharmacy.storeName,
          address: pharmacy.address,
          distanceKm: Math.round(distanceKm * 10) / 10,
          reliabilityScore: pharmacy.reliabilityScore,
          itemsAvailable: response.itemsAvailable.map((item) => ({
            medicineId: item.medicineId.toString(),
            available: item.available,
          })),
          fulfillmentPercent: response.fulfillmentPercent,
          status: response.status,
          respondedAt: response.respondedAt?.toISOString() ?? null,
          matchScore: computeMatchScore({
            fulfillmentPercent: response.fulfillmentPercent,
            distanceKm,
            reliabilityScore: pharmacy.reliabilityScore,
            responseSeconds,
          }),
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => {
        // Rank: confirmed first, then by match score, then distance.
        if (a.status === "confirmed" && b.status !== "confirmed") return -1;
        if (b.status === "confirmed" && a.status !== "confirmed") return 1;
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return a.distanceKm - b.distanceKm;
      });

    const order = request.status === "confirmed"
      ? await Order.findOne({ requestId: request._id }).lean()
      : null;

    return NextResponse.json({
      data: {
        id: request._id.toString(),
        items: request.items,
        radiusKm: request.radiusKm,
        pickupBy: request.pickupBy.toISOString(),
        expiresAt: request.expiresAt.toISOString(),
        status: request.status,
        prescriptionUrls: request.prescriptionUrls,
        escalation: request.escalation
          ? {
              expandedAt: request.escalation.expandedAt?.toISOString() ?? null,
              expandedToKm: request.escalation.expandedToKm ?? null,
              combinedHintAt: request.escalation.combinedHintAt?.toISOString() ?? null,
              combinedPharmacyIds:
                request.escalation.combinedHint?.pharmacyIds.map((id) =>
                  id.toString()
                ) ?? [],
            }
          : null,
        createdAt: request.createdAt.toISOString(),
        order: order
          ? {
              id: order._id.toString(),
              pharmacyId: order.pharmacyId.toString(),
              pickupCode: order.pickupCode,
              status: order.status,
            }
          : null,
        responses: enriched,
      },
    });
  } catch (error) {
    return serverError(error, "requests/detail");
  }
}

/**
 * POST /api/requests/:id/cancel
 * Cancels the request before it is confirmed. Pending/sent responses are
 * released so pharmacies no longer see it.
 */
export async function POST(req: NextRequest, { params }: RouteContext) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  try {
    await connectDb();
    const request = await Request.findById(params.id);
    if (!request) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    if (request.patientId.toString() !== user.id) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    if (!["broadcasting", "matched"].includes(request.status)) {
      return NextResponse.json(
        { error: `A ${request.status} request cannot be cancelled.` },
        { status: 409 }
      );
    }

    request.status = "cancelled";
    await request.save();
    await Response.updateMany(
      { requestId: request._id, status: { $in: ["pending", "sent"] } },
      { $set: { status: "released" } }
    );

    return NextResponse.json({ data: { id: request._id.toString(), status: "cancelled" } });
  } catch (error) {
    return serverError(error, "requests/cancel");
  }
}
