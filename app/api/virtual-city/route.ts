import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";
import {
  VIRTUAL_CITY_CENTER,
  VIRTUAL_CITY_DISTRICTS,
  VIRTUAL_CITY_NAME,
  VIRTUAL_CITY_RADIUS_KM,
  latLngToCityKm,
} from "@/lib/virtual-city";

/**
 * GET /api/virtual-city
 * Returns the live verified prototype pharmacies inside the 5 km virtual city
 * directly from MongoDB so the interactive map reflects real database records.
 */
export async function GET() {
  try {
    await connectDb();
    const pharmacies = await Pharmacy.find({
      "verification.status": "verified",
      isSimulated: true,
    })
      .select(
        "storeName address location operatingHours reliabilityScore confirmationAccuracy isSimulated"
      )
      .sort({ storeName: 1 })
      .lean();

    const stores = pharmacies.map((p) => {
      const lng = p.location.coordinates[0];
      const lat = p.location.coordinates[1];
      const { xKm, yKm } = latLngToCityKm(lat, lng);
      const is24x7 =
        p.operatingHours.open === p.operatingHours.close ||
        (p.operatingHours.open === "00:00" && p.operatingHours.close === "23:59");
      return {
        id: p._id.toString(),
        storeName: p.storeName,
        address: p.address,
        lat,
        lng,
        xKm: Math.round(xKm * 100) / 100,
        yKm: Math.round(yKm * 100) / 100,
        open: p.operatingHours.open,
        close: p.operatingHours.close,
        is24x7,
        reliabilityScore: p.reliabilityScore,
        confirmationAccuracy: p.confirmationAccuracy,
        isSimulated: Boolean(p.isSimulated),
      };
    });

    return NextResponse.json({
      data: {
        name: VIRTUAL_CITY_NAME,
        center: VIRTUAL_CITY_CENTER,
        radiusKm: VIRTUAL_CITY_RADIUS_KM,
        districts: VIRTUAL_CITY_DISTRICTS,
        stores,
      },
    });
  } catch (error) {
    console.error("[virtual-city/get]", error);
    return NextResponse.json(
      { error: "Could not load virtual city pharmacies." },
      { status: 500 }
    );
  }
}
