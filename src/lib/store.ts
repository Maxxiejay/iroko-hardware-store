import "server-only";

import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { neonConfig, Pool, type PoolClient } from "@neondatabase/serverless";
import WebSocket from "ws";
import type { TravellaCheckpoint, TravellaMode, TravellaQuote } from "./travella";

// Node 22+ exposes a global WebSocket. On older Node runtimes (e.g. Node 20 on
// Vercel) the Neon driver needs a WebSocket implementation for pooled queries.
if (typeof globalThis.WebSocket === "undefined") {
  neonConfig.webSocketConstructor = WebSocket as unknown as typeof globalThis.WebSocket;
}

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

/* -------------------------------------------------------------------------- */
/*  Storage backend                                                           */
/*  1. DATABASE_URL (Neon Postgres): shared, durable, transactional tables     */
/*  2. Upstash Redis REST / Vercel KV env vars: shared key-value store        */
/*  3. local JSON file under data/ (or /tmp as a last-resort serverless path) */
/* -------------------------------------------------------------------------- */

function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : null;
}

interface RedisRestConfig {
  url: string;
  token: string;
}

function getRedisConfig(): RedisRestConfig | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.IROKO_REDIS_REST_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.IROKO_REDIS_REST_TOKEN ||
    ""
  ).trim();
  return url && token ? { url, token } : null;
}

function isServerlessRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

function resolveDataDir(): string {
  const configured = process.env.IROKO_DATA_DIR?.trim();
  if (configured) return path.resolve(configured);
  if (isServerlessRuntime()) {
    // Vercel's bundle directory (/var/task) is read-only; only /tmp is writable.
    // /tmp is per-instance and temporary, so configure Redis below for real use.
    return path.join(os.tmpdir(), "iroko-hardware-store-data");
  }
  return path.join(process.cwd(), "data");
}

const DATA_DIR = resolveDataDir();
const STORE_FILE = path.join(DATA_DIR, "store.json");
const REDIS_KEY = (process.env.IROKO_REDIS_KEY || "iroko-hardware-store:state:v1").trim();
const REDIS_LOCK_KEY = `${REDIS_KEY}:lock`;
const EMPTY_STORE: StoreShape = { quotes: {}, orders: {}, payments: {} };

export type StorageBackend = "postgres" | "redis" | "ephemeral" | "file";

export function getStorageBackend(): StorageBackend {
  if (getDatabaseUrl()) return "postgres";
  if (getRedisConfig()) return "redis";
  return isServerlessRuntime() ? "ephemeral" : "file";
}

function freshStore(): StoreShape {
  return { quotes: {}, orders: {}, payments: {} };
}

function parseStore(raw: string | null | undefined): StoreShape {
  if (!raw) return freshStore();
  const parsed = JSON.parse(raw) as Partial<StoreShape>;
  return {
    quotes: parsed.quotes ?? {},
    orders: parsed.orders ?? {},
    payments: parsed.payments ?? {},
  };
}

async function redisCommand<T>(command: unknown[]): Promise<T> {
  const config = getRedisConfig();
  if (!config) throw new Error("Redis storage is not configured");

  let response: Response;
  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch (error) {
    console.error(
      `[store] Redis command ${String(command[0])} failed:`,
      error instanceof Error ? error.message : error,
    );
    throw new Error("Persistent store is temporarily unavailable");
  }

  const text = await response.text();
  let payload: { result?: T; error?: string };
  try {
    payload = JSON.parse(text) as { result?: T; error?: string };
  } catch {
    throw new Error(`Persistent store returned an invalid response (${response.status})`);
  }
  if (!response.ok || payload.error) {
    console.error(`[store] Redis command ${String(command[0])} error: ${payload.error || response.status}`);
    throw new Error("Persistent store request failed");
  }
  return payload.result as T;
}

async function readStoreFromRedis(): Promise<StoreShape> {
  return parseStore(await redisCommand<string | null>(["GET", REDIS_KEY]));
}

async function writeStoreToRedis(store: StoreShape): Promise<void> {
  await redisCommand(["SET", REDIS_KEY, JSON.stringify(store)]);
}

async function withRedisLock<T>(task: () => Promise<T>): Promise<T> {
  const token = crypto.randomUUID();
  const deadline = Date.now() + 9_000;
  let acquired = false;
  while (Date.now() < deadline) {
    const result = await redisCommand<string | null>([
      "SET",
      REDIS_LOCK_KEY,
      token,
      "NX",
      "PX",
      "6000",
    ]);
    if (result === "OK") {
      acquired = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 45 + crypto.randomInt(0, 60)));
  }
  if (!acquired) throw new Error("Timed out waiting for the persistent store lock");

  try {
    return await task();
  } finally {
    try {
      await redisCommand([
        "EVAL",
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
        "1",
        REDIS_LOCK_KEY,
        token,
      ]);
    } catch (error) {
      console.error("[store] failed to release Redis lock:", error);
    }
  }
}

async function readStoreFromFile(): Promise<StoreShape> {
  try {
    return parseStore(await fs.readFile(STORE_FILE, "utf8"));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return freshStore();
    throw error;
  }
}

async function writeStoreToFile(store: StoreShape): Promise<void> {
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

/* -------------------------------------------------------------------------- */
/*  Postgres backend (Neon)                                                   */
/*  One JSONB record per quote / order / payment attempt plus indexed scalar  */
/*  columns. Writes run inside a transaction guarded by an advisory lock.     */
/* -------------------------------------------------------------------------- */

const PG_SCHEMA_LOCK_ID = "782341901";
const PG_WRITE_LOCK_ID = "782341902";

const PG_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS iroko_quotes (
    quote_id text PRIMARY KEY,
    fingerprint text NOT NULL,
    draft_reference text NOT NULL,
    status text NOT NULL,
    used_for text,
    mode text NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL,
    record jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS iroko_quotes_fingerprint_idx ON iroko_quotes (fingerprint) WHERE status = 'active'`,
  `CREATE INDEX IF NOT EXISTS iroko_quotes_draft_reference_idx ON iroko_quotes (draft_reference)`,
  `CREATE INDEX IF NOT EXISTS iroko_quotes_expires_at_idx ON iroko_quotes (expires_at)`,
  `CREATE TABLE IF NOT EXISTS iroko_orders (
    reference text PRIMARY KEY,
    quote_id text NOT NULL UNIQUE,
    package_code text NOT NULL,
    merchant_reference text NOT NULL,
    status text NOT NULL,
    payment_method text NOT NULL,
    payment_status text NOT NULL,
    payment_reference text,
    created_at timestamptz NOT NULL,
    record jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS iroko_orders_package_code_idx ON iroko_orders (package_code)`,
  `CREATE INDEX IF NOT EXISTS iroko_orders_merchant_reference_idx ON iroko_orders (merchant_reference)`,
  `CREATE INDEX IF NOT EXISTS iroko_orders_payment_reference_idx ON iroko_orders (payment_reference)`,
  `CREATE INDEX IF NOT EXISTS iroko_orders_created_at_idx ON iroko_orders (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS iroko_payments (
    reference text PRIMARY KEY,
    order_reference text NOT NULL,
    quote_id text NOT NULL,
    status text NOT NULL,
    email text NOT NULL,
    amount numeric(14, 2) NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    record jsonb NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS iroko_payments_order_reference_idx ON iroko_payments (order_reference)`,
  `CREATE INDEX IF NOT EXISTS iroko_payments_quote_id_idx ON iroko_payments (quote_id)`,
  `CREATE INDEX IF NOT EXISTS iroko_payments_status_idx ON iroko_payments (status)`,
  `CREATE INDEX IF NOT EXISTS iroko_payments_created_at_idx ON iroko_payments (created_at)`,
];

type PgGlobal = typeof globalThis & {
  __irokoPg?: { url: string; pool: Pool };
  __irokoPgSchema?: { url: string; promise: Promise<void> };
};

function getPgPool(): { pool: Pool; url: string } {
  const url = getDatabaseUrl();
  if (!url) throw new Error("DATABASE_URL is not configured");
  const g = globalThis as PgGlobal;
  if (!g.__irokoPg || g.__irokoPg.url !== url) {
    const pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 12_000,
    });
    pool.on("error", (error: Error) => {
      console.error("[store] Postgres pool error:", error.message);
    });
    g.__irokoPg = { url, pool };
  }
  return g.__irokoPg;
}

async function ensurePgSchema(pool: Pool, url: string): Promise<void> {
  const g = globalThis as PgGlobal;
  if (g.__irokoPgSchema?.url === url) {
    await g.__irokoPgSchema.promise;
    return;
  }

  const promise = (async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [PG_SCHEMA_LOCK_ID]);
      for (const statement of PG_SCHEMA_STATEMENTS) {
        await client.query(statement);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  })();

  const entry = { url, promise };
  g.__irokoPgSchema = entry;
  try {
    await promise;
  } catch (error) {
    if (g.__irokoPgSchema === entry) g.__irokoPgSchema = undefined;
    throw error;
  }
}

async function loadStorePg(client: Pool | PoolClient): Promise<StoreShape> {
  const quotesResult = await client.query("SELECT record FROM iroko_quotes");
  const ordersResult = await client.query("SELECT record FROM iroko_orders");
  const paymentsResult = await client.query("SELECT record FROM iroko_payments");

  const quotes: Record<string, StoredQuote> = {};
  for (const row of quotesResult.rows) {
    const record = row.record as StoredQuote;
    quotes[record.quoteId] = record;
  }
  const orders: Record<string, StoredOrder> = {};
  for (const row of ordersResult.rows) {
    const record = row.record as StoredOrder;
    orders[record.reference] = record;
  }
  const payments: Record<string, StoredPaymentAttempt> = {};
  for (const row of paymentsResult.rows) {
    const record = row.record as StoredPaymentAttempt;
    payments[record.reference] = record;
  }

  return { quotes, orders, payments };
}

function diffRecords<T>(
  before: Record<string, T>,
  after: Record<string, T>,
): { upserts: T[]; deletes: string[] } {
  const upserts: T[] = [];
  for (const [key, record] of Object.entries(after)) {
    const previous = before[key];
    if (!previous || JSON.stringify(previous) !== JSON.stringify(record)) {
      upserts.push(record);
    }
  }
  const deletes = Object.keys(before).filter((key) => !(key in after));
  return { upserts, deletes };
}

async function persistStoreDiff(
  client: PoolClient,
  before: StoreShape,
  after: StoreShape,
): Promise<void> {
  const quoteDiff = diffRecords(before.quotes, after.quotes);
  for (const quote of quoteDiff.upserts) {
    await client.query(
      `INSERT INTO iroko_quotes
        (quote_id, fingerprint, draft_reference, status, used_for, mode, expires_at, created_at, record, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8::timestamptz, $9::jsonb, now())
       ON CONFLICT (quote_id) DO UPDATE SET
        fingerprint = EXCLUDED.fingerprint,
        draft_reference = EXCLUDED.draft_reference,
        status = EXCLUDED.status,
        used_for = EXCLUDED.used_for,
        mode = EXCLUDED.mode,
        expires_at = EXCLUDED.expires_at,
        created_at = EXCLUDED.created_at,
        record = EXCLUDED.record,
        updated_at = now()`,
      [
        quote.quoteId,
        quote.fingerprint,
        quote.draftReference,
        quote.status,
        quote.usedFor ?? null,
        quote.mode,
        quote.expiresAt,
        quote.createdAt,
        JSON.stringify(quote),
      ],
    );
  }
  if (quoteDiff.deletes.length > 0) {
    await client.query("DELETE FROM iroko_quotes WHERE quote_id = ANY($1::text[])", [
      quoteDiff.deletes,
    ]);
  }

  const orderDiff = diffRecords(before.orders, after.orders);
  for (const order of orderDiff.upserts) {
    await client.query(
      `INSERT INTO iroko_orders
        (reference, quote_id, package_code, merchant_reference, status, payment_method, payment_status, payment_reference, created_at, record, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, $10::jsonb, now())
       ON CONFLICT (reference) DO UPDATE SET
        quote_id = EXCLUDED.quote_id,
        package_code = EXCLUDED.package_code,
        merchant_reference = EXCLUDED.merchant_reference,
        status = EXCLUDED.status,
        payment_method = EXCLUDED.payment_method,
        payment_status = EXCLUDED.payment_status,
        payment_reference = EXCLUDED.payment_reference,
        created_at = EXCLUDED.created_at,
        record = EXCLUDED.record,
        updated_at = now()`,
      [
        order.reference,
        order.quoteId,
        order.travella.packageCode,
        order.travella.merchantReference,
        order.travella.status,
        order.payment?.method ?? "pay_on_delivery",
        order.payment?.status ?? "due_on_delivery",
        order.payment?.reference ?? null,
        order.createdAt,
        JSON.stringify(order),
      ],
    );
  }
  if (orderDiff.deletes.length > 0) {
    await client.query("DELETE FROM iroko_orders WHERE reference = ANY($1::text[])", [
      orderDiff.deletes,
    ]);
  }

  const paymentDiff = diffRecords(before.payments, after.payments);
  for (const attempt of paymentDiff.upserts) {
    await client.query(
      `INSERT INTO iroko_payments
        (reference, order_reference, quote_id, status, email, amount, created_at, updated_at, record)
       VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8::timestamptz, $9::jsonb)
       ON CONFLICT (reference) DO UPDATE SET
        order_reference = EXCLUDED.order_reference,
        quote_id = EXCLUDED.quote_id,
        status = EXCLUDED.status,
        email = EXCLUDED.email,
        amount = EXCLUDED.amount,
        created_at = EXCLUDED.created_at,
        updated_at = EXCLUDED.updated_at,
        record = EXCLUDED.record`,
      [
        attempt.reference,
        attempt.orderReference,
        attempt.quoteId,
        attempt.status,
        attempt.email,
        attempt.amount,
        attempt.createdAt,
        attempt.updatedAt,
        JSON.stringify(attempt),
      ],
    );
  }
  if (paymentDiff.deletes.length > 0) {
    await client.query("DELETE FROM iroko_payments WHERE reference = ANY($1::text[])", [
      paymentDiff.deletes,
    ]);
  }
}

async function readStoreFromPostgres(): Promise<StoreShape> {
  const { pool, url } = getPgPool();
  await ensurePgSchema(pool, url);
  return loadStorePg(pool);
}

async function mutateStorePostgres<T>(mutator: (store: StoreShape) => T | Promise<T>): Promise<T> {
  const { pool, url } = getPgPool();
  await ensurePgSchema(pool, url);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [PG_WRITE_LOCK_ID]);
    const before = await loadStorePg(client);
    const store = structuredClone(before);
    const result = await mutator(store);
    prune(store);
    await persistStoreDiff(client, before, store);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function readStore(): Promise<StoreShape> {
  if (getDatabaseUrl()) return readStoreFromPostgres();
  if (getRedisConfig()) return readStoreFromRedis();
  return readStoreFromFile();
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
 * Serialises read-modify-write cycles inside this Node process, and across
 * serverless instances when Redis is configured (short distributed lock).
 * File writes use a temp file + rename so a crash cannot leave partial JSON.
 */
export function mutateStore<T>(mutator: (store: StoreShape) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    if (getDatabaseUrl()) {
      return mutateStorePostgres(mutator);
    }
    if (getRedisConfig()) {
      return withRedisLock(async () => {
        const store = await readStoreFromRedis();
        const result = await mutator(store);
        prune(store);
        await writeStoreToRedis(store);
        return result;
      });
    }

    const store = await readStoreFromFile();
    const result = await mutator(store);
    prune(store);
    await writeStoreToFile(store);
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
