import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";

/**
 * GET /api/geocode?q=<locality or pincode>
 * Server-side geocoding proxy (PRD §22): resolves a locality/pincode to
 * coordinates via OpenStreetMap Nominatim (no key required). This is the
 * fallback when GPS/map interaction is unavailable (PRD §13 edge #8).
 */
export async function GET(req: NextRequest) {
  const { error } = await requireRole(["patient", "pharmacy", "admin"]);
  if (error) return error;

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 3 || q.length > 120) {
    return NextResponse.json(
      { error: "Enter a locality or pincode (at least 3 characters)." },
      { status: 400 }
    );
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      q.endsWith("India") || /^\d{6}$/.test(q) ? q : `${q}, India`
    )}&format=json&limit=1`;
    const res = await fetch(url, {
      headers: {
        "Accept-Language": "en",
        "User-Agent": "PharmaLink/1.0 (college major project demo)",
      },
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Geocoding unavailable right now." }, { status: 502 });
    }
    const results = (await res.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;
    const first = results[0];
    if (!first) {
      return NextResponse.json(
        { error: `No place found for "${q}". Try a nearby locality or pincode.` },
        { status: 404 }
      );
    }
    return NextResponse.json({
      data: {
        lat: Math.round(Number(first.lat) * 10000) / 10000,
        lng: Math.round(Number(first.lon) * 10000) / 10000,
        label: first.display_name.split(",").slice(0, 2).join(","),
      },
    });
  } catch (err) {
    return serverError(err, "geocode");
  }
}
