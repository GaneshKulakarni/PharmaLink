# PharmaLink

Real-time local medicine availability and counter-pickup reservation network connecting **patients**, **verified neighbourhood pharmacies**, and **platform administrators**. Patients broadcast a medicine list to nearby pharmacies at once, watch stock responses arrive in real time, and lock one store with a private pickup code — paying printed retail MRP at the counter.

---

## Implemented Features

### Patient Workflow
- **Email OTP Sign-In & 2-Hour Rolling Session:** Passwordless 6-digit email verification with persistent 2-hour sessions.
- **Multi-Item Medicine Request Wizard (`/dashboard/new`):** Searchable medicine catalog, per-item quantities, pickup deadline, broadcast radius (`1–10 km`), and conditional prescription upload (`JPG`, `JPEG`, `PNG`, `WebP`, `PDF`, max 5 MB, up to 5 files) stored privately.
- **5 km Virtual City Prototype + Real Map (`/dashboard/new`, `/dashboard/requests/[id]`):** Interactive 5 km SVG city populated with 14 seeded simulated pharmacies that auto-respond deterministically (`2.5s–10.5s`) for end-to-end testing, alongside a **Real Map** (`Leaflet` + OpenStreetMap locality/pincode geocoding) tab.
- **Live Matching & Optimistic Reservation:** Polls every 3s, ranks responding stores by fulfillment %, distance, and reliability score, and atomically locks one store with a private 5-digit pickup code while releasing other stores.
- **Availability Watches & Repeat Requests (`/dashboard`):** Watch out-of-stock medicine lists for restocks within your radius and re-broadcast past requests in one click (`?repeat=<requestId>`).
- **Order Controls & Notifications (`/notifications`):** In-app notification bell & feed, Web Push (VAPID, config-gated), transactional emails, patient cancellation, and counter mismatch reporting.

### Pharmacy Owner Workflow
- **Store Onboarding & Settings (`/pharmacy/registration`, `/pharmacy/settings`):** Interactive Virtual City / Real Map picker with automatic street-address fill from map coordinates, operating hours (including 24×7 toggle), and owner contact details. *(File uploads for signboard, drug license scan, and pharmacist certificate are currently disabled in the onboarding UI for prototype testing.)*
- **Verification Pipeline (`/pharmacy/verification`):** Automated field consistency checks, admin review status tracking, and document/field resubmission when more info is requested.
- **Saved Inventory (`/pharmacy/inventory`):** Adjust stock quantities (`−` / `+` or direct count), add new medicines directly to store stock, remove untracked items, and toggle in-stock pre-checks for incoming requests.
- **Incoming Queue & Rx Viewer (`/pharmacy`):** Live 4s queue with per-item availability toggles, partial-quantity support, countdown timers, and an authenticated modal viewer for patient-uploaded prescriptions (`Image` & `PDF`).
- **Active Pickups & Reliability Dashboard (`/pharmacy/orders`):** Pickup code verification, fulfill/mismatch/no-show actions, store cancellation, reliability score breakdown, and searchable order history.

### Admin Workflow (`/admin`)
- **Verification Queue:** Approve, re-verify, request more info, reject, or suspend pharmacies with full audit logs and transactional email notifications.
- **Network Analytics & Store Drill-Down:** Interactive status breakdown, fulfillment gauge, average response metrics, search/sort/pagination, and per-pharmacy order history modal.
- **Medicine Catalog Manager:** Add, edit, and manage medicines in the master catalog.
- **Email Delivery Status Bar:** Live provider check and admin test-email tool (`console`, Gmail `smtp`, or `resend`).

---

## Tech Stack

- **Framework:** Next.js 14 (App Router) + TypeScript + React 18
- **Styling:** Tailwind CSS v3 with light & dark botanical design tokens (`app/globals.css`)
- **Database:** MongoDB + Mongoose 8 (`2dsphere` geospatial indexes)
- **Auth:** NextAuth.js v4 (Credentials provider with Email OTP + optional dev `ADMIN_STATIC_OTP`)
- **Validation:** Zod
- **Email:** `nodemailer` (Gmail/custom SMTP) & Resend REST API
- **Maps:** Custom 5 km Virtual City SVG map + `leaflet` / `react-leaflet` + OpenStreetMap Nominatim proxy

---

## Getting Started

### Prerequisites
- Node.js 18+ and npm
- Running MongoDB instance (local `mongodb://localhost:27017/pharmalink` or MongoDB Atlas)

### Installation

```bash
npm install --legacy-peer-deps
```

*(Note: `--legacy-peer-deps` is required because `react-leaflet@5` declares a React 19 peer dependency while this project runs React 18.)*

### Environment Setup

Copy `.env.example` to `.env.local` and configure the required variables:

```bash
cp .env.example .env.local
```

Minimum required in `.env.local`:
- `MONGODB_URI` — MongoDB connection string
- `NEXTAUTH_SECRET` — random secret (`openssl rand -base64 32`)
- `NEXTAUTH_URL` — `http://localhost:3000` for local dev

Email delivery options (`EMAIL_PROVIDER`):
- `console` *(default)* — prints verification codes and email previews to the server terminal.
- `smtp` — sends real emails to any inbox using Gmail SMTP + a 16-character Google App Password (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`).
- `resend` — sends via Resend REST API (`RESEND_API_KEY`, `EMAIL_FROM`; requires a verified domain to email addresses other than your Resend account email).

Optional local demo setting:
- `ADMIN_STATIC_OTP` — 6-digit static passcode for existing `admin` accounts only (leave unset in production).

### Seed Data & Run

```bash
npm run db:seed        # Seed the master medicine catalog
npm run db:seed:demo   # Seed demo patient, admin, and 14 virtual-city pharmacies
npm run dev            # Start at http://localhost:3000
```

Seeded demo accounts (after `npm run db:seed:demo`):
- **Patient:** `patient.demo@pharmalink.local`
- **Admin:** `admin.demo@pharmalink.local` *(authenticates with `ADMIN_STATIC_OTP` when set in `.env.local`, otherwise via email OTP)*
- **Simulated Pharmacies:** `sim.01@pharmalink.local` – `sim.14@pharmalink.local`

---

## Project Structure

```text
app/                App Router pages (/dashboard, /pharmacy, /admin, /login, /notifications)
                    and /api/* route handlers
components/         UI components (admin, auth, notifications, patient, pharmacy, request, shared)
hooks/              Client hooks (theme, etc.)
lib/                Core services (auth, db, email, env, escalation, geospatial, maintenance,
                    matching, notifications, otp, pharmacy, push, rate-limit, reliability,
                    requests, reservation, simulator, sms, upload, validation,
                    verification-checks, virtual-city, watches)
models/             Mongoose schemas (AvailabilityWatch, Medicine, Notification, Order,
                    OtpVerification, Pharmacy, PushSubscription, Request, Response,
                    User, VerificationAudit)
public/             Static assets & service worker (sw.js)
scripts/            seed-medicines.ts, seed-demo.ts, run-cron.ts
types/              Shared TypeScript DTOs
middleware.ts       Role-based route protection (/pharmacy/*, /admin/*, /dashboard, /notifications)
private-uploads/    Gitignored local upload storage served only via /api/files/[...path]
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Serve production build |
| `npm run lint` | Run ESLint (`next lint`) |
| `npm run typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `npm run db:seed` | Seed / refresh the medicine master catalog |
| `npm run db:seed:demo` | Seed demo patient, admin, and 14 simulated virtual-city pharmacies |
| `npm run cron` | Run expiry, escalation, reliability, and watch maintenance once |

---

## Security Notes

- **OTP & Session Auth:** Email OTPs are `bcrypt`-hashed, single-use (atomic consume), 10-minute TTL, attempt-capped, and rate-limited. Admin accounts cannot self-register from `/login`. Roles are read from signed NextAuth JWTs and re-checked in every API route.
- **Private Uploads:** Prescription and verification files live in `private-uploads/` outside `public/` and are served only through `/api/files/[...path]` to the file owner, admins, or pharmacies that received the broadcast request.
- **Endpoint Guards:** Request creation, responses, and OTP sends are rate-limited; patients are capped at 5 concurrent live requests; cron routes and `/api/sms/inbound` check `CRON_SECRET` and `SMS_WEBHOOK_SECRET` when configured.

---

## Current Prototype Scope & Trade-offs

- **Onboarding File Uploads:** Signboard photo, drug license scan, and pharmacist certificate file inputs are disabled on `/pharmacy/registration` during prototype testing; automated consistency checks run on submitted text/date fields without OCR.
- **Realtime Updates:** Implemented with authenticated polling (3s patient matching, 4s pharmacy queue, 15s notifications) rather than WebSockets/Pusher.
- **Infrastructure Defaults:** Rate limiting is in-memory (single instance) and uploads are stored on local disk (`private-uploads/`) rather than Redis / cloud object storage (S3/R2).
- **Config-Gated Channels:** Web Push (`VAPID_*`) and SMS (`SMS_PROVIDER=msg91|twilio`) are wired in code and default to disabled/console until provider credentials are supplied.
- **Production Hardening:** Remove `ADMIN_STATIC_OTP`, verify a custom sending domain, and evaluate upgrading Next.js before public deployment.
