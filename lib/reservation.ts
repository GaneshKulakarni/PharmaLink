import crypto from "crypto";
import { connectDb } from "@/lib/db";
import { Request } from "@/models/Request";
import { Response } from "@/models/Response";
import { Order } from "@/models/Order";
import { Pharmacy } from "@/models/Pharmacy";
import { NO_SHOW_GRACE_HOURS, PICKUP_CODE_LENGTH } from "@/lib/constants";

/**
 * Reservation locking (PRD §10).
 *
 * "Confirmed = Reserved" — the moment a patient picks a pharmacy, that
 * stock is taken out of general availability:
 *   - an order is created with a pickup code,
 *   - every other pharmacy's response is released immediately,
 *   - the reservation expires at pickup deadline + grace period.
 *
 * Concurrency: the response claim uses an atomic status transition, so two
 * patients confirming the same pharmacy race safely — exactly one wins and
 * the loser gets a clear "already reserved" error (PRD §5 #4).
 */

export class ReservationError extends Error {
  constructor(
    message: string,
    public readonly status: number = 409
  ) {
    super(message);
    this.name = "ReservationError";
  }
}

export function generatePickupCode(): string {
  const bytes = crypto.randomBytes(PICKUP_CODE_LENGTH);
  return Array.from(bytes, (b) => String(b % 10)).join("");
}

export interface ConfirmedReservation {
  orderId: string;
  pickupCode: string;
  pickupBy: Date;
  reservationExpiresAt: Date;
  pharmacyId: string;
  pharmacyName: string;
}

export async function confirmReservation(params: {
  requestId: string;
  pharmacyId: string;
  patientId: string;
}): Promise<ConfirmedReservation> {
  const { requestId, pharmacyId, patientId } = params;
  await connectDb();

  const request = await Request.findById(requestId);
  if (!request) throw new ReservationError("Request not found.", 404);
  if (request.patientId.toString() !== patientId) {
    throw new ReservationError("Access denied.", 403);
  }
  if (!["broadcasting", "matched"].includes(request.status)) {
    throw new ReservationError(
      `A ${request.status} request cannot be confirmed.`,
      409
    );
  }
  if (new Date(request.pickupBy).getTime() <= Date.now()) {
    throw new ReservationError(
      "This request has passed its pickup deadline and expired.",
      410
    );
  }

  const response = await Response.findOne({ requestId: request._id, pharmacyId });
  if (!response) {
    throw new ReservationError(
      "This pharmacy did not respond to your request.",
      404
    );
  }
  if (!["sent", "confirmed"].includes(response.status)) {
    throw new ReservationError(
      "This pharmacy response is no longer available.",
      409
    );
  }
  if (response.fulfillmentPercent <= 0) {
    throw new ReservationError("This pharmacy confirmed no stock.", 409);
  }

  // Atomic claim — exactly one concurrent confirm wins (optimistic locking).
  const claimed = await Response.updateOne(
    { _id: response._id, status: { $in: ["sent", "confirmed"] } },
    { $set: { status: "confirmed" }, $inc: { version: 1 } }
  );
  if (claimed.modifiedCount !== 1) {
    throw new ReservationError(
      "This pharmacy was just reserved by someone else.",
      409
    );
  }

  const reservationExpiresAt = new Date(
    new Date(request.pickupBy).getTime() +
      NO_SHOW_GRACE_HOURS * 60 * 60 * 1000
  );

  const order = await Order.create({
    requestId: request._id,
    pharmacyId,
    patientId: request.patientId,
    pickupCode: generatePickupCode(),
    status: "awaiting_pickup",
    reservationExpiresAt,
  });

  request.status = "confirmed";
  await request.save();

  // Release every other pharmacy response immediately (PRD §8.3).
  await Response.updateMany(
    {
      requestId: request._id,
      _id: { $ne: response._id },
      status: { $in: ["pending", "sent"] },
    },
    { $set: { status: "released" } }
  );

  const pharmacy = await Pharmacy.findById(pharmacyId).select("storeName").lean();

  return {
    orderId: order._id.toString(),
    pickupCode: order.pickupCode,
    pickupBy: request.pickupBy,
    reservationExpiresAt,
    pharmacyId: pharmacy?._id.toString() ?? pharmacyId,
    pharmacyName: pharmacy?.storeName ?? "Pharmacy",
  };
}
