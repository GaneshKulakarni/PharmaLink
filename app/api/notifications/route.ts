import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, serverError } from "@/lib/api";
import { connectDb } from "@/lib/db";
import { Notification } from "@/models/Notification";

const markReadSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
});

/**
 * GET  /api/notifications — my latest notifications + unread count.
 * POST /api/notifications { id? } — mark one (or all, when id omitted) read.
 */
export async function GET() {
  const { user, error } = await requireRole(["patient", "pharmacy", "admin"]);
  if (error) return error;
  try {
    await connectDb();
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: user.id }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ userId: user.id, read: false }),
    ]);
    return NextResponse.json({
      data: {
        unreadCount,
        notifications: notifications.map((n) => ({
          id: n._id.toString(),
          title: n.title,
          body: n.body,
          type: n.type,
          read: n.read,
          url: typeof n.metadata?.url === "string" ? n.metadata.url : null,
          createdAt: n.createdAt.toISOString(),
        })),
      },
    });
  } catch (err) {
    return serverError(err, "notifications/list");
  }
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireRole(["patient", "pharmacy", "admin"]);
  if (error) return error;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = markReadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid notification id." }, { status: 400 });
  }

  try {
    await connectDb();
    if (parsed.data.id) {
      await Notification.updateOne(
        { _id: parsed.data.id, userId: user.id },
        { $set: { read: true } }
      );
    } else {
      await Notification.updateMany(
        { userId: user.id, read: false },
        { $set: { read: true } }
      );
    }
    return NextResponse.json({ data: { ok: true } });
  } catch (err) {
    return serverError(err, "notifications/read");
  }
}
