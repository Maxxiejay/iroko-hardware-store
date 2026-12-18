# Iroko Supply Co. — online hardware store with Travella delivery and Paystack prepayment

A complete hardware storefront for Nigeria built with Next.js 16, React 19, TypeScript and Tailwind CSS v4. Deliveries are priced, booked and tracked through the [Travella Core delivery API](https://dev.travella.io), and customers can **pay before delivery with Paystack** or **pay on delivery**.

- **Storefront:** 25 products across power tools, hand tools, plumbing, electrical, safety and paint, with search, category filters, product pages and a slide-over cart.
- **Checkout:** contact + delivery form, live Travella quote with breakdown, quote expiry/invalidation, and two payment methods: Paystack prepayment or pay on delivery.
- **Prepayment:** Paystack transaction is initialized on the server, completed in Paystack Popup v2, then verified and matched for amount/currency before the Travella package is booked. If payment succeeds but delivery cannot be booked, a full refund is started automatically.
- **Pay on delivery:** the Travella package is booked immediately and the customer pays the rider on arrival.
- **Tracking:** every order page refreshes status and checkpoints live from Travella, with the last stored update as fallback. Look up orders by `IRK-XXXXXX` reference or `PKG-000` package code.
- **Webhooks:** signature-verified handlers for Travella `package.status_changed` and Paystack `charge.success`.

Current mode in this workspace's `.env.local`: **Travella live** (`TRAVELLA_MODE=live` with a generated live key) and **Paystack test** (`PAYSTACK_SECRET_KEY=sk_test_…` added to `.env.local`). Replace with `sk_live_…` when ready to accept real card payments.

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

If `PAYSTACK_SECRET_KEY` is missing, checkout automatically defaults to Pay on delivery and shows the Paystack option disabled with an explanatory note. Server-side prepayment requests are refused with `503 PAYSTACK_NOT_CONFIGURED`.

---

## Travella integration

Docs: <https://dev.travella.io> · Base URL: `https://api.travella.io/v1`

| Store action | Travella endpoint | Notes |
| --- | --- | --- |
| Connection / pickup / wallet | `GET /profile`, `GET /wallet` | `/api/travella/status` reports mode and pickup city; live wallet balance is kept private (only sandbox balance is shown in test mode). |
| Price a delivery | `POST /pricing/quote` | Sends destination, phone, total parcel weight, draft `merchantReference`, and `Idempotency-Key`. Each live quote costs the live wallet fee (₦100 by default). |
| Book the delivery | `POST /packages/create` | Called for pay-on-delivery after validation, or for Paystack only after payment is verified. Uses `Idempotency-Key: package-<quoteId>`. |
| Refresh tracking | `GET /packages/:idOrCode` | Called on each order page load; status/checkpoints cached to `data/store.json`. |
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
    store.ts                           JSON persistence (quotes, orders, payments)
    format.ts                          Naira, weight, WAT dates, status labels
data/store.json                        Created at runtime; gitignored
public/images/                         Local WebP hero, category and product photos
```

### Persistence and idempotency

- `data/store.json` holds `quotes`, `orders`, and `payments` (pending Paystack attempts with a 30-day audit retention). Writes use temp-file + rename and an in-process write queue.
- Payment references are `IRK-XXXXXX-PXXXXXX`; refund references are `RF-<payment reference>`.
- Each quote maps to at most one order. Paystack finalization is locked per order reference, verifies with Paystack every time, and relies on Travella's `Idempotency-Key` so the popup verification and webhook can race without double booking or double refunding.
- This is a single-instance store: use a proper database, distributed locks/rate limiting and a job queue before running multiple instances or high volume.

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
- **Paystack key:** `.env.local` currently has a `sk_test_…` key, so prepayments are in Paystack test mode. Add a `sk_live_…` key for real customer charges. Also set `NEXT_PUBLIC_SITE_URL` to the public HTTPS domain before going live.
- **Travella live wallet:** fund it with a multiple of ₦10,000 before expecting live quotes/bookings to complete. `delivery` and checkout show `DELIVERY_WALLET_LOW` copy when funds are short, and prepayment is blocked before charging.
- **Coverage list:** all 44 cities across 36 states + FCT were verified with quote probes. For towns not listed, customers choose the nearest listed city and describe the location in the landmark field.
- **Sample rate table** on `/delivery`: sample Travella quotes for a 1 kg parcel from Akure collected 18 December 2026. Checkout always fetches the current price.

## Verified during this update

- `npm run typecheck`, `npm run lint`, `npm run build` pass.
- **Travella live key:** new live key generated via `POST /v1/regenerate-api-key`, verified with `GET /profile` and `GET /wallet` (mode `live`, test `false`). Live wallet was ₦800 at verification time — insufficient for a booking until funded. No live quote/order was created by the test suite.
- **Paystack test key:** actual Paystack test API connectivity verified with a real test-mode transaction initialization (checkout URL/access code returned) and verification of the unpaid transaction (correctly returned `402 PAYMENT_NOT_COMPLETED`; no order created).
- **Automated API checks (49):** against the Travella sandbox with a local mock Paystack server — prepayment happy path, session reuse, idempotent verify/retry, legacy and `Paystack-Signature` webhooks (valid, stale, bad), abandoned-then-successful payment, booking failure → refund pending (not duplicated), refund failure handling, wallet-low pre-check before charging, callback redirect, unknown reference, stale-session restart, and pay-on-delivery booking.
- **Browser checks (30, Playwright/Chrome):** desktop and mobile Paystack popup cancel/retry/success, popup-error restart creating a fresh session, single-use session, paid confirmation page and cleared cart, pay-on-delivery flow, live quote UI, refresh tracking and inline error placement. Another 7 checks verified the no-Paystack fallback UI and `503` guard.
- **Webhook test note:** Travella and Paystack webhook endpoints were tested locally with signed payloads. Public HTTPS endpoints must be configured on deployment to receive real callbacks.
