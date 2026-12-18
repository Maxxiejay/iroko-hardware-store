import "server-only";

import crypto from "node:crypto";

/**
 * Server-side Paystack client.
 * Docs: https://paystack.com/docs/payments/accept-payments/ and /docs/api/transaction
 *
 * Only PAYSTACK_SECRET_KEY is required. Transaction initialization, verification
 * and refunds are always called from the server; the browser only receives the
 * short-lived access_code for Paystack Popup (or the hosted authorization URL).
 */

const PAYSTACK_API_BASE = (process.env.PAYSTACK_API_BASE_URL || "https://api.paystack.co").replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 25_000;

export class PaystackError extends Error {
  status: number;
  code: string;
  details?: unknown;
  retryAfterSeconds?: number;

  constructor(status: number, code: string, message: string, details?: unknown, retryAfterSeconds?: number) {
    super(message);
    this.name = "PaystackError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
}

export function getPaystackMode(): "live" | "test" {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim() ?? "";
  return key.startsWith("sk_live_") ? "live" : "test";
}

function getSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key) {
    throw new PaystackError(
      503,
      "PAYSTACK_NOT_CONFIGURED",
      "Paystack is not configured. Add PAYSTACK_SECRET_KEY to .env.local.",
    );
  }
  return key;
}

interface PaystackEnvelope<T> {
  status?: boolean;
  message?: string;
  data?: T;
}

async function paystackRequest<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const secretKey = getSecretKey();
  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_API_BASE}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new PaystackError(
      timedOut ? 504 : 502,
      timedOut ? "PAYSTACK_TIMEOUT" : "PAYSTACK_UNAVAILABLE",
      timedOut
        ? "Paystack took too long to respond. Please try again."
        : "We could not reach Paystack just now. Please try again.",
    );
  }

  const raw = await response.text();
  let envelope: PaystackEnvelope<T> | null = null;
  if (raw) {
    try {
      envelope = JSON.parse(raw) as PaystackEnvelope<T>;
    } catch {
      envelope = null;
    }
  }

  if (!response.ok || !envelope || envelope.status === false) {
    const message = envelope?.message || `Paystack returned an error (${response.status}).`;
    const retryHeader = response.headers.get("retry-after");
    const retryAfter = retryHeader ? Number(retryHeader) : undefined;
    // Log the status and message only; never log the Authorization header or full payload.
    console.error(`[paystack] ${init.method ?? "GET"} ${path} failed: ${response.status} ${message}`);
    throw new PaystackError(
      response.status === 429 ? 429 : response.status >= 500 || !response.ok ? 502 : response.status,
      response.status === 429 ? "PAYSTACK_RATE_LIMITED" : "PAYSTACK_ERROR",
      response.status === 429
        ? "Paystack is busy right now. Please wait a moment and try again."
        : message,
      undefined,
      Number.isFinite(retryAfter) ? retryAfter : undefined,
    );
  }

  if (envelope.data === undefined) {
    throw new PaystackError(502, "PAYSTACK_BAD_RESPONSE", "Paystack returned an unexpected response.");
  }

  return envelope.data;
}

/* -------------------------------------------------------------------------- */
/*  Initialize transaction                                                    */
/* -------------------------------------------------------------------------- */

export interface InitializeTransactionInput {
  email: string;
  /** Amount in kobo (NGN × 100). */
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface InitializedTransaction {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export async function initializeTransaction(input: InitializeTransactionInput): Promise<InitializedTransaction> {
  const data = await paystackRequest<{
    authorization_url?: string;
    access_code?: string;
    reference?: string;
  }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    },
  });

  if (!data.authorization_url || !data.access_code || !data.reference) {
    throw new PaystackError(502, "PAYSTACK_BAD_RESPONSE", "Paystack did not return a checkout session.");
  }

  return {
    authorizationUrl: data.authorization_url,
    accessCode: data.access_code,
    reference: data.reference,
  };
}

/* -------------------------------------------------------------------------- */
/*  Verify transaction                                                        */
/* -------------------------------------------------------------------------- */

export interface VerifiedTransaction {
  id: number;
  status: string;
  reference: string;
  /** Amount in kobo as returned by Paystack. */
  amountKobo: number;
  currency: string;
  channel?: string;
  paidAt?: string;
  gatewayResponse?: string;
  email?: string;
  metadata?: unknown;
}

export async function verifyTransaction(reference: string): Promise<VerifiedTransaction> {
  const data = await paystackRequest<{
    id?: number;
    status?: string;
    reference?: string;
    amount?: number;
    currency?: string;
    channel?: string;
    paid_at?: string | null;
    paidAt?: string | null;
    gateway_response?: string | null;
    gatewayResponse?: string | null;
    metadata?: unknown;
    customer?: { email?: string };
  }>(`/transaction/verify/${encodeURIComponent(reference)}`);

  if (!data.reference || !data.status || typeof data.amount !== "number") {
    throw new PaystackError(502, "PAYSTACK_BAD_RESPONSE", "Paystack returned an unexpected verification response.");
  }

  return {
    id: typeof data.id === "number" ? data.id : 0,
    status: data.status,
    reference: data.reference,
    amountKobo: data.amount,
    currency: data.currency ?? "",
    channel: data.channel ?? undefined,
    paidAt: data.paid_at ?? data.paidAt ?? undefined,
    gatewayResponse: data.gateway_response ?? data.gatewayResponse ?? undefined,
    email: data.customer?.email,
    metadata: data.metadata,
  };
}

/* -------------------------------------------------------------------------- */
/*  Refund a captured payment                                                 */
/* -------------------------------------------------------------------------- */

export interface RefundInput {
  transaction: string | number;
  amountKobo: number;
  currency: string;
  customerNote: string;
  merchantNote: string;
  reference: string;
}

export interface RefundResult {
  id?: number;
  status?: string;
  reference?: string;
  amountKobo?: number;
}

export async function refundTransaction(input: RefundInput): Promise<RefundResult> {
  const data = await paystackRequest<{
    id?: number;
    status?: string;
    reference?: string;
    amount?: number;
  }>("/refund", {
    method: "POST",
    body: {
      transaction: input.transaction,
      amount: input.amountKobo,
      currency: input.currency,
      customer_note: input.customerNote,
      merchant_note: input.merchantNote,
      reference: input.reference,
    },
  });

  return {
    id: typeof data.id === "number" ? data.id : undefined,
    status: data.status,
    reference: data.reference,
    amountKobo: typeof data.amount === "number" ? data.amount : undefined,
  };
}

/* -------------------------------------------------------------------------- */
/*  Webhook signature checks                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Legacy header: x-paystack-signature = hex HMAC-SHA512(rawBody, secret key).
 * Kept for compatibility while Paystack still emits it.
 */
export function verifyLegacyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret || !signatureHeader || !/^[0-9a-f]{128}$/i.test(signatureHeader)) return false;
  const expected = crypto.createHmac("sha512", secret).update(rawBody, "utf8").digest();
  const provided = Buffer.from(signatureHeader, "hex");
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

/**
 * New Paystack-Signature header: t=<unix>,v1=<key id>:<hex hmac>[,v1=...]
 * Signed with the dashboard webhook signing secret (whsec_...).
 * See https://paystack.com/docs/payments/webhooks/#signature-validation
 */
export function verifySignedWebhookSignature(
  rawBody: string,
  header: string | null,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET?.trim();
  if (!secret || !header) return false;

  let timestamp: number | null = null;
  const entries: Array<{ kid: string; hex: string }> = [];
  for (const part of header.split(",")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key === "t") {
      if (timestamp !== null || !/^[0-9]+$/.test(value)) return false;
      timestamp = Number(value);
    } else if (key === "v1") {
      const colon = value.indexOf(":");
      if (colon !== -1) entries.push({ kid: value.slice(0, colon), hex: value.slice(colon + 1) });
    }
  }

  if (timestamp === null || entries.length === 0) return false;
  if (Math.abs(nowSeconds - timestamp) > 300) return false;

  const expected = crypto
    .createHmac("sha512", secret)
    .update(`${timestamp}.`, "utf8")
    .update(rawBody, "utf8")
    .digest();

  let matched = false;
  for (const entry of entries) {
    if (!/^[0-9a-f]{128}$/i.test(entry.hex)) continue;
    const provided = Buffer.from(entry.hex, "hex");
    if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) matched = true;
  }
  return matched;
}
