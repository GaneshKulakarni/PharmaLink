import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { Pharmacy } from "@/models/Pharmacy";
import { Order } from "@/models/Order";
import { haversineDistanceKm } from "@/lib/geospatial";
import { computeMatchScore } from "@/lib/matching";
import { AVAILABILITY_FRESH_MINUTES } from "@/lib/constants";
import { advanceSimulatedResponses } from "@/lib/simulator";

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
    // Advance any due prototype responses from virtual-city simulated stores.
    await advanceSimulatedResponses(params.id).catch((simErr) =>
      console.error("[simulator/advance]", simErr)
    );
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

        const freshUntil = response.respondedAt
          ? new Date(
              response.respondedAt.getTime() +
                AVAILABILITY_FRESH_MINUTES * 60 * 1000
            )
          : null;
        const items = response.itemsAvailable.map((item) => ({
          medicineId: item.medicineId.toString(),
          available: item.available,
          availableQuantity: item.availableQuantity ?? null,
        }));
        return {
          id: response._id.toString(),
          pharmacyId: pharmacy._id.toString(),
          // Both names kept: `pharmacyName` (canonical) + `storeName` alias
          // the live-matching UI was written against.
          pharmacyName: pharmacy.storeName,
          storeName: pharmacy.storeName,
          address: pharmacy.address,
          latitude: pharmacy.location.coordinates[1],
          longitude: pharmacy.location.coordinates[0],
          distanceKm: Math.round(distanceKm * 10) / 10,
          reliabilityScore: pharmacy.reliabilityScore,
          confirmationAccuracy: pharmacy.confirmationAccuracy,
          itemsAvailable: items,
          items,
          fulfillmentPercent: response.fulfillmentPercent,
          status: response.status,
          respondedAt: response.respondedAt?.toISOString() ?? null,
          // Time-bound availability (PRD §10.1).
          availabilityConfirmedAt: response.respondedAt?.toISOString() ?? null,
          freshUntil: freshUntil?.toISOString() ?? null,
          isStale: freshUntil ? freshUntil.getTime() < Date.now() : false,
          responseSeconds,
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

    const order =
      request.status === "confirmed" || request.status === "fulfilled"
        ? await Order.findOne({ requestId: request._id }).lean()
        : null;
    const orderPharmacy = order
      ? await Pharmacy.findById(order.pharmacyId)
          .select("storeName address location")
          .lean()
      : null;

    return NextResponse.json({
      data: {
        id: request._id.toString(),
        items: request.items,
        radiusKm: request.radiusKm,
        location: center,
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
              pharmacyName: orderPharmacy?.storeName ?? null,
              address: orderPharmacy?.address ?? null,
              latitude: orderPharmacy?.location.coordinates[1] ?? null,
              longitude: orderPharmacy?.location.coordinates[0] ?? null,
              pickupCode: order.pickupCode,
              status: order.status,
              reservationExpiresAt: order.reservationExpiresAt.toISOString(),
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

    if (!["broadcasting", "matched", "confirmed"].includes(request.status)) {
      return NextResponse.json(
        { error: `A ${request.status} request cannot be cancelled.` },
        { status: 409 }
      );
    }

    const wasConfirmed = request.status === "confirmed";
    request.status = "cancelled";
    await request.save();
    await Response.updateMany(
      { requestId: request._id, status: { $in: ["pending", "sent"] } },
      { $set: { status: "released" } }
    );

    if (wasConfirmed) {
      // Release the reservation lock: cancel the live order and free the
      // confirmed response so the stock returns to general availability.
      await Order.updateMany(
        { requestId: request._id, status: "awaiting_pickup" },
        { $set: { status: "cancelled" } }
      );
      await Response.updateMany(
        { requestId: request._id, status: "confirmed" },
        { $set: { status: "released" } }
      );
    }

    return NextResponse.json({ data: { id: request._id.toString(), status: "cancelled" } });
  } catch (error) {
    return serverError(error, "requests/cancel");
  }
}
