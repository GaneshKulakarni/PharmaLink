# PharmaLink

Real-time local medicine availability & reservation platform — broadcast your
medicine list to every pharmacy around you at once, watch live availability
responses come in, and confirm one store for pickup. (Previously code-named
"MedNear" — see [`PRD-PharmaLink.md`](../PRD-PharmaLink.md) at the repo root.)

## Stack

- **Next.js 14 (App Router) + TypeScript** — server components for fast initial renders
- **Tailwind CSS** — design tokens defined once in `app/globals.css` (no raw hex in components)
- **MongoDB + Mongoose 8** — document-shaped data, native geospatial (`2dsphere`) radius queries
- **NextAuth.js v4** — phone + OTP (SMS) Credentials provider, role-gated middleware
- **Zod** — request validation at every API boundary

## Current status

**Phase 1 — Foundation (complete).** The PRD's roadmap (§17) is the build plan;
remaining phases (patient flow, pharmacy flow, realtime matching, notifications,
maps & polish, demo readiness) are documented there.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill MONGODB_URI + NEXTAUTH_SECRET
npm run db:seed              # seed the medicine master catalog
npm run dev                  # http://localhost:3000
```

In local dev (`SMS_PROVIDER=console`), OTPs are printed to the server console
instead of being sent via SMS — the full auth flow works without paid APIs.

## Project layout

```
app/                App Router pages + /api/* route handlers
components/         UI components (Phase 2+; currently minimal)
lib/                db, auth, env, otp, rate-limit, constants, validation
models/             Mongoose models (User, Pharmacy, Medicine, Request,
                    Response, Order, OtpVerification, Notification)
scripts/            seed-medicines.ts — idempotent master catalog seed
types/              shared DTO types (wire contracts, mirror the models)
middleware.ts       role-based route gate (/pharmacy/*, /admin/*)
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | local dev server |
| `npm run build` / `npm run start` | production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript type-check (CI-friendly) |
| `npm run db:seed` | seed / refresh the medicine master catalog |

## Security notes

- OTPs are bcrypt-hashed, single-use (atomic consume), TTL-expired, and rate-limited per phone.
- `NEXTAUTH_SECRET` signs the JWT; roles are read from the signed session, never client input.
- The Google Maps API key lives server-side only (proxied through `/api/geocode` in Phase 6).
- Prescription images must be stored in a private bucket with signed URLs (Phase 2).
- Phone numbers are never shown to the opposite party until an order is confirmed.

## Known trade-offs / future work

- **Next.js 14 pin:** `npm audit` reports high-severity advisories affecting
  Next.js `< 16.2.x` (self-hosted RSC DoS, image optimizer cache, etc.).
  Pinned to 14 per the PRD for a college project; upgrade to the latest
  Next.js **before any public deployment**. The upgrade path is contained —
  pages, routes, and models are isolated from framework internals.
- **In-memory rate limiter** — fine for a single warm instance; swap for a
  Redis-backed implementation (`lib/rate-limit-redis.ts`) when scaling.
- **Realtime (Phase 4)** — plan is Socket.io self-hosted or Pusher; Next.js
  serverless functions can't hold persistent sockets on most hosts.
- **SMS fallback with reply-parsing** for pharmacies that never open the app
  (PRD §5 #6) is Phase 5 scope.

## Docs

- [`PRD-PharmaLink.md`](../PRD-PharmaLink.md) — full product requirements (schema, API design, realtime events, notifications strategy, build roadmap).
