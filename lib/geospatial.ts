import type { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";

/**
 * Geospatial helpers. The PRD mandates MongoDB 2dsphere indexes for both
 * pharmacies and requests, and distance comes from the database / haversine
 * — never from a paid distance API per ranking operation (PRD §22).
 */

export interface GeoPoint {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export interface NearbyPharmacy {
  id: string;
  pharmacyId: string;
  storeName: string;
  address: string;
  distanceKm: number;
  reliabilityScore: number;
  averageResponseSeconds: number;
  coordinates: [number, number];
  operatingHours: { open: string; close: string };
}

/**
 * Verified pharmacies within `radiusKm` of a point, nearest first
 * (PRD §8 — requests broadcast only to verified pharmacies in the area).
 */
export async function findVerifiedPharmaciesNear(
  center: GeoPoint,
  radiusKm: number
): Promise<NearbyPharmacy[]> {
  await connectDb();

  const results = await Pharmacy.aggregate<{
    _id: Types.ObjectId;
    storeName: string;
    address: string;
    distanceMeters: number;
    reliabilityScore: number;
    averageResponseSeconds: number;
    coordinates: [number, number];
    operatingHours: { open: string; close: string };
  }>([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [center.lng, center.lat],
        },
        distanceField: "distanceMeters",
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: { "verification.status": "verified" },
      },
    },
    { $sort: { distanceMeters: 1 } },
  ]);

  return results.map((pharmacy) => ({
    id: pharmacy._id.toString(),
    pharmacyId: pharmacy._id.toString(),
    storeName: pharmacy.storeName,
    address: pharmacy.address,
    distanceKm: pharmacy.distanceMeters / 1000,
    reliabilityScore: pharmacy.reliabilityScore,
    averageResponseSeconds: pharmacy.averageResponseSeconds,
    coordinates: pharmacy.coordinates,
    operatingHours: pharmacy.operatingHours,
  }));
}
