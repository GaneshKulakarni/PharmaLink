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
  userId: string;
  pharmacyId: string;
  storeName: string;
  address: string;
  distanceKm: number;
  reliabilityScore: number;
  averageResponseSeconds: number;
  coordinates: [number, number];
  operatingHours: { open: string; close: string };
}

/** "HH:MM" in Asia/Kolkata → minutes since midnight (pharmacies are IN-based). */
function istMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  const [h, m] = parts.split(":").map(Number);
  return h * 60 + m;
}

function hhmmToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Verified pharmacies within `radiusKm` of a point, nearest first
 * (PRD §8 — requests broadcast only to verified pharmacies in the area).
 * When `pickupBy` is given, pharmacies whose closing time (IST) is before
 * the pickup deadline are excluded (PRD §13 edge case #9), except
 * overnight ranges (close <= open) which are treated as late-night/24h.
 */
export async function findVerifiedPharmaciesNear(
  center: GeoPoint,
  radiusKm: number,
  pickupBy?: Date
): Promise<NearbyPharmacy[]> {
  await connectDb();

  const results = await Pharmacy.aggregate<{
    _id: Types.ObjectId;
    userId: Types.ObjectId;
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

  const mapped = results.map((pharmacy) => ({
    id: pharmacy._id.toString(),
    userId: pharmacy.userId.toString(),
    pharmacyId: pharmacy._id.toString(),
    storeName: pharmacy.storeName,
    address: pharmacy.address,
    distanceKm: pharmacy.distanceMeters / 1000,
    reliabilityScore: pharmacy.reliabilityScore,
    averageResponseSeconds: pharmacy.averageResponseSeconds,
    coordinates: pharmacy.coordinates,
    operatingHours: pharmacy.operatingHours,
  }));

  if (!pickupBy) return mapped;
  const pickupMinutes = istMinutes(pickupBy);
  return mapped.filter((p) => {
    const open = hhmmToMinutes(p.operatingHours.open);
    const close = hhmmToMinutes(p.operatingHours.close);
    if (close <= open) return true; // overnight / 24h-ish range — don't exclude
    return close >= pickupMinutes;
  });
}
