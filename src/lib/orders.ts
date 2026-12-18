import "server-only";

import crypto from "node:crypto";
import { isServedDestination } from "@/data/locations";
import { getProductById, type Product } from "@/data/products";
import { ApiError } from "./api-error";
import { formatNaira, normalizeReference } from "./format";
import {
  generateOrderReference,
  mutateStore,
  orderStatusFromCheckpoints,
  readStore,
  type CustomerDetails,
  type DestinationDetails,
  type OrderItem,
  type OrderPaymentInfo,
  type PaymentMethod,
  type QuoteLine,
  type StoreShape,
  type StoredOrder,
  type StoredQuote,
} from "./store";
import {
  createPackage,
  createQuote,
  getPackage,
  TravellaError,
  type TravellaCheckpoint,
  type TravellaPackage,
  type TravellaQuote,
  type TravellaQuoteBreakdown,
} from "./travella";

const MAX_LINE_QUANTITY = 20;
const LOW_STOCK_CAP = 20;

/* -------------------------------------------------------------------------- */
/*  Cart + destination helpers                                                */
/* -------------------------------------------------------------------------- */

export interface CartLine {
  product: Product;
  quantity: number;
  lineTotal: number;
}

export interface ResolvedCart {
  lines: CartLine[];
  normalized: QuoteLine[];
  subtotal: number;
  weightKg: number;
  itemCount: number;
}

export function resolveCart(items: QuoteLine[]): ResolvedCart {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, "EMPTY_CART", "Your cart is empty. Add something before checking out.");
  }

  const merged = new Map<string, number>();
  for (const item of items) {
    if (!item || typeof item.productId !== "string" || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ApiError(400, "INVALID_CART", "One of the cart items is not valid.");
    }
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }

  const lines: CartLine[] = [];
  const normalized: QuoteLine[] = [];
  let subtotal = 0;
  let weightKg = 0;
  let itemCount = 0;

  for (const [productId, quantity] of merged) {
    const product = getProductById(productId);
    if (!product) {
      throw new ApiError(400, "PRODUCT_NOT_FOUND", "A product in your cart is no longer stocked. Remove it and try again.");
    }
    const maxAllowed = Math.min(product.stock, LOW_STOCK_CAP);
    if (quantity > maxAllowed) {
      throw new ApiError(
        400,
        "QUANTITY_LIMIT",
        `Only ${maxAllowed} × ${product.name} can be ordered at a time.`,
      );
    }
    if (quantity > MAX_LINE_QUANTITY) {
      throw new ApiError(400, "QUANTITY_LIMIT", `The most we can send of one item is ${MAX_LINE_QUANTITY}.`);
    }
    const lineTotal = product.price * quantity;
    lines.push({ product, quantity, lineTotal });
    normalized.push({ productId: product.id, quantity });
    subtotal += lineTotal;
    weightKg += product.weightKg * quantity;
    itemCount += quantity;
  }

  subtotal = Math.round(subtotal);
  weightKg = Math.round(weightKg * 100) / 100;

  return { lines, normalized, subtotal, weightKg, itemCount };
}

export interface DestinationInput {
  address: string;
  city: string;
  state: string;
  landmark?: string;
}

function clean(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeDestination(input: DestinationInput): DestinationDetails {
  const address = clean(input.address ?? "");
  const city = clean(input.city ?? "");
  const state = clean(input.state ?? "");
  const landmark = input.landmark ? clean(input.landmark) : "";

  if (address.length < 6) {
    throw new ApiError(400, "INVALID_DESTINATION", "Enter a full street address for the delivery.", {
      address: "Enter a full street address (at least 6 characters).",
    });
  }
  if (!state || !city) {
    throw new ApiError(400, "INVALID_DESTINATION", "Choose your delivery state and city.", {
      state: !state ? "Choose a state." : "",
      city: !city ? "Choose a city." : "",
    });
  }
  if (!isServedDestination(state, city)) {
    throw new ApiError(
      400,
      "DESTINATION_NOT_SERVED",
      `We do not have a Travella rate for ${city || "that city"}, ${state || "that state"} yet. Choose another city or contact us.`,
    );
  }

  return {
    address,
    city,
    state,
    country: "Nigeria",
    ...(landmark ? { landmark } : {}),
  };
}

export function normalizeCustomer(input: CustomerDetails): CustomerDetails {
  const fullName = clean(input.fullName ?? "");
  const email = (input.email ?? "").trim().toLowerCase();
  const phone = clean(input.phone ?? "");
  const notes = input.notes ? input.notes.trim().slice(0, 600) : "";

  const fields: Record<string, string> = {};
  if (fullName.length < 2) fields.fullName = "Enter the name of the person receiving the order.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fields.email = "Enter a valid email address.";
  const digits = phone.replace(/\D/g, "");
  if (!/^\+?[0-9()\-\s]{7,20}$/.test(phone) || digits.length < 10 || digits.length > 15) {
    fields.phone = "Enter a phone number the delivery rider can reach, e.g. 0803 123 4567.";
  }
  if (Object.keys(fields).length > 0) {
    throw new ApiError(400, "INVALID_CUSTOMER", "Check your contact details and try again.", fields);
  }

  return { fullName, email, phone, ...(notes ? { notes } : {}) };
}

/* -------------------------------------------------------------------------- */
/*  Fingerprints + descriptions                                               */
/* -------------------------------------------------------------------------- */

export function quoteFingerprint(
  items: QuoteLine[],
  destination: DestinationInput | DestinationDetails,
  phone: string,
): string {
  const sortedItems = [...items]
    .map((i) => ({ productId: i.productId, quantity: i.quantity }))
    .sort((a, b) => a.productId.localeCompare(b.productId));
  const payload = {
    items: sortedItems,
    address: clean(destination.address).toLowerCase(),
    city: clean(destination.city).toLowerCase(),
    state: clean(destination.state).toLowerCase(),
    landmark: destination.landmark ? clean(destination.landmark).toLowerCase() : "",
    phone: phone.replace(/\D/g, ""),
  };
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function buildPackageDescription(reference: string, lines: CartLine[]): string {
  const parts = lines.map((l) => `${l.quantity} x ${l.product.name}`);
  let description = `${reference}: ${parts.join(", ")}`;
  if (description.length > 230) {
    description = `${reference}: ${parts.slice(0, 3).join(", ")} and ${parts.length - 3} more line(s)`;
  }
  return description.slice(0, 250);
}

/* -------------------------------------------------------------------------- */
/*  Travella error translation                                                */
/* -------------------------------------------------------------------------- */

function translateTravellaError(error: unknown, stage: "quote" | "package"): never {
  if (error instanceof ApiError) throw error;
  if (!(error instanceof TravellaError)) {
    console.error(`[travella:${stage}] unexpected error`, error);
    throw new ApiError(502, "TRAVELLA_ERROR", "The delivery service returned an unexpected error. Please try again.");
  }

  console.error(`[travella:${stage}] ${error.status} ${error.code}: ${error.message}`);

  if (error.status === 402) {
    throw new ApiError(
      402,
      "DELIVERY_WALLET_LOW",
      "Our delivery wallet cannot cover this booking right now, so nothing was charged. Please try again shortly.",
    );
  }
  if (error.status === 429) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many delivery requests in a short time. Wait a moment and try again.",
    );
  }
  if (error.code === "QUOTE_MODE_MISMATCH") {
    throw new ApiError(
      409,
      "QUOTE_MODE_MISMATCH",
      "That quote was created in a different Travella mode. Refresh the delivery quote and try again.",
    );
  }
  if (error.status === 409 && stage === "package") {
    throw new ApiError(
      409,
      error.code,
      error.message || "That delivery quote has already been used or conflicts with an existing booking. Refresh the quote.",
    );
  }
  if (error.status === 400 || error.status === 404 || error.status === 409 || error.status === 422) {
    throw new ApiError(error.status, error.code, error.message);
  }
  if (error.status === 401 || error.status === 403) {
    throw new ApiError(
      502,
      "TRAVELLA_AUTH",
      "The store's delivery account could not be authorised. Please try again later.",
    );
  }
  throw new ApiError(
    error.status >= 500 ? 502 : error.status || 502,
    error.code,
    "The delivery service is unavailable right now. Please try again.",
  );
}

/* -------------------------------------------------------------------------- */
/*  Quotes                                                                    */
/* -------------------------------------------------------------------------- */

export interface DeliveryQuoteView {
  quoteId: string;
  price: number;
  currency: string;
  deliveryType: string;
  route: string;
  weightKg: number;
  expiresAt: string;
  status: string;
  mode: "live" | "test";
  test: boolean;
  quoteFeeCharged?: number;
  breakdown: TravellaQuoteBreakdown;
  draftReference: string;
  pricing: {
    subtotal: number;
    itemCount: number;
    weightKg: number;
  };
  origin: { city: string; state: string };
  destination: { city: string; state: string };
  reused: boolean;
}

function quoteRoute(quote: TravellaQuote): string {
  const from = quote.origin?.city || "Akure";
  const to = quote.destination?.city || "your city";
  return quote.breakdown?.route || (from === to ? `${from} intra-city` : `${from}-${to}`);
}

export function toQuoteView(record: StoredQuote, reused = false): DeliveryQuoteView {
  return {
    quoteId: record.quoteId,
    price: record.quote.price,
    currency: record.quote.currency || "NGN",
    deliveryType: record.quote.deliveryType,
    route: quoteRoute(record.quote),
    weightKg: record.quote.weightKg ?? record.weightKg,
    expiresAt: record.expiresAt,
    status: record.status,
    mode: record.mode,
    test: record.mode === "test" || Boolean(record.quote.isTest),
    quoteFeeCharged: record.quoteFeeCharged,
    breakdown: record.quote.breakdown ?? { subtotal: record.quote.price, total: record.quote.price },
    draftReference: record.draftReference,
    pricing: {
      subtotal: record.subtotal,
      itemCount: record.items.reduce((sum, i) => sum + i.quantity, 0),
      weightKg: record.weightKg,
    },
    origin: {
      city: record.quote.origin?.city || "Akure",
      state: record.quote.origin?.state || "Ondo",
    },
    destination: { city: record.destination.city, state: record.destination.state },
    reused,
  };
}

export interface CreateQuoteRequest {
  items: QuoteLine[];
  destination: DestinationInput;
  phone: string;
}

export async function createDeliveryQuote(input: CreateQuoteRequest): Promise<DeliveryQuoteView> {
  const cart = resolveCart(input.items);
  const destination = normalizeDestination(input.destination);
  const phone = clean(input.phone ?? "");
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    throw new ApiError(400, "INVALID_PHONE", "Enter the delivery phone number before getting a quote.", {
      phone: "Enter a valid delivery phone number.",
    });
  }

  const fingerprint = quoteFingerprint(cart.normalized, destination, phone);
  const store = await readStore();
  const now = Date.now();
  const reusable = Object.values(store.quotes).find(
    (q) => q.status === "active" && q.fingerprint === fingerprint && new Date(q.expiresAt).getTime() > now,
  );
  if (reusable) {
    return toQuoteView(reusable, true);
  }

  const draftReference = generateOrderReference(store);
  const packageDescription = buildPackageDescription(draftReference, cart.lines);

  let result;
  try {
    result = await createQuote(
      {
        deliveryAddress: destination.address,
        deliveryCity: destination.city,
        deliveryState: destination.state,
        deliveryCountry: destination.country,
        deliveryContactNumber: phone,
        packageDescription,
        weightKg: cart.weightKg,
        merchantReference: draftReference,
      },
      `quote-${draftReference}`,
    );
  } catch (error) {
    translateTravellaError(error, "quote");
  }

  const quote = result.quote;
  const quotedAt = new Date().toISOString();
  const fallbackExpiry = new Date(Date.now() + 24 * 3600_000).toISOString();
  const record: StoredQuote = {
    quoteId: quote.quoteId,
    fingerprint,
    draftReference,
    createdAt: quotedAt,
    expiresAt: quote.expiresAt || fallbackExpiry,
    status: "active",
    mode: result.billing?.mode ?? (quote.isTest ? "test" : "live"),
    quote,
    quoteFeeCharged: result.billing?.quoteFeeCharged,
    subtotal: cart.subtotal,
    weightKg: cart.weightKg,
    items: cart.normalized,
    destination,
    phone,
    packageDescription,
  };

  await mutateStore((draft) => {
    draft.quotes[record.quoteId] = record;
  });

  return toQuoteView(record, false);
}

/* -------------------------------------------------------------------------- */
/*  Orders                                                                    */
/* -------------------------------------------------------------------------- */

export interface PlaceOrderRequest {
  quoteId: string;
  items: QuoteLine[];
  customer: CustomerDetails;
  destination: DestinationInput;
  paymentMethod?: PaymentMethod;
  /** Ask Paystack checkout to abandon a stale pending session and start a fresh one. */
  restartPayment?: boolean;
}

export interface ValidatedCheckout {
  quote: StoredQuote;
  cart: ResolvedCart;
  customer: CustomerDetails;
  destination: DestinationDetails;
  fingerprint: string;
  existingOrder?: StoredOrder;
}

/**
 * Shared request validation for both payment methods. When an order already
 * exists for the quote it is returned so retries are idempotent.
 */
export function validateCheckout(store: StoreShape, input: PlaceOrderRequest): ValidatedCheckout {
  const quoteId = (input.quoteId ?? "").trim();
  if (!quoteId) {
    throw new ApiError(400, "QUOTE_REQUIRED", "Get a delivery quote before placing your order.");
  }

  const customer = normalizeCustomer(input.customer);
  const destination = normalizeDestination(input.destination);
  const cart = resolveCart(input.items);
  const fingerprint = quoteFingerprint(cart.normalized, destination, customer.phone);

  const quote = store.quotes[quoteId];
  if (!quote) {
    throw new ApiError(404, "QUOTE_NOT_FOUND", "We could not find that delivery quote. Refresh the quote and try again.");
  }

  const existingForQuote =
    Object.values(store.orders).find((o) => o.quoteId === quoteId) ??
    (quote.usedFor ? store.orders[quote.usedFor] : undefined);
  if (existingForQuote) {
    return { quote, cart, customer, destination, fingerprint, existingOrder: existingForQuote };
  }

  if (quote.status === "used") {
    throw new ApiError(
      409,
      "QUOTE_ALREADY_USED",
      "That delivery quote has already been used. Refresh the quote to place another order.",
    );
  }
  if (new Date(quote.expiresAt).getTime() <= Date.now()) {
    throw new ApiError(410, "QUOTE_EXPIRED", "This delivery quote has expired. Refresh it to continue.");
  }
  if (quote.fingerprint !== fingerprint) {
    throw new ApiError(
      409,
      "QUOTE_MISMATCH",
      "Your cart, phone or delivery address changed after the quote was created. Refresh the quote before placing the order.",
    );
  }

  return { quote, cart, customer, destination, fingerprint };
}

export interface BuildOrderInput {
  reference: string;
  createdAt?: string;
  customer: CustomerDetails;
  destination: DestinationDetails;
  cart: ResolvedCart;
  quote: StoredQuote;
  pkg: TravellaPackage;
  payment: OrderPaymentInfo;
}

/** Builds the stored order snapshot from a booked Travella package. */
export function buildOrderRecord(input: BuildOrderInput): StoredOrder {
  const { reference, customer, destination, cart, quote, pkg, payment } = input;
  const createdAt = input.createdAt ?? new Date().toISOString();
  const orderItems: OrderItem[] = cart.lines.map(({ product, quantity, lineTotal }) => ({
    productId: product.id,
    slug: product.slug,
    name: product.name,
    sku: product.sku,
    image: product.image,
    unitPrice: product.price,
    quantity,
    weightKg: product.weightKg,
    lineTotal,
  }));

  const deliveryFee = quote.quote.price;
  const total = cart.subtotal + deliveryFee;

  return {
    reference,
    createdAt,
    customer,
    destination,
    items: orderItems,
    subtotal: cart.subtotal,
    deliveryFee,
    total,
    currency: "NGN",
    weightKg: cart.weightKg,
    packageDescription: quote.packageDescription,
    quoteId: quote.quoteId,
    travella: {
      mode: quote.mode,
      packageCode: pkg.packageCode,
      packageId: pkg.id,
      status: pkg.status || "pending",
      paymentStatus: pkg.paymentStatus,
      cost: typeof pkg.cost === "number" ? pkg.cost : deliveryFee,
      deliveryType: pkg.deliveryType || quote.quote.deliveryType,
      merchantReference: pkg.merchantReference || reference,
      isTest: pkg.isTest ?? quote.mode === "test",
    },
    tracking: {
      status: pkg.status || "pending",
      paymentStatus: pkg.paymentStatus,
      checkpoints: Array.isArray(pkg.checkpoints) ? pkg.checkpoints : [],
      pickupCity: pkg.pickupCity ?? quote.quote.origin?.city ?? "Akure",
      pickupState: pkg.pickupState ?? quote.quote.origin?.state ?? "Ondo",
      deliveryCity: pkg.deliveryCity,
      deliveryType: pkg.deliveryType || quote.quote.deliveryType,
      cost: typeof pkg.cost === "number" ? pkg.cost : deliveryFee,
      isTest: pkg.isTest ?? quote.mode === "test",
      updatedAt: pkg.updatedAt || createdAt,
      lastSyncedAt: createdAt,
      source: "booking",
    },
    payment,
  };
}

/**
 * Pay-on-delivery booking. The Travella package is booked immediately and the
 * customer pays the rider on arrival. Paystack prepayments go through
 * startPaystackCheckout / finalizePaystackPayment in payments.ts instead.
 */
export async function placeOrder(input: PlaceOrderRequest): Promise<StoredOrder> {
  if ((input.paymentMethod ?? "pay_on_delivery") !== "pay_on_delivery") {
    throw new ApiError(400, "USE_PAYMENT_FLOW", "Paystack orders must be started through the payment flow.");
  }

  const store = await readStore();
  const validated = validateCheckout(store, input);
  if (validated.existingOrder) return validated.existingOrder;

  const { quote, cart, customer, destination } = validated;

  // The draft reference was allocated before the quote call and is unique across quotes and orders.
  if (store.orders[quote.draftReference]) {
    throw new ApiError(409, "REFERENCE_CONFLICT", "That order reference is already in use. Refresh the quote and try again.");
  }

  let booking;
  try {
    booking = await createPackage(quote.quoteId, `package-${quote.quoteId}`);
  } catch (error) {
    translateTravellaError(error, "package");
  }

  const order = buildOrderRecord({
    reference: quote.draftReference,
    customer,
    destination,
    cart,
    quote,
    pkg: booking.package,
    payment: { method: "pay_on_delivery", status: "due_on_delivery" },
  });

  return mutateStore((locked) => {
    // A concurrent request or a retry may already have saved this order.
    const already =
      Object.values(locked.orders).find((o) => o.quoteId === quote.quoteId) ?? locked.orders[order.reference];
    if (already) return already;

    const lockedQuote = locked.quotes[quote.quoteId];
    if (lockedQuote) {
      lockedQuote.status = "used";
      lockedQuote.usedFor = order.reference;
    }
    locked.orders[order.reference] = order;
    return order;
  });
}

/* -------------------------------------------------------------------------- */
/*  Reading and refreshing orders                                             */
/* -------------------------------------------------------------------------- */

export function findOrderInStore(
  store: Awaited<ReturnType<typeof readStore>>,
  reference: string,
): StoredOrder | null {
  const normalized = normalizeReference(reference);
  if (!normalized) return null;
  if (store.orders[normalized]) return store.orders[normalized];
  const match = Object.values(store.orders).find(
    (o) =>
      o.travella.packageCode.toUpperCase() === normalized ||
      o.quoteId.toUpperCase() === normalized ||
      o.travella.merchantReference.toUpperCase() === normalized,
  );
  return match ?? null;
}

export async function getStoredOrder(reference: string): Promise<StoredOrder | null> {
  const store = await readStore();
  return findOrderInStore(store, reference);
}

export interface OrderView extends StoredOrder {
  trackingLive: boolean;
  trackingWarning?: string;
}

export async function getOrderWithTracking(reference: string): Promise<OrderView | null> {
  const order = await getStoredOrder(reference);
  if (!order) return null;

  try {
    const pkg = await getPackage(order.travella.packageCode || order.travella.packageId);
    const checkpoints: TravellaCheckpoint[] = Array.isArray(pkg.checkpoints) ? pkg.checkpoints : [];
    const status = pkg.status || orderStatusFromCheckpoints(checkpoints) || order.travella.status;
    const syncedAt = new Date().toISOString();

    const updated = await mutateStore((store) => {
      const current = store.orders[order.reference];
      if (!current) return null;
      current.travella.status = status;
      if (pkg.paymentStatus) current.travella.paymentStatus = pkg.paymentStatus;
      current.tracking = {
        ...current.tracking,
        status,
        paymentStatus: pkg.paymentStatus ?? current.tracking.paymentStatus,
        checkpoints,
        pickupCity: pkg.pickupCity ?? current.tracking.pickupCity,
        pickupState: pkg.pickupState ?? current.tracking.pickupState,
        deliveryCity: pkg.deliveryCity ?? current.tracking.deliveryCity,
        deliveryType: pkg.deliveryType ?? current.tracking.deliveryType,
        cost: typeof pkg.cost === "number" ? pkg.cost : current.tracking.cost,
        isTest: pkg.isTest ?? current.tracking.isTest,
        updatedAt: pkg.updatedAt ?? current.tracking.updatedAt,
        lastSyncedAt: syncedAt,
        source: "travella",
      };
      return current;
    });

    if (!updated) return null;
    return { ...updated, trackingLive: true };
  } catch (error) {
    console.error(`[orders] live tracking refresh failed for ${order.reference}:`, error);
    return {
      ...order,
      trackingLive: false,
      trackingWarning: "Live tracking is temporarily unavailable. Showing the last update we stored.",
    };
  }
}

export interface WebhookStatusEvent {
  packageCode?: string;
  merchantReference?: string;
  status?: string;
  updatedAt?: string;
  test?: boolean;
}

export async function applyWebhookStatus(event: WebhookStatusEvent): Promise<string | null> {
  return mutateStore((store) => {
    const order = Object.values(store.orders).find((o) => {
      if (typeof event.test === "boolean" && (o.travella.mode === "test") !== event.test) return false;
      return (
        (event.packageCode && o.travella.packageCode === event.packageCode) ||
        (event.merchantReference && o.travella.merchantReference === event.merchantReference)
      );
    });
    if (!order) return null;

    if (event.status) {
      order.travella.status = event.status;
      order.tracking.status = event.status;
    }
    order.tracking.source = "webhook";
    if (event.updatedAt) order.tracking.updatedAt = event.updatedAt;
    order.lastWebhookAt = new Date().toISOString();
    return order.reference;
  });
}

/** Used by the confirmation screen for a readable price in server-rendered copy. */
export function orderTotalLabel(order: Pick<StoredOrder, "total">): string {
  return formatNaira(order.total);
}

export type { TravellaQuote };
