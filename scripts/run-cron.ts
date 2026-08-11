import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { disconnectDb } from "@/lib/db";
import { runMaintenance } from "@/lib/maintenance";

/**
 * CLI entry point for the scheduled maintenance pass.
 *
 * Runs the same three sweeps as the /api/cron/maintenance route:
 *   1. expire stale broadcasting requests
 *   2. expire stale awaiting_pickup orders (no-show)
 *   3. escalation sweep (auto-expand radius, combined-pickup hints)
 *
 * Idempotent — safe to run on a tight schedule (every minute in dev,
 * every 5 minutes in prod via Vercel Cron).
 *
 * Run: npm run cron
 */

async function main() {
  const startedAt = Date.now();
  const summary = await runMaintenance();
  const elapsedMs = Date.now() - startedAt;
  // eslint-disable-next-line no-console
  console.log("[cron] maintenance pass complete", {
    elapsedMs,
    expiredRequests: summary.staleRequests.expired,
    expiredOrders: summary.staleOrders.expiredOrders,
    radiusExpansions: summary.escalation.expanded,
    combinedHints: summary.escalation.combinedHints,
  });
}

main()
  .catch((error) => {
    console.error("[cron] maintenance failed:", error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
