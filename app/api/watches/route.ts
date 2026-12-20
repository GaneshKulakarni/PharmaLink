import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { AvailabilityWatch } from "@/models/AvailabilityWatch";
import { Medicine } from "@/models/Medicine";
import { Request as MedicineRequest } from "@/models/Request";
import { checkWatchAvailability } from "@/lib/watches";
import { locationSchema, requestItemSchema } from "@/lib/validation";

const MAX_ACTIVE_WATCHES = 10;

const createWatchSchema = z.object({
  sourceRequestId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/)
    .optional(),
  items: z.array(requestItemSchema).min(1).max(25).optional(),
  radiusKm: z.number().min(1).max(10).optional(),
  location: locationSchema.optional(),
});

/**
 * GET /api/watches — lists the signed-in patient's active/matched watches.
 */
export async function GET() {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  try {
    await connectDb();
    const watches = await AvailabilityWatch.find({
      patientId: user.id,
      status: { $in: ["active", "matched"] },
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return NextResponse.json({
      data: watches.map((w) => ({
        id: w._id.toString(),
        sourceRequestId: w.sourceRequestId?.toString() ?? null,
        items: w.items.map((i) => ({
          medicineId: i.medicineId.toString(),
          name: i.name,
          quantity: i.quantity,
        })),
        radiusKm: w.radiusKm,
        status: w.status,
        matchedStoreCount: w.matchedStoreCount ?? 0,
        bestFulfillmentPercent: w.bestFulfillmentPercent ?? 0,
        lastCheckedAt: w.lastCheckedAt?.toISOString() ?? null,
        matchedAt: w.matchedAt?.toISOString() ?? null,
        createdAt: w.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return serverError(err, "watches/list");
  }
}

/**
 * POST /api/watches — creates an availability watch (either from an existing
 * request via `sourceRequestId` or explicit items/location/radius).
 */
export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["patient"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createWatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid watch payload." },
      { status: 400 }
    );
  }

  try {
    await connectDb();

    const activeCount = await AvailabilityWatch.countDocuments({
      patientId: user.id,
      status: { $in: ["active", "matched"] },
    });
    if (activeCount >= MAX_ACTIVE_WATCHES) {
      return NextResponse.json(
        { error: `You can keep up to ${MAX_ACTIVE_WATCHES} active watches. Remove one first.` },
        { status: 429 }
      );
    }

    let items = parsed.data.items;
    let radiusKm = parsed.data.radiusKm;
    let location = parsed.data.location;
    const sourceRequestId = parsed.data.sourceRequestId ?? null;

    if (sourceRequestId) {
      const existingWatch = await AvailabilityWatch.findOne({
        patientId: user.id,
        sourceRequestId,
        status: { $in: ["active", "matched"] },
      }).lean();
      if (existingWatch) {
        return NextResponse.json({
          data: {
            id: existingWatch._id.toString(),
            status: existingWatch.status,
            alreadyWatching: true,
          },
        });
      }

      const sourceReq = await MedicineRequest.findById(sourceRequestId).lean();
      if (!sourceReq || sourceReq.patientId.toString() !== user.id) {
        return NextResponse.json(
          { error: "Source request not found." },
          { status: 404 }
        );
      }

      items = sourceReq.items.map((i) => ({
        medicineId: i.medicineId.toString(),
        name: i.name,
        quantity: i.quantity,
      }));
      radiusKm = sourceReq.radiusKm;
      location = {
        lat: sourceReq.location.coordinates[1],
        lng: sourceReq.location.coordinates[0],
      };
    }

    if (!items || items.length === 0 || !radiusKm || !location) {
      return NextResponse.json(
        { error: "Provide either a sourceRequestId or items, radiusKm, and location." },
        { status: 400 }
      );
    }

    const medIds = [...new Set(items.map((i) => i.medicineId))];
    const foundCount = await Medicine.countDocuments({ _id: { $in: medIds } });
    if (foundCount < medIds.length) {
      return NextResponse.json(
        { error: "One or more medicines are no longer in the catalog." },
        { status: 422 }
      );
    }

    const watch = await AvailabilityWatch.create({
      patientId: user.id,
      sourceRequestId,
      items,
      radiusKm,
      location: { type: "Point", coordinates: [location.lng, location.lat] },
      status: "active",
    });

    // Run an immediate initial check against current saved pharmacy inventories.
    const check = await checkWatchAvailability(watch._id.toString()).catch(() => null);

    return NextResponse.json(
      {
        data: {
          id: watch._id.toString(),
          status: check?.status ?? watch.status,
          matchedStoreCount: check?.matchedStoreCount ?? 0,
          bestFulfillmentPercent: check?.bestFulfillmentPercent ?? 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return serverError(err, "watches/create");
  }
}
