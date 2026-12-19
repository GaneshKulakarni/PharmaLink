import { z } from "zod";

/**
 * Request/response validation schemas. Every API route validates input with
 * these before touching the database — fail fast, fail with a clear message.
 */

/** Indian mobile numbers: 10 digits, starting 6–9 (used for pharmacy contact/SMS). */
export const phoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number");

/** Standard email validation (trimmed & lowercased). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(254, "Email address is too long");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(120, "Name must be at most 120 characters");

export const roleSchema = z.enum(["patient", "pharmacy", "admin"]);

export const otpSchema = z
  .string()
  .regex(/^\d{6}$/, "Enter a 6-digit verification code");

/** Sign-in with name + email + OTP. A new email address creates the account. */
export const loginSchema = z.object({
  name: z.string().trim().max(120).optional(),
  email: emailSchema,
  role: roleSchema.default("patient"),
  otp: z.string().regex(/^\d{6}$/),
});

/**
 * Uploaded-file reference. Our own uploads are served from the protected
 * `/api/files/...` route (private storage) and legacy demo uploads from
 * `/uploads/...`; absolute http(s) URLs are also accepted for externally
 * hosted documents. Plain relative paths outside these prefixes are not.
 */
export const uploadedFileUrlSchema = z
  .string()
  .min(1)
  .max(1000)
  .refine(
    (v) =>
      v.startsWith("/api/files/") ||
      v.startsWith("/uploads/") ||
      /^https?:\/\/[^\s]+$/.test(v),
    "Invalid file URL."
  );

export const medicineSearchSchema = z.object({
  q: z.string().trim().min(1, "Query is required").max(100),
});

export const requestItemSchema = z.object({
  medicineId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid medicine id"),
  name: nameSchema,
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
});

/** GeoJSON-compatible coordinate pair. */
export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const createRequestSchema = z.object({
  items: z
    .array(requestItemSchema)
    .min(1, "Add at least one medicine")
    .max(25, "Too many items in one request"),
  radiusKm: z.number().min(1).max(10),
  pickupBy: z.string().datetime({ offset: true }),
  location: locationSchema,
  prescriptionUrls: z.array(uploadedFileUrlSchema).max(5).default([]),
});
