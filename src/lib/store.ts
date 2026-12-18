import "server-only";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { TravellaCheckpoint, TravellaMode, TravellaQuote } from "./travella";

export interface CustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  notes?: string;
}

export interface DestinationDetails {
  address: string;
  city: string;
  state: string;
  country: string;
  landmark?: string;
}

export interface QuoteLine {
  productId: string;
  quantity: number;
}

export interface StoredQuote {
  quoteId: string;
  fingerprint: string;
  draftReference: string;
  createdAt: string;
  expiresAt: string;
  status: "active" | "used";
  usedFor?: string;
  mode: TravellaMode;
  quote: TravellaQuote;
  quoteFeeCharged?: number;
  subtotal: number;
  weightKg: number;
  items: QuoteLine[];
  destination: DestinationDetails;
  phone: string;
  packageDescription: string;
}

export interface OrderItem {
  productId: string;
  slug: string;
  name: string;
  sku: string;
  image: string;
  unitPrice: number;
  quantity: number;
  weightKg: number;
  lineTotal: number;
}

export interface OrderTracking {
  status: string;
  paymentStatus?: string;
  checkpoints: TravellaCheckpoint[];
  pickupCity?: string;
  pickupState?: string;
  deliveryCity?: string;
  deliveryType?: string;
  cost?: number;
  isTest?: boolean;
  updatedAt?: string;
  lastSyncedAt: string;
  source: "booking" | "travella" | "webhook";
}

export type PaymentMethod = "pay_on_delivery" | "paystack";

export type OrderPaymentStatus =
  | "due_on_delivery"
  | "paid"
  | "refund_pending"
  | "refunded"
  | "refund_failed";

export interface OrderPaymentInfo {
  method: PaymentMethod;
  status: OrderPaymentStatus;
  provider?: "paystack";
  /** Paystack transaction reference (for paid / refunded payments). */
  reference?: string;
  /** Amount in naira. */
  amount?: number;
  currency?: string;
  channel?: string;
  paidAt?: string;
  gatewayResponse?: string;
  paystackTransactionId?: number;
  refundReference?: string;
  refundStatus?: string;
  refundedAt?: string;
  failureReason?: string;
}

export interface StoredOrder {
  reference: string;
  createdAt: string;
  customer: CustomerDetails;
  destination: DestinationDetails;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: "NGN";
  weightKg: number;
  packageDescription: string;
  quoteId: string;
  travella: {
    mode: TravellaMode;
    packageCode: string;
    packageId: number;
    status: string;
    paymentStatus?: string;
    cost: number;
    deliveryType: string;
    merchantReference: string;
    isTest: boolean;
  };
  tracking: OrderTracking;
  /** Optional for orders written before prepayment was added. */
  payment?: OrderPaymentInfo;
  lastWebhookAt?: string;
}

export type PaymentAttemptStatus =
  | "initializing"
  | "pending"
  | "failed"
  | "abandoned"
  | "booking"
  | "booked"
  | "refund_pending"
  | "refunded"
  | "refund_failed";

/**
 * A Paystack checkout in progress. An order is only written once Paystack
 * confirms the charge and Travella books the package. This record snapshots
 * everything the customer agreed to when the transaction was initialized.
 */
export interface StoredPaymentAttempt {
  /** Paystack transaction reference. */
  reference: string;
  /** Draft order reference, copied from the quote's merchantReference. */
  orderReference: string;
  quoteId: string;
  amount: number;
  currency: "NGN";
  email: string;
  customer: CustomerDetails;
  destination: DestinationDetails;
  items: QuoteLine[];
  subtotal: number;
  deliveryFee: number;
  weightKg: number;
  packageDescription: string;
  status: PaymentAttemptStatus;
  accessCode?: string;
  authorizationUrl?: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  paystackTransactionId?: number;
  channel?: string;
  gatewayResponse?: string;
  bookingError?: string;
  refundReference?: string;
  refundStatus?: string;
  refundedAt?: string;
  error?: string;
}

export interface StoreShape {
  quotes: Record<string, StoredQuote>;
  orders: Record<string, StoredOrder>;
  payments: Record<string, StoredPaymentAttempt>;
}

const DATA_DIR = process.env.IROKO_DATA_DIR || path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");
const EMPTY_STORE: StoreShape = { quotes: {}, orders: {}, payments: {} };

function freshStore(): StoreShape {
  return { quotes: {}, orders: {}, payments: {} };
}

export async function readStore(): Promise<StoreShape> {
  try {
    const raw = await fs.readFile(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    return {
      quotes: parsed.quotes ?? {},
      orders: parsed.orders ?? {},
      payments: parsed.payments ?? {},
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return freshStore();
    throw error;
  }
}

async function writeStore(store: StoreShape): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const json = JSON.stringify(store, null, 2);
  const tmp = `${STORE_FILE}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, json, "utf8");
  try {
    await fs.rename(tmp, STORE_FILE);
  } catch {
    // Windows can refuse a rename when a scanner holds the destination open.
    await fs.writeFile(STORE_FILE, json, "utf8");
    await fs.rm(tmp, { force: true });
  }
}

function prune(store: StoreShape): void {
  const now = Date.now();
  for (const [id, quote] of Object.entries(store.quotes)) {
    const expires = new Date(quote.expiresAt).getTime();
    // Keep used quotes for 3 days so webhooks and retries can still resolve them.
    const keepUntil = quote.status === "used" ? expires + 3 * 86_400_000 : expires + 86_400_000;
    if (Number.isFinite(expires) && keepUntil < now) delete store.quotes[id];
  }
  for (const [reference, attempt] of Object.entries(store.payments)) {
    const created = new Date(attempt.createdAt).getTime();
    // Keep payment attempts as an audit trail for 30 days.
    if (Number.isFinite(created) && created + 30 * 86_400_000 < now) delete store.payments[reference];
  }
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Serialises read-modify-write cycles inside this Node process and writes
 * atomically. Good enough for the single-instance demo store; swap for a
 * real database before running multiple instances.
 */
export function mutateStore<T>(mutator: (store: StoreShape) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const store = await readStore();
    const result = await mutator(store);
    prune(store);
    await writeStore(store);
    return result;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateOrderReference(store: StoreShape): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let body = "";
    for (let i = 0; i < 6; i += 1) {
      body += REF_ALPHABET[crypto.randomInt(0, REF_ALPHABET.length)];
    }
    const reference = `IRK-${body}`;
    const usedInQuotes = Object.values(store.quotes).some((q) => q.draftReference === reference);
    const usedInPayments = Object.values(store.payments ?? {}).some((p) => p.orderReference === reference);
    if (!store.orders[reference] && !usedInQuotes && !usedInPayments) return reference;
  }
  throw new Error("Could not allocate an order reference");
}

export function generatePaymentReference(store: StoreShape, orderReference: string): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let suffix = "";
    for (let i = 0; i < 6; i += 1) {
      suffix += REF_ALPHABET[crypto.randomInt(0, REF_ALPHABET.length)];
    }
    const reference = `${orderReference}-P${suffix}`;
    if (!store.payments[reference]) return reference;
  }
  throw new Error("Could not allocate a payment reference");
}

export function orderStatusFromCheckpoints(checkpoints: TravellaCheckpoint[]): string | null {
  if (!checkpoints || checkpoints.length === 0) return null;
  // Travella returns checkpoints in chronological order; the latest one wins.
  const latest = checkpoints[checkpoints.length - 1];
  return latest?.status ?? null;
}

export { EMPTY_STORE };
