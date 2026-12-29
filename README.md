<div align="center">
  <h1 align="center">WunkatHomes v2</h1>
  <p align="center">
    <strong>Full-stack property management, tenancy lifecycle, payment, and Tuya IoT smart-lock platform built with Next.js 16.</strong>
  </p>
  <p align="center">
    <img src="https://img.shields.io/badge/Next.js-16.2-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/MongoDB-Mongoose-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Upstash_Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Upstash Redis" />
    <img src="https://img.shields.io/badge/Paystack-09A5DB?style=for-the-badge&logo=paystack&logoColor=white" alt="Paystack" />
  </p>
</div>

---

## Overview

**WunkatHomes v2** is an end-to-end property rental, sales, and smart-building management platform built on the Next.js App Router. It manages the entire lifecycle from public property discovery and tour booking to tenancy agreement signing, payment verification, in-person Ghana Card KYC onboarding, automated Tuya smart-lock PIN provisioning, lease renewals, and move-out/lockout enforcement.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js `16.2.4` (App Router), React `19.2`, TypeScript, Tailwind CSS v4, shadcn/ui, Radix UI, Framer Motion, Recharts, Lucide & Hugeicons |
| **Database & ODM** | MongoDB + Mongoose (`src/models/*`, `src/config/DbConnect.ts`) |
| **Auth & Security** | Edge JWT (`jose`) HTTP-only cookies, 2FA OTP (`input-otp`), 30-minute sliding Admin/Manager sessions (`src/proxy.ts`, `src/lib/session.ts`), Upstash Redis rate limiting (`@upstash/ratelimit`) |
| **Payments** | Paystack (`react-paystack` + `/api/webhooks/paystack`) & Manual Bank Transfer / Mobile Money with WhatsApp receipt verification |
| **Smart Locks & IoT** | Tuya IoT Core OpenAPI with dual-account routing (`src/lib/tuya.ts`), Tuya webhooks (`/api/webhooks/tuya`), Pusher real-time telemetry (`pusher`, `pusher-js`) |
| **Documents & Media** | `@react-pdf/renderer` (Tenancy Agreements & Receipts), Cloudinary (`cloudinary`) for property media and tenant face photos |
| **Email & Maps** | Resend (`resend`) + React Email (`src/components/email/*`), MapTiler SDK & Leaflet (`@maptiler/sdk`, `react-leaflet`) |

---

## End-to-End Platform Flows

### 1. Public Discovery & Account Access
1. **Browse & Filter**: Visitors explore listings at `/`, `/explore`, `/properties`, and `/properties/[slug]`, view interactive MapTiler/Leaflet locations, check amenities, and book in-person property tours.
2. **Authentication**: Users register (`/signup`) or sign in (`/login`) with email/password. Admin and Manager accounts support 2FA email OTP verification and an idle `SessionTimeoutModal` (30-minute sliding window, warning 2 minutes before expiry).
3. **Edge Proxy (`src/proxy.ts`)**: Applies Upstash Redis rate limiting, CSP & security headers, role-based route protection (`/user/*`, `/checkout/*`, `/admin/*`), and sliding JWT renewal for `Admin` and `Manager` roles.

### 2. Booking, Tenancy Agreement & Checkout Flow
1. **Dynamic Pricing & Security Deposit**:
   - Properties support either **auto-calculated** security deposits (`2 × basePrice` — 2 months for standard rentals, 2 days for furnished short-lets) or a **manual custom deposit** configured by Admin on create/edit (`src/lib/lease-utils.ts`).
2. **WUNKAT ENTERPRISE Tenancy Agreement (`src/lib/tenancy-agreement.ts`)**:
   - Dynamically populates landlord (`WUNKAT ENTERPRISE`), tenant legal name, property/unit, start/end dates, monthly & total rent, and security deposit.
   - Conditionally includes **Electronic Door Lock & Room Access** clauses (`6.2`–`6.7`: entry PIN confidentiality, 7-day grace period, automatic access revocation, and anti-tampering) only when `listing.smartLock.hasSmartLock` is enabled.
   - Rendered consistently in Checkout, `/user/sign-lease`, Document Vault (`/user/lease-document/[id]`), and downloadable PDFs (`@react-pdf/renderer`).
3. **Reservation & Double-Booking Guard (`src/actions/user/payment.action.ts`)**:
   - Supports **Paystack** (card/MoMo) and **Manual Bank/MoMo Transfer** (`WNK-XXXXXX` reference + WhatsApp receipt forwarding).
   - Blocks suspended or KYC-rejected users.
   - Uses an atomic `Listing.findOneAndUpdate({ _id, status: "Available" }, { $set: { status: "Pending" } })` inside a MongoDB transaction to prevent concurrent double-booking, while allowing the same user to resume their own existing `Pending` reservation.

### 3. Admin Payment Confirmation & Tenant Onboarding
1. **Verification Desk (`/admin/manage/tenants` & `/admin/manage/tenants/[id]/onboarding`)**:
   - Admin reviews pending reservations, confirms the received bank/MoMo amount, verifies the tenant's physical **Ghana Card** in person (storing ID number + Cloudinary face photo), and executes `verifyAndOnboardTenantAction` (`src/actions/admin/tenant.action.ts`).
2. **On Approval**:
   - Marks `User.kycStatus = "Verified"`, `Transaction.status = "Success"`, `Lease.status = "Active"`, and `Listing.status = "Rented"`.
   - Looks up the room's `SmartLock` (`listingId` first, then property-level fallback), generates a personal door PIN via Tuya (`resetTenantPinAction`), and emails `LeaseActivationEmail`.
   - If the smart lock is offline or unassigned, returns a `pinSyncFailed` warning so the admin can retry PIN setup.
3. **On Rejection (`rejectTenantOnboardingAction`)**:
   - Cancels the `Lease` (`status = "Cancelled"`, records `rejectionReason`) and releases the `Listing` back to `"Available"`.
   - Marks unpaid `Pending` transactions as `"Failed"`, or marks already-paid transactions as `"Refund_Pending"`.
   - Sends a cancellation/refund email and displays a clear **Booking Application Cancelled / Verification Declined** screen (with any `Refund Pending` notice) on `/user/dashboard`.

### 4. Active Tenant Dashboard & Smart Lock Controls
- **Dashboard (`/user/dashboard`)**:
  - Displays lease timeline, days remaining, friendly expiry/grace-period alerts, and **Door PIN & Room Access** controls.
  - **Remote Unlock & Guest Passes (`src/actions/user/smartlock.action.ts`)**: Tenants with active, started leases can remotely unlock their door or generate up to 5 time-limited guest PINs (max 48 hours, bounded by `lease.endDate`).
  - **Renewals & Move-Out**: Tenants can renew via Paystack or manual transfer (`RNW-` reference confirmed by Admin via `confirmManualRenewalAction` in `/admin/manage/transactions`), or submit a **Notice to Vacate**.
- **Other User Portals**: `/user/transactions`, `/user/maintenance`, `/user/saved`, `/user/history`, `/user/support`, `/user/settings`.

### 5. Admin & Operations Portals
- **`/admin/overview`**: Portfolio KPIs, revenue charts, occupancy stats, and actionable alert banners (urgent maintenance, pending approvals, bank transfers, today's tours, offline locks).
- **`/admin/properties` (`create`, `[slug]`, `[slug]/edit`)**: Full asset & room management with Cloudinary uploads, MapTiler coordinates, smart-lock pairing, and auto/manual security deposit configuration.
- **`/admin/smartlocks`**: Tuya Cloud fleet sync, live Pusher status monitoring, remote unlock, temporary vendor PINs, audit logs, and single-lock delete / clear-all with property-impact warnings.
- **`/admin/manage/*`**:
  - `tenants` (directory, onboarding, edit, move-out)
  - `transactions` (filtering, receipt PDFs, manual lease renewal confirmation)
  - `access-control` & `access-logs` (manual lockouts, PIN overrides, audit trail)
  - `maintenance`, `cleaning`, `tours`, `inquiries`, `team` (staff invitations), and `/admin/settings`.

### 6. Automated Cron & Webhook Pipelines
- **`GET /api/cron/check-subscriptions`** (protected by `CRON_SECRET_KEY`):
  - Sends milestone reminders at **50%**, **75%**, **90%**, and **100% (`expired`)** of the lease term.
  - Starts a **7-day grace period** on expiry, then performs hard lockout (`Lease.status = "Expired"`, deletes temporary Tuya PINs, logs `SYSTEM_LOCKOUT`) once 7 days have elapsed.
  - Automatically expires unpaid `Pending_Verification` reservations older than **48 hours** (marks transactions `"Abandoned"` and releases listings back to `"Available"`).
- **`/api/webhooks/paystack` & `/api/webhooks/tuya`**: Processes Paystack payment events and real-time Tuya lock telemetry/alarms into MongoDB and Pusher.

---

## Dual-Account Tuya Architecture (`src/lib/tuya.ts`)

Tuya's free IoT Core plan limits each developer account to **10 controllable devices**. To manage 15+ smart locks without enterprise cloud fees, `src/lib/tuya.ts` implements **dual-account routing**:
- Configures `Account 1` (`TUYA_ACCESS_ID_1`, `TUYA_ACCESS_SECRET_1`, `TUYA_ADMIN_UID_1`) and `Account 2` (`TUYA_ACCESS_ID_2`, etc.).
- Aggregates devices from all configured accounts during `syncLocksFromCloud()`.
- Automatically probes and caches which account owns a given `deviceId` (`findAccountForDevice`) for PIN creation, deletion, and remote unlock commands.

---

## Project Structure

```text
src/
├── actions/
│   ├── admin/          # dashboard, invitation, maintenance, onboarding, settings, smartlock, tenant
│   ├── public/         # public property search
│   ├── shared/         # shared property fetching
│   └── user/           # auth, cleaning, lease, listing, maintenance, payment, profile, property, review, saved, smartlock, tour, verification
├── app/
│   ├── (auth)/         # login, signup, forgot-password, reset-password, accept-invite
│   ├── (platform)/     # public pages, checkout, checkout/success, checkout/renew, user/*
│   ├── admin/          # overview, properties/*, smartlocks, settings, manage/*
│   └── api/            # auth/logout, cron/check-subscriptions, tuya/health, webhooks/paystack, webhooks/tuya
├── components/
│   ├── admin/          # SessionTimeoutModal, smartlock-manager, smartlock-manage-dialog
│   ├── email/          # React Email templates (first-name personalized)
│   ├── pdf/            # @react-pdf/renderer tenancy agreement & transaction receipt
│   └── ui/             # shadcn/ui & Radix primitives
├── config/             # DbConnect.ts
├── lib/                # tuya.ts, tenancy-agreement.ts, lease-utils.ts, session.ts, resend.ts, cloudinary.ts, pusher-*, rate-limiting.ts
├── models/             # user, property, listing, lease, transaction, smartlock, accesslog, maintenance, cleaning, tour, inquiry, invitation, review, saved, settings
├── services/           # tenant.service.ts, accesslog.service.ts
└── proxy.ts            # Edge rate limiting, CSP headers, RBAC, sliding admin sessions
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials (MongoDB, JWT secret, Cloudinary, MapTiler, Resend, Upstash Redis, Paystack, Cron secret, Tuya Accounts 1 & 2, and Pusher):
```bash
cp .env.example .env
```

### 3. Run Development Server
```bash
npm run dev
```

### Useful Scripts (`package.json`)
| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` / `npm start` | Build and start production server |
| `npm run lint` | Run ESLint |
| `npm run email` | Preview React Email templates (`src/components/email`) |
| `npm run seed` / `npm run seed:destroy` | Seed or wipe database records (`scripts/seed.ts`) |
| `npm run admin` | Run admin utility script (`scripts/admin.ts`) |
| `npm run reset` | Reset default state (`scripts/reset-default.ts`) |
| `npm run demo:movein` / `demo:50` / `demo:75` / `demo:90` / `demo:expire` | Trigger demo lease lifecycle milestones (`scripts/trigger-demo.ts`) |
