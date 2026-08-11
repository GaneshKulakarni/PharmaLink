import { NextRequest, NextResponse } from "next/server";
import {
  expireStaleOrders,
  expireStaleRequests,
} from "@/lib/maintenance";

/**
 * GET /api/cron/expire
 *
 * Standalone expiry pass. Useful for local dev — the full
 * /api/cron/maintenance calls this internally along with escalation.
 */
async function handle(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const header = req.headers.get("authorization") ?? "";
    if (header !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const [staleRequests, staleOrders] = await Promise.all([
      expireStaleRequests(),
      expireStaleOrders(),
    ]);
    return NextResponse.json({
      data: { staleRequests, staleOrders, ranAt: new Date().toISOString() },
    });
  } catch (error) {
    console.error("[cron/expire] failure", error);
    return NextResponse.json(
      { error: "Expiry run failed." },
      { status: 500 }
    );
  }
}

export const GET = handle;
export const POST = handle;
