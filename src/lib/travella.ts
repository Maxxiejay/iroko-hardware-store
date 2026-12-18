import "server-only";

/**
 * Server-side Travella Core API client.
 * Docs: https://dev.travella.io (Base URL https://api.travella.io/v1)
 *
 * The API key stays on the server. Browser code only talks to our own
 * /api/shipping/quote, /api/orders and /api/travella/status routes.
 */

export type TravellaMode = "live" | "test";

export interface TravellaClient {
  id: number;
  fullName: string;
  businessName: string | null;
  businessAddress?: string | null;
  email: string;
  phone?: string | null;
  status: string;
  pickupAddress?: string | null;
  pickupCity?: string | null;
  pickupState?: string | null;
  pickupCountry?: string | null;
  pickupContact?: string | null;
  webhookUrl?: string | null;
  testApiKeyPrefix?: string | null;
}

export interface TravellaWallet {
  walletId: string;
  balance: number;
  currency: string;
  mode?: TravellaMode;
  lastUpdated?: string;
}

export interface TravellaQuoteBreakdown {
  route?: string;
  pricingSource?: string;
  basePrice?: number;
  ratePerKg?: number;
  weightKg?: number;
  transportCost?: number;
  weightFee?: number;
  lastMileFee?: number;
  handlingFee?: number;
  fragileFee?: number;
  homePickupFee?: number;
  voucherDiscount?: number;
  subtotal: number;
  total: number;
  [key: string]: string | number | undefined;
}

export interface TravellaQuote {
  quoteId: string;
  merchantReference?: string | null;
  deliveryType: string;
  price: number;
  currency: string;
  weightKg: number;
  quantity?: number;
  unitWeightKg?: number;
  origin?: {
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    contactNumber?: string;
  };
  destination?: {
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    contactNumber?: string;
  };
  packageDescription?: string;
  breakdown: TravellaQuoteBreakdown;
  expiresAt: string;
  status: string;
  isTest?: boolean;
}

export interface TravellaCheckpoint {
  status: string;
  title?: string;
  location?: string | null;
  description?: string | null;
  timestamp?: string | null;
}

export interface TravellaPackage {
  id: number;
  packageCode: string;
  merchantReference?: string | null;
  status: string;
  paymentStatus?: string;
  cost?: number;
  deliveryType?: string;
  quoteId?: string;
  weightKg?: number;
  quantity?: number;
  unitWeightKg?: number;
  pickupCity?: string;
  pickupState?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryAddress?: string;
  packageDescription?: string;
  isTest?: boolean;
  createdAt?: string;
  updatedAt?: string;
  checkpoints?: TravellaCheckpoint[];
}

export interface TravellaQuoteResponse {
  success: boolean;
  message?: string;
  quote: TravellaQuote;
  billing?: {
    mode?: TravellaMode;
    quoteFeeCharged?: number;
    walletBalanceRemaining?: number;
  };
}

export interface TravellaPackageResponse {
  success: boolean;
  message?: string;
  package: TravellaPackage;
  billing?: {
    mode?: TravellaMode;
    packageCost?: number;
    walletBalanceRemaining?: number;
  };
}

export class TravellaError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(status: number, code: string, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = "TravellaError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getTravellaMode(): TravellaMode {
  return process.env.TRAVELLA_MODE === "live" ? "live" : "test";
}

function getBaseUrl(): string {
  return (process.env.TRAVELLA_API_BASE_URL || "https://api.travella.io/v1").replace(/\/+$/, "");
}

function getApiKey(): string {
  const mode = getTravellaMode();
  const key =
    mode === "live"
      ? process.env.TRAVELLA_LIVE_API_KEY || process.env.TRAVELLA_API_KEY
      : process.env.TRAVELLA_API_KEY;
  if (!key) {
    throw new TravellaError(
      503,
      "TRAVELLA_NOT_CONFIGURED",
      "Travella is not configured. Add an API key to .env.local and restart the store.",
    );
  }
  return key;
}

export function isTravellaConfigured(): boolean {
  if (getTravellaMode() === "live") {
    return Boolean(process.env.TRAVELLA_LIVE_API_KEY || process.env.TRAVELLA_API_KEY);
  }
  return Boolean(process.env.TRAVELLA_API_KEY);
}

/** Optional pickup overrides. When empty, Travella falls back to the saved pickup profile. */
export function getPickupOverrides(): Record<string, string> {
  const map: Array<[string, string | undefined]> = [
    ["pickupAddress", process.env.TRAVELLA_PICKUP_ADDRESS],
    ["pickupCity", process.env.TRAVELLA_PICKUP_CITY],
    ["pickupState", process.env.TRAVELLA_PICKUP_STATE],
    ["pickupCountry", process.env.TRAVELLA_PICKUP_COUNTRY],
    ["pickupContactNumber", process.env.TRAVELLA_PICKUP_CONTACT_NUMBER],
  ];
  const out: Record<string, string> = {};
  for (const [key, value] of map) {
    if (value && value.trim()) out[key] = value.trim();
  }
  return out;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
}

type ErrorPayload = {
  message?: string;
  error?: string;
  errors?: Array<{ field?: string; msg?: string; message?: string }>;
  retryAfter?: number;
};

function messageFromPayload(payload: ErrorPayload | null, fallback: string): string {
  if (payload?.message) return payload.message;
  if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
    const first = payload.errors[0];
    return first.message || first.msg || fallback;
  }
  return fallback;
}

async function travellaRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const apiKey = getApiKey();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "x-api-key": apiKey,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  let response: Response;
  try {
    response = await fetch(`${getBaseUrl()}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new TravellaError(
      504,
      timedOut ? "TRAVELLA_TIMEOUT" : "TRAVELLA_UNAVAILABLE",
      timedOut
        ? "Travella took too long to respond. Please try again."
        : "We could not reach Travella just now. Please try again.",
    );
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorPayload = (payload ?? {}) as ErrorPayload;
    const fallback = `Travella returned an error (${response.status}). Please try again.`;
    const message = messageFromPayload(errorPayload, fallback);
    const code = errorPayload.error || `TRAVELLA_HTTP_${response.status}`;
    const retryAfterHeader = response.headers.get("retry-after");
    const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;

    if (response.status === 429) {
      throw new TravellaError(
        429,
        "RATE_LIMITED",
        "Too many delivery requests in a short time. Please wait a moment and try again.",
        Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      );
    }

    throw new TravellaError(
      response.status,
      code,
      message,
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
    );
  }

  if (payload === null) {
    throw new TravellaError(502, "TRAVELLA_BAD_RESPONSE", "Travella returned an unexpected response.");
  }

  return payload as T;
}

export async function getProfile(): Promise<TravellaClient> {
  const data = await travellaRequest<{ success: boolean; client: TravellaClient }>("/profile");
  return data.client;
}

export async function getWallet(): Promise<{ wallet: TravellaWallet; mode: TravellaMode; test: boolean }> {
  const data = await travellaRequest<{
    success: boolean;
    wallet: TravellaWallet;
    mode?: TravellaMode;
    test?: boolean;
  }>("/wallet");
  const mode = data.mode ?? data.wallet.mode ?? getTravellaMode();
  return { wallet: data.wallet, mode, test: data.test ?? mode === "test" };
}

export interface CreateQuoteInput {
  deliveryAddress: string;
  deliveryCity: string;
  deliveryState: string;
  deliveryCountry: string;
  deliveryContactNumber: string;
  packageDescription: string;
  weightKg: number;
  merchantReference?: string;
}

export async function createQuote(
  input: CreateQuoteInput,
  idempotencyKey?: string,
): Promise<TravellaQuoteResponse> {
  return travellaRequest<TravellaQuoteResponse>("/pricing/quote", {
    method: "POST",
    body: { ...getPickupOverrides(), ...input },
    idempotencyKey,
  });
}

export async function createPackage(
  quoteId: string,
  idempotencyKey: string,
): Promise<TravellaPackageResponse> {
  return travellaRequest<TravellaPackageResponse>("/packages/create", {
    method: "POST",
    body: { quoteId },
    idempotencyKey,
  });
}

export async function getPackage(idOrCode: string | number): Promise<TravellaPackage> {
  const data = await travellaRequest<{ success: boolean; package: TravellaPackage }>(
    `/packages/${encodeURIComponent(String(idOrCode))}`,
  );
  return data.package;
}
