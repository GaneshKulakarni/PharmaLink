import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { PushSubscription } from "@/models/PushSubscription";
import { isPushConfigured } from "@/lib/push";

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

/** GET exposes whether Web Push is configured + the public VAPID key. */
export async function GET() {
  return NextResponse.json({
    data: {
      configured: isPushConfigured(),
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
    },
  });
}

/** POST {endpoint, keys} — register this device for push (upsert by endpoint). */
export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["patient", "pharmacy", "admin"]);
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  }

  try {
    await connectDb();
    await PushSubscription.updateOne(
      { endpoint: parsed.data.endpoint },
      {
        $set: {
          userId: user.id,
          p256dh: parsed.data.keys.p256dh,
          auth: parsed.data.keys.auth,
        },
      },
      { upsert: true }
    );
    return NextResponse.json({ data: { ok: true } }, { status: 201 });
  } catch (err) {
    return serverError(err, "push/subscribe");
  }
}

/** DELETE {endpoint} — unregister a device. */
export async function DELETE(req: NextRequest) {
  const { user, error } = await requireRole(["patient", "pharmacy", "admin"]);
  if (error) return error;
  try {
    const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
    await connectDb();
    if (body.endpoint) {
      await PushSubscription.deleteOne({ endpoint: body.endpoint, userId: user.id });
    }
    return NextResponse.json({ data: { ok: true } });
  } catch (err) {
    return serverError(err, "push/unsubscribe");
  }
}
