# Iroko Supply Co. — online hardware store with Travella delivery and Paystack prepayment

A complete hardware storefront for Nigeria built with Next.js 16, React 19, TypeScript and Tailwind CSS v4. Deliveries are priced, booked and tracked through the [Travella Core delivery API](https://dev.travella.io), and customers can **pay before delivery with Paystack** or **pay on delivery**.

- **Storefront:** 25 products across power tools, hand tools, plumbing, electrical, safety and paint, with search, category filters, product pages and a slide-over cart.
- **Checkout:** contact + delivery form, live Travella quote with breakdown, quote expiry/invalidation, and two payment methods: Paystack prepayment or pay on delivery.
- **Prepayment:** Paystack transaction is initialized on the server, completed in Paystack Popup v2, then verified and matched for amount/currency before the Travella package is booked. If payment succeeds but delivery cannot be booked, a full refund is started automatically.
- **Pay on delivery:** the Travella package is booked immediately and the customer pays the rider on arrival.
- **Tracking:** every order page refreshes status and checkpoints live from Travella, with the last stored update as fallback. Look up orders by `IRK-XXXXXX` reference or `PKG-000` package code.
- **Webhooks:** signature-verified handlers for Travella `package.status_changed` and Paystack `charge.success`.

Current mode in this workspace's environment file: **Travella live** (`TRAVELLA_MODE=live` with a generated live key), **Paystack test** (`PAYSTACK_SECRET_KEY=sk_test_…`) and **Neon Postgres** via `DATABASE_URL`. Replace the Paystack key with `sk_live_…` when ready to accept real card payments. On Vercel, set the same `DATABASE_URL` in Project Settings → Environment Variables so quotes, orders and payment attempts are shared across functions (see Persistence below).

---

## Quick start

```bash
npm install
npm run dev -- -p 3100
```

Open `http://localhost:3100` (port 3000/3001 may be in use by other local projects).

Production build:

```bash
npm run build
npm run start
```

Checks:

```bash
npm run typecheck
npm run lint
```

### Environment

Copy `.env.example` to `.env.local`. `.env.local` is gitignored; never commit it or expose secrets to browser code.

| Variable | Required | Purpose |
| --- | --- | --- |
| `TRAVELLA_API_BASE_URL` | No | Defaults to `https://api.travella.io/v1`. |
| `TRAVELLA_MODE` | No | `live` or `test`. This workspace uses `live`. |
| `TRAVELLA_API_KEY` | Test mode | Test API key (`x-api-key`); also used as fallback if no live key is set. |
| `TRAVELLA_LIVE_API_KEY` | Live mode | Live API key used when `TRAVELLA_MODE=live`. |
| `TRAVELLA_WEBHOOK_SECRET` | Travella webhooks | Signing secret for `X-Travella-Signature` (`sha256=…`). |
| `TRAVELLA_PICKUP_*` | No | Optional pickup overrides; otherwise quotes use the pickup profile saved in Travella. |
| `PAYSTACK_SECRET_KEY` | Paystack | `sk_test_…` or `sk_live_…`. Required to enable Pay before delivery. |
| `PAYSTACK_WEBHOOK_SECRET` | Optional | `whsec_…` for the newer `Paystack-Signature` header. Without it, `x-paystack-signature` is verified with `PAYSTACK_SECRET_KEY`. |
| `PAYSTACK_API_BASE_URL` | No | Test-only override; defaults to `https://api.paystack.co`. |
| `NEXT_PUBLIC_SITE_URL` | Deployed | Public HTTPS storefront URL; used for Paystack `callback_url` and metadata. Must be public for redirects/webhooks. |
| `DATABASE_URL` | Vercel + local | Neon Postgres connection string. Primary store for quotes, orders and payments (tables auto-created on first use). |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Optional | Vercel KV / Marketplace Redis REST credentials. Used only when `DATABASE_URL` is absent. |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Optional | Alternative names for an Upstash Redis REST integration (also accepted when `DATABASE_URL` is absent). |
| `IROKO_REDIS_REST_URL` + `IROKO_REDIS_REST_TOKEN` | Optional | Custom-name fallback for the Redis REST backend. |
| `IROKO_REDIS_KEY` | No | Redis key for the JSON state blob; defaults to `iroko-hardware-store:state:v1`. |
| `IROKO_DATA_DIR` | Local/self-hosted | Overrides the local JSON directory when no database/Redis is configured (defaults to `data/`, or `os.tmpdir()` on Vercel). |

If `PAYSTACK_SECRET_KEY` is missing, checkout automatically defaults to Pay on delivery and shows the Paystack option disabled with an explanatory note. Server-side prepayment requests are refused with `503 PAYSTACK_NOT_CONFIGURED`.

---

## Travella integration

Docs: <https://dev.travella.io> · Base URL: `https://api.travella.io/v1`

| Store action | Travella endpoint | Notes |
| --- | --- | --- |
| Connection / pickup / wallet | `GET /profile`, `GET /wallet` | `/api/travella/status` reports mode and pickup city; live wallet balance is kept private (only sandbox balance is shown in test mode). |
| Price a delivery | `POST /pricing/quote` | Sends destination, phone, total parcel weight, draft `merchantReference`, and `Idempotency-Key`. Each live quote costs the live wallet fee (₦100 by default). |
| Book the delivery | `POST /packages/create` | Called for pay-on-delivery after validation, or for Paystack only after payment is verified. Uses `Idempotency-Key: package-<quoteId>`. |
| Refresh tracking | `GET /packages/:idOrCode` | Called on each order page load; status/checkpoints cached in the configured store (Neon Postgres when `DATABASE_URL` is set). |
| Status webhook | `POST /api/webhooks/travella` | Verifies HMAC-SHA256 of raw body in `X-Travella-Signature` using `TRAVELLA_WEBHOOK_SECRET`; updates matching order status. |

### Live mode and the delivery wallet

- `TRAVELLA_MODE=live` uses `TRAVELLA_LIVE_API_KEY` (`x-api-key`). The key is read only in server modules.
- The live wallet must cover quote fees (₦100 each) and the delivery price when a package is booked. Live end-to-end checkout will fail with `402 DELIVERY_WALLET_LOW` if the wallet cannot cover the booking.
- To fund the live wallet, call `POST /v1/wallet/fund` with the bearer token and an amount that is a multiple of ₦10,000, open the returned Paystack `authorization_url`, then check `GET /v1/wallet` (free). Settlement is webhook-driven on Travella's side; `POST /v1/wallet/verify-funding` can be used to reconcile.
- Before starting a Paystack payment, the store checks the delivery wallet balance against the quoted delivery fee. If it is too low, prepayment is blocked with `503 DELIVERY_WALLET_LOW` **before** the customer is charged, and they are told to use pay on delivery or try again shortly.

### How a checkout works

1. Browser posts cart lines + destination + phone to `POST /api/shipping/quote`.
2. The server resolves prices/weights from its own catalogue, validates the destination against all 36 states + FCT, and reuses an active quote with the same cart/address/phone fingerprint if one exists. Otherwise it calls Travella and stores the quote.
3. On **Pay on delivery**: `POST /api/orders` validates the quote fingerprint/expiry, calls `POST /packages/create`, atomically marks the quote used, writes the order and returns `IRK-XXXXXX`.
4. On **Pay before delivery (Paystack)**:
   - `POST /api/orders` validates the quote, reuses or creates a pending payment attempt, checks the delivery wallet, and calls Paystack `POST /transaction/initialize` with amount in kobo and a unique reference.
   - The browser opens **Paystack Popup v2** (`https://js.paystack.co/v2/inline.js`, `resumeTransaction(access_code, { onSuccess, onCancel, onError })`). If the customer closes the popup, no order is placed, the cart stays saved, and retrying reuses the same pending Paystack session for up to 30 minutes.
   - On success, the browser calls `POST /api/payments/paystack/verify`. The server calls Paystack `GET /transaction/verify/:reference` and checks `data.status === "success"`, `amount`, `currency`, and email against the stored attempt.
   - Only then does it call `POST /packages/create` and write the paid order. If booking fails after payment, it calls Paystack `POST /refund` for the full amount and records `refund_pending` / `refunded` / `refund_failed`; no order is created.
5. The confirmation page `/orders/IRK-XXXXXX?new=1` fetches the live Travella package. Paid orders show `Total paid`, payment channel and Paystack reference; COD orders show `Total due on delivery`.

Quotes are tied to the exact cart, phone, address, city, state and landmark; editing any of them clears the quote in the UI. Quote expiry (24 h) is enforced server-side.

A quote is only consumed when an order is created. Abandoned or declined Paystack attempts leave the quote active until it expires.

### Paystack webhooks and reconciliation

Public HTTPS webhook URL (configure in the Paystack dashboard):

```
https://<your-domain>/api/payments/paystack/webhook
```

The handler accepts:

- **`x-paystack-signature`** — legacy hex HMAC-SHA512 of the raw body using `PAYSTACK_SECRET_KEY`.
- **`Paystack-Signature: t=<unix>,v1=<kid>:<hex>`** — verified with `PAYSTACK_WEBHOOK_SECRET` (`whsec_…`) against `t.rawBody` with a 300-second timestamp window. Set this secret to enable the newer header.

It handles `charge.success` by calling the same idempotent finalization routine as the browser verification (verifies with Paystack, books Travella, marks the payment `booked`). Other events including `ping` are acknowledged `200` and ignored. Invalid signatures return `401`.

`GET /api/payments/paystack/callback` is provided as a redirect-style return URL (`callback_url` sent on initialize). It verifies the reference, then redirects to the paid order or back to checkout with an error notice. The Popup flow does not depend on it.

### Travella webhook

Configure `PATCH /v1/webhook` with `{ "url": "https://<domain>/api/webhooks/travella" }` and put the returned signing secret in `TRAVELLA_WEBHOOK_SECRET`. The handler rejects invalid signatures with `401`, updates `travella.status` / `tracking.status` and returns `200`.

---

## Project layout

```
src/
  app/
    page.tsx                           Home
    shop/page.tsx                      Catalogue + filters
    shop/[slug]/page.tsx               Product detail
    cart/page.tsx                      Full cart
    checkout/page.tsx                  Checkout (reads payment return notices)
    orders/[reference]/page.tsx        Confirmation + paid/due totals + live tracking
    track/page.tsx                     Reference / package code lookup
    delivery/page.tsx                  How delivery works, sample rates, coverage, FAQ
    credits/page.tsx                   Pexels photo credits
    api/
      shipping/quote/route.ts          Quote proxy (server-side Travella key)
      orders/route.ts                  COD booking or Paystack session start
      orders/[reference]/route.ts      Public tracking JSON
      travella/status/route.ts         Connection + pickup + sandbox balance only
      webhooks/travella/route.ts       Signed Travella status webhook
      payments/paystack/verify/route.ts   Verify + book + refund on failure
      payments/paystack/callback/route.ts Redirect return handler
      payments/paystack/webhook/route.ts  Paystack charge.success webhook
  components/                          Header, cart, checkout, product cards, order progress, Paystack popup loader
  data/
    products.ts                        Catalogue, weights, specs, categories
    locations.ts                       36 states + FCT, 44 cities, verified sample routes
  lib/
    travella.ts                        Server-only Travella API client
    paystack.ts                        Server-only Paystack API client + signature verification
    payments.ts                        Payment attempts, verification, booking, refunds
    paystack-client.ts                 Browser-only Paystack Popup v2 loader
    orders.ts                          Quote/order validation + shared order builder
    store.ts                           Persistence: Neon Postgres via DATABASE_URL, optional Redis, JSON file / /tmp fallback
    format.ts                          Naira, weight, WAT dates, status labels
data/store.json                        Local file backend state (created at runtime; gitignored)
public/images/                         Local WebP hero, category and product photos
```

### Persistence on Vercel (required for checkout) and locally

Storage backend precedence:

1. **`DATABASE_URL` → Neon Postgres** (primary).
2. Redis REST env vars → optional Upstash/Vercel KV fallback when no `DATABASE_URL` is set.
3. Local JSON file (`data/store.json`, or `IROKO_DATA_DIR`), or `/tmp/iroko-hardware-store-data/store.json` on serverless hosts without a database.

`GET /api/travella/status` reports `"storage": "postgres" | "redis" | "file" | "ephemeral"`.

### Neon Postgres (primary)

The tables are created automatically in the connection's schema on the first database request:

- **`iroko_quotes`** — `quote_id` PK, `fingerprint`, `draft_reference`, `status`, `used_for`, `mode`, `expires_at`, `created_at`, JSONB `record`; indexes on fingerprint (active), draft reference and expiry.
- **`iroko_orders`** — `reference` PK, `quote_id` **UNIQUE**, `package_code`, `merchant_reference`, `status`, `payment_method`, `payment_status`, `payment_reference`, `created_at`, JSONB `record`; indexes on package code, merchant reference, payment reference and created date.
- **`iroko_payments`** — `reference` PK, `order_reference`, `quote_id`, `status`, `email`, `amount`, `created_at`, `updated_at`, JSONB `record`; indexes on order reference, quote and status.

Each row keeps scalar columns for lookup/constraints plus a JSONB snapshot of the full record used by the app. Reads load the snapshot; writes run in a Postgres transaction that:

1. Acquires `pg_advisory_xact_lock(...)` so simultaneous serverless functions serialize their store changes.
2. Loads the current rows, clones them, and runs the existing quote/order/payment business logic.
3. Diffs and upserts/deletes only changed rows (quotes, orders, payments), then commits — or rolls back on any error.

The driver is `@neondatabase/serverless` (`Pool` over WebSocket), with a `ws` fallback for Node runtimes without a global WebSocket. Connection pooling is reused across warm invocations. Tables are created lazily with a schema advisory lock.

On Vercel:

1. Add `DATABASE_URL` to Project Settings → Environment Variables for Production and Preview (use the pooled Neon connection string; `sslmode=require` is supported).
2. Redeploy. `GET /api/travella/status` should return `"storage":"postgres"`.
3. For preview deployments, use a Neon branch per preview so preview orders never mix with production.

Payment references are `IRK-XXXXXX-PXXXXXX`; refund references are `RF-<payment reference>`. The `iroko_orders.quote_id` unique index enforces “one order per quote” at the database level, while Travella's `Idempotency-Key` makes concurrent booking retries safe. The current repository loads whole tables into memory per request, which is fine at demo scale; for high volume replace it with targeted SQL queries and move external side effects into a job queue.

### Optional fallback backends

- **Redis REST** (`KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`): used only if `DATABASE_URL` is unset; stores the state object under `iroko-hardware-store:state:v1` with a short `SET NX PX` lock. Good as a cache or emergency fallback, not as the primary system of record.
- **`/tmp` on Vercel without Postgres/Redis:** prevents read-only `/var/task` crashes, but `/tmp` is per-function-instance and temporary, so checkout state is not shared across functions or retained after cold starts.
- **Local file (`data/store.json`):** default for local development when neither `DATABASE_URL` nor Redis is configured.

### Validation and failure handling

- Zod validates all API bodies; `src/lib/orders.ts` enforces served cities, quantities, stock caps, quote fingerprint, expiry and single-use quotes.
- Paystack initialize/verify failures become plain customer messages. `PAYSTACK_VERIFY_FAILED` is retryable and triggers up to three checks from the browser; verifying again never double-charges because the same pending session is reused.
- If Travella rejects the booking after Paystack confirms payment, a refund is queued automatically; failures of the refund call itself are recorded as `refund_failed` with support copy containing the payment reference.
- Customer email and phone are omitted from public `GET /api/orders/[reference]` output. Live Travella wallet balance is not exposed by `/api/travella/status`.
- Security headers (`nosniff`, frame options, referrer policy, permissions policy) are set in `next.config.ts`.

---

## Demo data and things to replace before launch

- **Catalogue, prices, weights and specifications** are realistic sample data. Pickup weight drives Travella pricing; edit `src/data/products.ts`.
- **Contact details:** `hello@iroko.example` is a placeholder address. Replace it with a monitored mailbox. Footer location is intentionally only "Akure, Ondo State".
- **Photography:** local WebP stock images from Pexels under the Pexels license (see `/credits`). Replace with owned product photography; several images show tools in use rather than packshots.
- **Paystack key:** the current environment has a `sk_test_…` key, so prepayments are in Paystack test mode. Add a `sk_live_…` key for real customer charges. Also set `NEXT_PUBLIC_SITE_URL` to the public HTTPS domain before going live.
- **Vercel storage:** add `DATABASE_URL` for the Neon database to the Vercel project's Production and Preview environment variables, then redeploy. `/api/travella/status` must report `"storage":"postgres"`. Without a database (or optional Redis) Vercel falls back to `/tmp`, where checkout state is not shared between functions.
- **Travella live wallet:** fund it with a multiple of ₦10,000 before expecting live quotes/bookings to complete. `delivery` and checkout show `DELIVERY_WALLET_LOW` copy when funds are short, and prepayment is blocked before charging.
- **Coverage list:** all 44 cities across 36 states + FCT were verified with quote probes. For towns not listed, customers choose the nearest listed city and describe the location in the landmark field.
- **Sample rate table** on `/delivery`: sample Travella quotes for a 1 kg parcel from Akure collected 18 December 2026. Checkout always fetches the current price.

## Verified during this update

- `npm run typecheck`, `npm run lint`, `npm run build` pass.
- **Travella live key:** new live key generated via `POST /v1/regenerate-api-key`, verified with `GET /profile` and `GET /wallet` (mode `live`, test `false`). Live wallet was ₦800 at verification time — insufficient for a booking until funded. No live quote/order was created by the test suite.
- **Paystack test key:** actual Paystack test API connectivity verified with a real test-mode transaction initialization (checkout URL/access code returned) and verification of the unpaid transaction (correctly returned `402 PAYMENT_NOT_COMPLETED`; no order created).
- **Automated API checks (49):** against the Travella sandbox with a local mock Paystack server — prepayment happy path, session reuse, idempotent verify/retry, legacy and `Paystack-Signature` webhooks (valid, stale, bad), abandoned-then-successful payment, booking failure → refund pending (not duplicated), refund failure handling, wallet-low pre-check before charging, callback redirect, unknown reference, stale-session restart, and pay-on-delivery booking.
- **Browser checks (30, Playwright/Chrome):** desktop and mobile Paystack popup cancel/retry/success, popup-error restart creating a fresh session, single-use session, paid confirmation page and cleared cart, pay-on-delivery flow, live quote UI, refresh tracking and inline error placement. Another 7 checks verified the no-Paystack fallback UI and `503` guard.
- **Neon Postgres backend:** tested against the live Neon database in an isolated schema with `VERCEL=1` and a mock Paystack server — 16 flow checks passed (status `storage: "postgres"`, quote/COD/Paystack persistence, concurrent duplicate COD submissions returning one order, pending-session reuse across requests, paid-order tracking, restart/abandon flow and fresh quote). Direct SQL checks confirmed all three tables, 4 quotes / 3 orders / 3 payments, correct scalar columns and JSONB snapshots, all indexes, and that the `iroko_orders.quote_id` unique index rejects a duplicate order. The temporary test schema was dropped afterwards.
- **Fallback backends:** Redis REST (mock Upstash, 16 checks) and Vercel `/tmp` fallback (quote returns `200` instead of `ENOENT` on `/var/task/data`) remain available when `DATABASE_URL` is not configured.
- **Webhook test note:** Travella and Paystack webhook endpoints were tested locally with signed payloads. Public HTTPS endpoints must be configured on deployment to receive real callbacks.
