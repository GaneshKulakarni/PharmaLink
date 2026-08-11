import { NextRequest, NextResponse } from "next/server";
import { runEscalationSweep } from "@/lib/escalation";

/**
 * GET /api/cron/escalate
 *
 * Standalone escalation sweep (PRD §4.3). Useful during local dev when
 * you only want to test the radius-expansion / combined-hint logic
 * without running the full maintenance pass.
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
    const summary = await runEscalationSweep();
    return NextResponse.json({ data: summary });
  } catch (error) {
    console.error("[cron/escalate] failure", error);
    return NextResponse.json(
      { error: "Escalation run failed." },
      { status: 500 }
    );
  }
}

export const GET = handle;
export const POST = handle;
