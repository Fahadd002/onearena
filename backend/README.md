# TurfBook Backend (NestJS)

Express API migrated to NestJS. Same routes, auth, and database behavior — frontend needs no changes.

## What to install

```bash
cd backend
npm install
```

Main packages:

| Package | Purpose |
|---------|---------|
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` | NestJS framework |
| `better-auth` | Auth sessions / OAuth / OTP |
| `@prisma/client`, `@prisma/adapter-pg`, `pg` | Database |
| `jsonwebtoken`, `cookie-parser`, `cors`, `ejs`, `nodemailer` | JWT cookies, CORS, email templates |

Also ensure `.env` exists (same variables as before: `DATABASE_URL`, `PORT`, `BETTER_AUTH_*`, JWT secrets, SMTP, Google OAuth, etc.).

`API_PREFIX=api/v1` configures the Nest controller path prefix. If changing it,
also update the frontend API base URLs, reverse proxy routing, and any external
clients or webhook URLs. The separate better-auth `/api/auth` mount is unchanged.

### Rate limiting and proxy

Rate limits use in-memory counters and need no additional database. Counters
reset on restart and are not shared across backend workers, so they cannot
enforce a global limit when running multiple instances.

The backend trusts one reverse-proxy hop. Block direct access to the backend and
configure that proxy to replace untrusted forwarding headers with the real
client address. Next.js server-side requests can still share the Next.js server's
IP; deploy and configure the trusted proxy chain accordingly instead of trusting
arbitrary client-supplied headers.

The general API limit is 100 requests per IP per 15 minutes; failed login attempts
are limited to five per IP per 15 minutes, and subscription checkout and refund
initiation share a limit of 10 per IP per hour. Payment callbacks are not subject
to the checkout-specific limit, but remain subject to the general API limit.
429 responses include `Retry-After` and the standard response envelope.

## Setup & run

```bash
npm run db:generate   # generate Prisma client
npm run db:migrate    # apply migrations (if needed)
npm run start:dev     # development (watch)
# or
npm run build && npm start
```

Server: `http://localhost:5000` (or your `PORT`).

`npm run seed` skips location seeding with a warning if
`src/data/bangladesh-locations/bd_locations.json` is missing, leaving existing
locations unchanged. If the file exists, the location seed deletes and recreates
location records. The seed also resets the seeded accounts' passwords; use it
only against an appropriate database.

## How it works

```
Request
  → CORS + cookies
  → /api/auth/*        → better-auth (mounted on Express)
  → /api/v1/auth/*     → Nest AuthController → AuthService
  → CheckAuthGuard     → session cookie + JWT + roles (protected routes)
  → GlobalExceptionFilter → same error JSON shape as before
```

### Structure (important parts)

- `src/main.ts` — bootstrap: CORS, EJS, better-auth, body parsers, filters
- `src/app.module.ts` — root module
- `src/app/modules/auth/` — Auth controller, service, module
- `src/common/guards/` — `CheckAuthGuard` (was Express `checkAuth`)
- `src/common/filters/` — global error handler
- `src/app/lib/auth.ts` — better-auth config (unchanged logic)
- `src/shared/prisma.ts` — Prisma + Postgres pool
- `prisma/` — schema & migrations

### API (unchanged)

| Method | Path |
|--------|------|
| GET | `/` |
| * | `/api/auth/*` |
| POST | `/api/v1/auth/register` |
| POST | `/api/v1/auth/login` |
| POST | `/api/v1/auth/refresh-token` |
| GET | `/api/v1/auth/me` |
| POST | `/api/v1/auth/change-password` |
| POST | `/api/v1/auth/logout` |
| POST | `/api/v1/auth/verify-email` |
| POST | `/api/v1/auth/forget-password` |
| POST | `/api/v1/auth/reset-password` |
| GET | `/api/v1/auth/login/google` |
| GET | `/api/v1/auth/google/success` |
| GET | `/api/v1/auth/oauth/error` |

Auth uses dual cookies: `better-auth.session_token` + `accessToken` / `refreshToken`.

### Dashboard analytics

The role-protected analytics endpoints are `/admin/dashboard/analytics` for
super admins, `/owner/dashboard/analytics` for admins, `/manager/dashboard/analytics`
for managers, and `/dashboard/analytics` for users, under the configured API prefix.
They report bookings created in the last 12 calendar months and all-time booking
statuses. Manager booking data is limited to assigned turfs with
`BOOKING_MANAGE` permission; user data is limited to the current user.

Platform, owner, and manager collection series sum successful payment amounts
by payment date, before refunds and excluding gateway charges. Refunded payments
remain included in the original collection period. User analytics do not include
payment details. Calendar months use the backend server's local timezone.

### Offer eligibility and details

Offer create and update requests use one `eligibility` object, for example
`{ "type": "MINIMUM_BOOKINGS", "minimumBookings": 10 }`. Offer responses also
return a single eligibility object. Each offer has one `benefitType` and its
non-discount fields directly on the offer. Discount type and value are stored
on each offer detail with its turf or subscription price target. Create and
update accept a `details` array with per-target `discountType` and
`discountValue`; the existing top-level discount fields remain supported for
clients assigning the same discount to their targets. Free-booking offers use
offer details to select eligible turfs without discount fields. Super-admin
free-booking offers must select turfs; owners may select their own turfs or use
all of their turfs. Gift and free-subscription offers have no offer details.
Booking milestone progress counts confirmed, fully paid bookings without
approved or processed refunds by the earliest slot's calendar month in that turf's timezone.
Each month's earned free slots carry forward and can be redeemed at checkout
(`freeSlotsToUse`); a processed refund or cancellation restores them.
Existing invoice snapshots retain their historical `benefitValue`.
The maximum-discount field is no longer supported: percentage discounts are not
subject to a separate cap, although discounts cannot exceed the subtotal. Removing
the database column discards existing cap values.

The rules documented on the offer schema are enforced by the API for booking offers
(coupons/discounts and free-slot rewards), gift fulfillment, and subscription offers.
Free-subscription offer resolution and duration math are covered by `npm test`
(mocked DB); live database and payment gateway verification is still manual.

### Booking offers, free-slot rewards, and gift fulfillment

- Free-slot milestone rewards are tracked in `OfferReward`: a reward is
  created only after the booking reaches `CONFIRMED`, and earning is calculated
  from confirmed `BookingSlot` rows in that month's calendar. Cancellation,
  rejection, or cron expiration removes/cancels the ledger record. One booking
  may contribute multiple slots; 3 + 2 + 5 slots across separate bookings earns
  the same milestone as one booking with 10 slots.
- Gifts use `InvoiceOffer` as their snapshot and lifecycle:
  `APPLIED` is claimable only after the booking is `CONFIRMED` and the invoice
  is fully paid, `REDEEMED` is pending fulfillment, `fulfilledAt` means fulfilled,
  and `CANCELLED` means cancelled. Admin fulfillment and claim cancellation
  are separate operations.

- Booking checkout accepts an optional `couponCode` (DISCOUNT or GIFT booking offer) or
  `freeSlotsToUse` (pooled earned slots, 1 slot = 1 booking slot free), never both. The
  discount is priced inside the booking transaction and recorded as an `InvoiceOffer`
  (`APPLIED`), redeemed when the invoice is fully paid, and cancelled on cancellation or a
  processed refund. `POST /offers/validate-booking` previews a code.
- Free-slot balance is `earned - reserved/redeemed` and is returned by `GET /users/me/offers`.
- Gifts are managed on `InvoiceOffer` (no separate table): `GET /users/me/gifts`,
  `POST /users/me/gifts/:id/claim`, `POST /users/me/gifts/:id/cancel`,
  `POST /admin/gifts/:id/fulfill`, `POST /admin/gifts/:id/cancel`. `fulfilledAt` marks a
  fulfilled gift.

#### Dashboard offer rules

- Subscription offers target `OWNER`; booking offers target `USER`.
- Subscription eligibility is `FIRST_SUBSCRIPTION` or
  `MINIMUM_MONTHS_SUBSCRIPTION`. Booking eligibility is `ALL_USERS`,
  `FIRST_BOOKING`, or `MINIMUM_BOOKINGS`.
- Booking offers may optionally set `couponApplicableDateFrom` and
  `couponApplicableDateTo`; subscription offers do not set these dates. When
  both dates are set, the end date cannot precede the start date.
- `MINIMUM_MONTHS_SUBSCRIPTION` requires `minimumFixedPeriod`:
  `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, or `YEARLY`. The selected subscription
  purchase period must be at least that long when validating a subscription
  discount. `MINIMUM_BOOKINGS` requires a positive integer `minimumBookings`.
  Other eligibility types do not set these thresholds.
- For subscription discounts, the dashboard shows and saves only plan prices
  meeting the minimum period. Enabling the shared discount value selects all
  eligible plans; turning it off keeps those selections.
- A `DISCOUNT` requires a discount type and positive value. The dashboard
  requires a subscription price for a subscription discount or at least one
  turf for a booking discount; each target stores its own discount type and
  value in an offer detail. Free-booking offers can target turfs without a discount.
- Each offer has one benefit: a gift requires a name and quantity and uses the
  offer's description and card image; free booking
  requires `freeSlotQuantity` and `MINIMUM_BOOKINGS`; free subscription requires
  free months and a subscription offer. The API also disallows gifts with
  `FIRST_SUBSCRIPTION`. Benefit-specific fields are only set for that benefit.

These are enforced by the super-admin dashboard when saving a complete offer.
Other API clients must follow the same rules for eligibility thresholds and
discount targets.
The free-booking field was renamed from `freeSlotBooking` to `freeSlotQuantity`
in requests, responses, and invoice snapshots; API clients must use the new name.
The minimum subscription field is now `minimumFixedPeriod` in requests and
responses, replacing `minimumSubscriptionMonths`. The conversion migration maps
1, 3, 6, and 12 months exactly; it stops on other values or conflicting existing
periods so those offers can be corrected before deployment.

### Subscription invoice emails

When a subscription invoice is created or a super-admin records a payment, the owner receives
an updated invoice email after the transaction commits. Fully paid subscriptions include the
confirmed activation dates. The email includes a PDF attachment when the managed browser is available;
otherwise the invoice details are sent in the email body and the PDF failure is logged.
SMTP configuration and an owner email address are required for delivery.

Super admins can view all subscription logs at `GET /api/v1/subscription-logs`
(supports `search`, `page`, and `limit`). Owners can view their complete log history at
`GET /api/v1/subscription/history`. Super admins and the invoice's owner can preview
a subscription PDF at `GET /api/v1/subscription-invoices/:id/download`, including
when the owner's subscription has expired. Logs without an invoice remain visible. Historical plan names are
not stored on subscription logs; PDF previews mark the plan as not recorded rather
than displaying the owner's current plan as a historical fact.

### SSLCommerz subscription checkout

Eligible free-subscription offers add their free months to a paid subscription.
For a first-subscription offer, the owner can instead activate only the free
months without payment; minimum-period offers require a paid checkout. Offer
uses are reserved during pending gateway payments and redeemed after verified
settlement. Late settlements that exceed a usage limit require manual review.

Set `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and
`SSLCOMMERZ_IS_LIVE` in the backend environment. Set
`SSLCOMMERZ_CALLBACK_BASE_URL` to the public HTTPS API base, for example
`https://www.turfbook.com.bd/api/v1`, and set `FRONTEND_URL` to the frontend
origin. For local sandbox testing, the callback base must be an HTTPS tunnel to
the local backend with the same API prefix. Do not put credentials in the frontend.
The optional IP allowlist is `SSLCOMMERZ_IPN_ALLOW_LIST` (not `SSLCOMMERS_*`);
configure the proxy to report the actual SSLCommerz source address when using it.

The owner-profile subscription page uses SSLCommerz for paid plans. The gateway
notification or browser return is validated against SSLCommerz before activation;
high-risk transactions remain unactivated for review. A failed return verification
shows a pending message and can still be resolved by a subsequent notification.
Only one gateway checkout can be pending per owner. A signed cancellation or failure
notification releases it; if the gateway cannot be reached or a notification is
missing, reconcile the transaction before permitting another checkout.
If checkout initialization has an uncertain network outcome, its payment stays
pending and the reconciliation job checks SSLCommerz before resolving it.
SSLCommerz payments are recorded using `SSL_COMMERZ` with an `sslcommerz:` reference.
`SSLCOMMERZ_CONVENIENCE_FEE_PERCENTAGE` configures the optional payment-charge
percentage and defaults to `2.5`. Subscription plans can disable that charge per
billing period. The charge is stored on both the payment and invoice as
`paymentCharge`; SSLCommerz's API still receives its required `convenience_fee`
parameter.
The transaction stores core gateway and settlement details; the schema migration
archives removed fields in `rawResponse.legacyFields` and the previous gateway
response in `rawResponse.previousResponse`.

### PDF browser setup

Puppeteer downloads a compatible Chrome into `backend/.cache/puppeteer` during
`npm install` or `npm ci`; a system Chrome installation and browser-path environment
variables are not required. Run the install on the production server with lifecycle
scripts enabled, then build and restart the PM2 backend with its working directory
set to `backend`. The PM2 account must have read and execute access to the cache.
Remove any obsolete `PUPPETEER_EXECUTABLE_PATH` or `PUPPETEER_CACHE_DIR` override
from the backend environment if using the managed browser.
If the browser download was skipped, run `npx puppeteer browsers install chrome`
from `backend`. Browser installation requires network access and enough disk space.

### Customer receivables statement

The owner user ledger searches exact customer names (case-insensitive) or phone
numbers, including booking phone numbers, for customers with bookings at the owner's turfs. It
lists confirmed booking invoices as debits, succeeded booking payments as credits,
and processed refunds as debits. Totals and balances use decimal arithmetic; date
filters use UTC calendar days and opening balances include earlier transactions.
Managers are limited to turfs for which they have `SHOW_LEDGER` permission.
This is an operational statement, not an immutable or audited accounting ledger:
invoice dates can precede confirmation, statuses can be overwritten, and credit
notes or cancellation adjustments are not recorded or inferred. Subscription
invoices are excluded.
The report supports `groupByInvoice=true` to paginate invoices rather than entries.
Only transactions within the selected period appear in each group; an invoice
header can provide context for a payment when the invoice falls outside the period.
Running balances are calculated chronologically across all invoices before grouping,
so grouped rows can display non-monotonic balance dates.

## Quick test

```bash
curl http://localhost:5000/
curl http://localhost:5000/api/auth/ok
curl http://localhost:5000/api/v1/auth/me
```

Expect health `201`, better-auth `ok`, and `401` on `/me` without cookies.
