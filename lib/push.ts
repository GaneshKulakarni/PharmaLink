// web-push is CJS with named exports; a default import is undefined under
// Next/webpack interop, so use a namespace import.
import * as webpush from "web-push";
import { connectDb } from "@/lib/db";
import { PushSubscription } from "@/models/PushSubscription";
import { getEnv } from "@/lib/env";

/**
 * Web Push delivery (PRD §21 priority 1). Best-effort: silently no-ops when
 * VAPID keys are not configured (local demo), prunes dead endpoints (410).
 * Generate keys with: npx web-push generate-vapid-keys
 */

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

export function isPushConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  try {
    const env = getEnv();
    if (!env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;

    webpush.setVapidDetails(
      env.VAPID_SUBJECT ?? "mailto:admin@example.com",
      env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY
    );

    await connectDb();
    const subs = await PushSubscription.find({ userId }).lean();
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
      } catch (err) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 410 || status === 404) {
          await PushSubscription.deleteOne({ _id: sub._id }).catch(() => undefined);
        }
      }
    }
  } catch {
    // Push is best-effort — never break the calling flow.
  }
}
