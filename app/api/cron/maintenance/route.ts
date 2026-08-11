import { NextRequest, NextResponse } from "next/server";
import { runMaintenance } from "@/lib/maintenance";

/**
 * GET /api/cron/maintenance
 * POST /api/cron/maintenance
 *
 * Scheduled maintenance endpoint, intended to be called by Vercel Cron
 * (or `npm run cron` from a scheduler) every minute. Idempotent and
 * cheap — three small DB sweeps, no third-party APIs.
 *
 * Auth: requires `Authorization: Bearer <CRON_SECRET>` if CRON_SECRET
 * is configured. In local dev (no CRON_SECRET), the route is open so
 * the script can be exercised without ceremony.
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
    const summary = await runMaintenance();
    return NextResponse.json({ data: summary });
  } catch (error) {
    console.error("[cron/maintenance] failure", error);
    return NextResponse.json(
      { error: "Maintenance run failed." },
      { status: 500 }
    );
  }
}

export const GET = handle;
export const POST = handle;
