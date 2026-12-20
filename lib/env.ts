import { z } from "zod";

/**
 * Validated environment accessor. Reading env vars directly (`process.env.X`)
 * elsewhere in the codebase is a code smell — this module fails fast with a
 * descriptive error at first access if a required value is missing, instead of
 * letting the app boot half-configured and break at runtime on first use.
 *
 * All values may be missing in local dev; they are provided via `.env.local`.
 */

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  NEXTAUTH_URL: z.string().url().optional(),
  NEXTAUTH_SECRET: z
    .string()
    .min(1, "NEXTAUTH_SECRET is required — generate one with `openssl rand -base64 32`"),

  // Email delivery (primary login OTP + transactional alerts).
  // "console" prints emails to the server terminal in local dev.
  // "smtp" sends real emails via Gmail SMTP (App Password, no domain needed).
  // "resend" sends via Resend REST API (requires RESEND_API_KEY + EMAIL_FROM).
  EMAIL_PROVIDER: z.enum(["smtp", "resend", "console"]).default("console"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),

  // Optional 6-digit static passcode for existing admin accounts ONLY (never
  // hardcoded in source — set in .env.local for demo/local testing; leave unset
  // in production to require email OTP for admins too).
  ADMIN_STATIC_OTP: z
    .string()
    .regex(/^\d{6}$/, "ADMIN_STATIC_OTP must be exactly 6 digits")
    .optional(),

  // OTP/SMS delivery (used for optional pharmacy SMS fallback notifications).
  SMS_PROVIDER: z.enum(["msg91", "twilio", "console"]).default("console"),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_SENDER_ID: z.string().default("PHARML"),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),
  MSG91_FLOW_ID: z.string().optional(),
  SMS_WEBHOOK_SECRET: z.string().optional(),
  UPLOAD_ROOT: z.string().optional(),

  // Google Maps (server-side geocoding only; key never exposed to the client).
  GOOGLE_MAPS_API_KEY: z.string().optional(),

  // Web Push (VAPID) — wired in Phase 5.
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().email().optional(),

  // Prescription image storage (Phase 2 / upload gate).
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  // Guard for cron-triggered maintenance routes.
  CRON_SECRET: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

function loadEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues
      .map((i) => `${i.path.join(".")} — ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${missing}`);
  }
  return parsed.data;
}

let cached: AppEnv | null = null;

/** Returns the validated environment. Cached after first access. */
export function getEnv(): AppEnv {
  if (!cached) cached = loadEnv();
  return cached;
}

/** True when OTPs should be printed to the console instead of sent via SMS. */
export function isConsoleSms(): boolean {
  return getEnv().SMS_PROVIDER === "console";
}
