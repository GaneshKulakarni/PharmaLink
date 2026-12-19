import { connectDb } from "@/lib/db";
import { Notification, type INotification } from "@/models/Notification";
import { sendPushToUser } from "@/lib/push";
import { sendSms } from "@/lib/sms";

/**
 * Notification fan-out (PRD §21): in-app record first, then Web Push,
 * then SMS where relevant (pharmacy incoming requests). Every helper is
 * best-effort — callers `await ... .catch(() => undefined)`.
 */

type NotificationType = INotification["type"];

export async function createNotification(params: {
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await connectDb();
  await Notification.create({
    userId: params.userId,
    title: params.title,
    body: params.body,
    type: params.type,
    metadata: params.metadata,
  });
  await sendPushToUser(params.userId, {
    title: params.title,
    body: params.body,
    url: typeof params.metadata?.url === "string" ? params.metadata.url : undefined,
  });
}

/** New broadcast → every pharmacy owner (in-app + push + SMS fallback). */
export async function notifyNewRequestToPharmacies(params: {
  recipients: { userId: string; phone?: string }[];
  requestId: string;
  itemCount: number;
  pickupBy: Date;
}): Promise<void> {
  const pickupTime = params.pickupBy.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  const body = `${params.itemCount} medicine${params.itemCount === 1 ? "" : "s"} · pickup by ${pickupTime}`;
  await Promise.allSettled(
    params.recipients.map(async (r) => {
      await createNotification({
        userId: r.userId,
        title: "New Medicine Request",
        body,
        type: "request_incoming",
        metadata: { url: "/pharmacy", requestId: params.requestId },
      });
      if (r.phone) {
        await sendSms(
          r.phone,
          `New PharmaLink request: ${params.itemCount} medicine(s), pickup before ${pickupTime}. Reply 1=All available, 2=Partial, 3=None.`
        ).catch(() => undefined);
      }
    })
  );
}

export async function notifyPharmacyResponse(params: {
  patientId: string;
  pharmacyName: string;
  requestId: string;
  fulfillmentPercent: number;
}): Promise<void> {
  await createNotification({
    userId: params.patientId,
    title: `${params.pharmacyName} responded`,
    body: `${params.fulfillmentPercent}% of your medicines confirmed available.`,
    type: "response_new",
    metadata: { url: `/dashboard/requests/${params.requestId}`, requestId: params.requestId },
  });
}

export async function notifyOrderConfirmed(params: {
  patientId: string;
  pharmacyUserId?: string;
  pharmacyName: string;
  requestId: string;
}): Promise<void> {
  await Promise.allSettled([
    createNotification({
      userId: params.patientId,
      title: "Reservation confirmed",
      body: `${params.pharmacyName} is packing your medicines. Show your pickup code at the counter.`,
      type: "order_confirmed",
      metadata: { url: `/dashboard/requests/${params.requestId}` },
    }),
    ...(params.pharmacyUserId
      ? [
          createNotification({
            userId: params.pharmacyUserId,
            title: "Reservation confirmed — pack for pickup",
            body: `A patient confirmed ${params.pharmacyName}. Please pack the reserved medicines.`,
            type: "order_confirmed",
            metadata: { url: "/pharmacy/orders" },
          }),
        ]
      : []),
  ]);
}

export async function notifyOrderResolved(params: {
  patientId: string;
  pharmacyName: string;
  outcome: "fulfilled" | "mismatched" | "no_show" | "cancelled";
  requestId?: string;
}): Promise<void> {
  const copy: Record<string, { title: string; body: string }> = {
    fulfilled: {
      title: "Order fulfilled",
      body: `Your medicines from ${params.pharmacyName} were handed over.`,
    },
    mismatched: {
      title: "Stock mismatch reported",
      body: `${params.pharmacyName} could not provide the confirmed medicines. We've flagged this on their reliability record.`,
    },
    no_show: {
      title: "Reservation expired",
      body: `Your reservation at ${params.pharmacyName} expired because the pickup window passed.`,
    },
    cancelled: {
      title: "Reservation cancelled",
      body: `Your reservation at ${params.pharmacyName} was cancelled.`,
    },
  };
  const { title, body } = copy[params.outcome];
  await createNotification({
    userId: params.patientId,
    title,
    body,
    type: params.outcome === "fulfilled" ? "order_fulfilled" : "system",
    metadata: params.requestId
      ? { url: `/dashboard/requests/${params.requestId}` }
      : undefined,
  });
}

export async function notifyEscalation(params: {
  patientId: string;
  message: string;
  requestId: string;
}): Promise<void> {
  await createNotification({
    userId: params.patientId,
    title: "PharmaLink search update",
    body: params.message,
    type: "escalation",
    metadata: { url: `/dashboard/requests/${params.requestId}` },
  });
}

export async function notifyRequestExpired(params: {
  patientId: string;
  requestId: string;
}): Promise<void> {
  await createNotification({
    userId: params.patientId,
    title: "Request expired",
    body: "No pharmacy confirmed in time. You can start a new request from your dashboard.",
    type: "reminder",
    metadata: { url: "/dashboard" },
  });
}
