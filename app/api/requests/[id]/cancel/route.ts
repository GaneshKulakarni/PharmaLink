/**
 * POST /api/requests/:id/cancel — canonical cancel endpoint (PRD §19).
 * Delegates to the handler on the [id] route (also supports confirmed
 * reservations: cancels the order and releases the reservation).
 */
export { POST } from "../route";
