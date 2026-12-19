/**
 * PharmaLink — application-wide constants.
 *
 * The PRD mandates that the product name lives in exactly ONE place and
 * everything downstream references this constant. If the name ever changes
 * again, edit `APP_NAME` (and `APP_TAGLINE` if needed) here and nothing else.
 */
export const APP_NAME = "PharmaLink";
export const APP_TAGLINE =
  "Find your medicines at the nearest pharmacy — in real time.";

export const APP_DESCRIPTION =
  "PharmaLink broadcasts your medicine list to every pharmacy around you at once, " +
  "gets live availability confirmations back, and reserves your pickup — no more " +
  "store-hopping, no more phone tag.";

/** Valid pickup deadline increments, in minutes, for the request wizard. */
export const PICKUP_DEADLINE_MINUTES = [60, 120, 180, 360] as const;

/** Radius options (km) offered by the request wizard's slider. */
export const RADIUS_OPTIONS_KM = [1, 2, 5] as const;
export const DEFAULT_RADIUS_KM = 2 as const;

/** Maximum concurrently active requests per patient (anti-spam guard, PRD §5 #12). */
export const MAX_ACTIVE_REQUESTS_PER_PATIENT = 5 as const;

/** Maximum items per request, defensive ceiling against absurd payloads. */
export const MAX_ITEMS_PER_REQUEST = 25 as const;
export const MAX_QUANTITY_PER_ITEM = 100 as const;

/** Session persistence: keep users signed in across revisits within 2 hours (rolling). */
export const SESSION_MAX_AGE_SECONDS = 2 * 60 * 60; // 2 hours
export const SESSION_UPDATE_AGE_SECONDS = 15 * 60; // refresh expiry every 15 min of activity

/** OTP settings. */
export const OTP_LENGTH = 6 as const;
export const OTP_TTL_MINUTES = 10 as const;
export const OTP_MAX_ATTEMPTS = 5 as const;
/** Hard cap of OTP sends per phone number per rolling hour. */
export const OTP_SEND_RATE_LIMIT = 5 as const;

/** Pickup code shown to the patient and verified by the pharmacy. */
export const PICKUP_CODE_LENGTH = 5 as const;

/** Auto-escalation thresholds (PRD §4.3). */
export const ESCALATION_EXPAND_AT_FRACTION = 0.5 as const;
export const COMBINED_SUGGEST_AT_FRACTION = 0.8 as const;
export const BACKGROUND_LISTEN_WINDOW_HOURS = 2 as const;

/** Grace period after pickup deadline before a confirmed order auto-expires. */
export const NO_SHOW_GRACE_HOURS = 2 as const;

/** Request statuses (PRD §8). */
export const REQUEST_STATUSES = [
  "broadcasting",
  "matched",
  "confirmed",
  "fulfilled",
  "expired",
  "cancelled",
] as const;

/** Response statuses (PRD §8). */
export const RESPONSE_STATUSES = [
  "pending",
  "sent",
  "confirmed",
  "released",
  "expired",
] as const;

/** Order statuses (PRD §8). */
export const ORDER_STATUSES = [
  "awaiting_pickup",
  "fulfilled",
  "no_show",
  "mismatched",
  "cancelled",
] as const;

/** Availability freshness window (PRD §10.1): confirmations older than this are flagged stale. */
export const AVAILABILITY_FRESH_MINUTES = 30 as const;

/** User roles (PRD §8). */
export const USER_ROLES = ["patient", "pharmacy", "admin"] as const;

/** Schedule classes (PRD §8). */
export const SCHEDULE_CLASSES = ["H", "H1", "X", "OTC"] as const;

/** Medicine search result limit for the autocomplete endpoint. */
export const MEDICINE_SEARCH_LIMIT = 10 as const;

/** GeoJSON helpers: max radius we will ever broadcast to, km. */
export const MAX_BROADCAST_RADIUS_KM = 10 as const;
