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

**All PRD phases (1–10) are implemented** — see the phase checklist in
[`PRD_extracted.txt`](./PRD_extracted.txt) §28 for the original plan:

| Phase | Status |
|---|---|
| 1 Foundation | ✅ Next.js/TS/Tailwind/Mongo, real phone OTP (hashed, expiring, rate-limited), roles + middleware |
| 2 Medicine + patient request | ✅ Catalog + search, multi-item request, radius/deadline, prescription gate with **private** uploads |
| 3 Pharmacy registration & verification | ✅ Documents, automated consistency checks (expiry, duplicates, identity flags), admin queue, audit log, re-verify, resubmission loop |
| 4 Pharmacy availability | ✅ Dashboard, saved inventory with pre-checks, item-level response incl. **partial quantities**, availability timestamp |
| 5 Realtime matching | ✅ Live updates (polling), weighted ranking, optimistic-lock reservation claim, radius escalation + split-pickup hint |
| 6 Reservation | ✅ Lock + release others, pickup code, fulfil/mismatch/no-show, expiry cron, patient cancel & mismatch report, pharmacy cancel |
| 7 Notifications | ✅ In-app centre (bell + page), Web Push (VAPID), SMS fallback + SMS reply parsing (`1/2/3`) |
| 8 Reliability + analytics | ✅ Reliability score/accuracy/response-time, admin pilot-metrics dashboard |
| 9 Maps + UX polish | ✅ Leaflet map picker, locality/pincode geocode search, directions links, availability freshness, reduced-motion |
| 10 Demo/pilot | ✅ `npm run db:seed:demo` — 6 verified pharmacies + patient + admin in Kukatpally |

**Config-gated integrations** (code complete, needs your keys in `.env.local`):
real SMS delivery (`SMS_PROVIDER=msg91|twilio`), Web Push (`npx web-push generate-vapid-keys`),
and OCR text extraction (needs an OCR provider — the §7.3 consistency checks run on submitted fields meanwhile).

## Getting started

```bash
npm install
cp .env.example .env.local   # fill MONGODB_URI + NEXTAUTH_SECRET
npm run db:seed              # seed the medicine master catalog
npm run dev                  # http://localhost:3000
```

In local dev (`SMS_PROVIDER=console`), OTPs are printed to the server console
(`[SMS:console] to +91…: Your PharmaLink verification code is …`) instead of
being sent via SMS — the full auth flow works without paid APIs. Seeded demo
accounts: patient `9999900000`, pharmacies `9999900001`–`9999900006`, admin
`9999900099` (run `npm run db:seed:demo` first). Admin accounts are never
self-registered from the login form — only seeded/provisioned out-of-band.

## Project layout

```
app/                App Router pages + /api/* route handlers (incl. notifications,
                    push, sms/inbound, geocode, files, admin/stats)
components/         UI components (request wizard, live matching, pharmacy,
                    notifications bell, shared)
lib/                db, auth, env, otp, sms, push, notifications, rate-limit,
                    constants, validation, matching, reservation, reliability,
                    escalation, maintenance, geospatial, verification-checks, upload
models/             Mongoose models (User, Pharmacy, Medicine, Request,
                    Response, Order, OtpVerification, Notification, PushSubscription,
                    VerificationAudit)
scripts/            seed-medicines.ts (catalog), seed-demo.ts (pilot seed), run-cron.ts
types/              shared DTO types (wire contracts, mirror the models)
middleware.ts       role-based route gate (/pharmacy/*, /admin/*, /dashboard, /notifications)
private-uploads/    prescription/document files (gitignored, served only via /api/files)
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | local dev server |
| `npm run build` / `npm run start` | production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript type-check (CI-friendly) |
| `npm run db:seed` | seed / refresh the medicine master catalog |
| `npm run db:seed:demo` | seed demo patient, admin + 6 verified pharmacies (Kukatpally) |
| `npm run cron` | run expiry/escalation/reliability maintenance once |

## Security notes

- OTPs are bcrypt-hashed, single-use (atomic consume), TTL-expired (10 min), attempt-capped and rate-limited per phone; new accounts can never self-register as admin.
- `NEXTAUTH_SECRET` signs the JWT; roles are read from the signed session, never client input. Every sensitive API re-checks the role server-side.
- Prescription/document uploads live in `private-uploads/` (outside `public/`) and are served only through the authenticated `/api/files/...` route: owner, admins, and (for prescriptions) pharmacies the request was broadcast to.
- Request creation, pharmacy responses and OTP sends are rate-limited; patients are capped at 5 concurrent live requests.
- Phone numbers are never shown to the opposite party; patients and pharmacies only see each other's public store/patient-facing data.
- The SMS inbound webhook (`/api/sms/inbound`) is guarded by `SMS_WEBHOOK_SECRET` when configured; cron routes by `CRON_SECRET`.

## Known trade-offs / future work

- **Next.js 14 pin:** `npm audit` reports high-severity advisories affecting
  Next.js `< 16.2.x` (self-hosted RSC DoS, image optimizer cache, etc.).
  Pinned to 14 per the PRD for a college project; upgrade to the latest
  Next.js **before any public deployment**. The upgrade path is contained —
  pages, routes, and models are isolated from framework internals.
- **In-memory rate limiter** — fine for a single warm instance; swap for a
  Redis-backed implementation (`lib/rate-limit-redis.ts`) when scaling.
- **Realtime** — implemented as authenticated polling (3s patient matching,
  4s pharmacy queue, 15s notifications). Works on any serverless host; swap
  for Pusher/Ably channels (same API payloads) if sub-second push is needed.
- **SMS delivery / Web Push** — code-complete; needs provider keys
  (`SMS_PROVIDER=msg91|twilio`, VAPID keys) in `.env.local`. With
  `SMS_PROVIDER=console` everything is logged to the server console for demos.
- **OCR extraction** — §7.3 automated checks run on submitted fields +
  document presence; true OCR text extraction needs an OCR provider key.

## Docs

- [`PRD-PharmaLink.md`](../PRD-PharmaLink.md) — full product requirements (schema, API design, realtime events, notifications strategy, build roadmap).
