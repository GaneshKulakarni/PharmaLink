import { NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Response } from "@/models/Response";
import { Request } from "@/models/Request";
import { getPharmacyForUser } from "@/lib/pharmacy";
import { haversineDistanceKm } from "@/lib/geospatial";

/**
 * GET /api/pharmacy/requests
 * Live queue of patient requests broadcast to this pharmacy that still need
 * an answer (status pending/sent, request still within its deadline).
 */
export async function GET() {
  const { user, error } = await requireRole(["pharmacy"]);
  if (error) return error;

  try {
    await connectDb();
    const pharmacy = await getPharmacyForUser(user.id);
    if (!pharmacy) {
      return NextResponse.json({ data: { pharmacy: null, requests: [] } });
    }

    const responses = await Response.find({
      pharmacyId: pharmacy._id,
      status: { $in: ["pending", "sent"] },
    }).lean();

    const requestIds = responses.map((r) => r.requestId);
    const requests = await Request.find({
      _id: { $in: requestIds },
      status: { $in: ["broadcasting", "matched"] },
      pickupBy: { $gt: new Date() },
    }).lean();

    const requestById = new Map(
      requests.map((request) => [request._id.toString(), request])
    );

    const center = {
      lat: pharmacy.location.coordinates[1],
      lng: pharmacy.location.coordinates[0],
    };

    const items = responses
      .filter((response) => requestById.has(response.requestId.toString()))
      .map((response) => {
        const request = requestById.get(response.requestId.toString())!;
        const distanceKm = haversineDistanceKm(
          center,
          {
            lat: request.location.coordinates[1],
            lng: request.location.coordinates[0],
          }
        );
        const inventoryByMedicine = new Map(
          (pharmacy.inventory ?? []).map((i) => [
            i.medicineId.toString(),
            i.inStock,
          ])
        );
        return {
          responseId: response._id.toString(),
          requestId: request._id.toString(),
          distanceKm: Math.round(distanceKm * 10) / 10,
          pickupBy: request.pickupBy.toISOString(),
          status: request.status,
          prescriptionUrls: request.prescriptionUrls ?? [],
          // Inventory pre-check hint (PRD §9.3): pharmacy can always override.
          items: request.items.map((item) => ({
            ...item,
            medicineId: item.medicineId.toString(),
            inventoryInStock: inventoryByMedicine.get(item.medicineId.toString()) ?? null,
          })),
          responseStatus: response.status,
          itemsAvailable: response.itemsAvailable.map((item) => ({
            medicineId: item.medicineId.toString(),
            available: item.available,
            availableQuantity: item.availableQuantity ?? null,
          })),
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return NextResponse.json({
      data: {
        pharmacy: {
          id: pharmacy._id.toString(),
          storeName: pharmacy.storeName,
          verified:
            pharmacy.verification.status === "verified" || pharmacy.isVerified,
        },
        requests: items,
      },
    });
  } catch (err) {
    return serverError(err, "pharmacy/requests");
  }
}
