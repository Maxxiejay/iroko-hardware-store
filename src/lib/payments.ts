import "server-only";

import { ApiError } from "./api-error";
import { formatNaira } from "./format";
import {
  buildOrderRecord,
  quoteFingerprint,
  resolveCart,
  validateCheckout,
  type PlaceOrderRequest,
} from "./orders";
import {
  getPaystackMode,
  initializeTransaction,
  isPaystackConfigured,
  PaystackError,
  refundTransaction,
  verifyTransaction,
  type InitializedTransaction,
  type VerifiedTransaction,
} from "./paystack";
import {
  generatePaymentReference,
  mutateStore,
  readStore,
  type PaymentAttemptStatus,
  type QuoteLine,
  type StoredOrder,
  type StoredPaymentAttempt,
} from "./store";
import { createPackage, getWallet, TravellaError } from "./travella";

const PAYMENT_REUSE_WINDOW_MS = 30 * 60_000;

/* -------------------------------------------------------------------------- */
/*  Small in-process keyed lock (single-instance store)                       */
/* -------------------------------------------------------------------------- */

const locks = new Map<string, Promise<unknown>>();

async function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = (locks.get(key) ?? Promise.resolve()) as Promise<unknown>;
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chain = previous.then(() => current);
  locks.set(key, chain);
  await previous.catch(() => undefined);
  try {
    return await task();
  } finally {
    release();
    if (locks.get(key) === chain) locks.delete(key);
  }
}

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

/* -------------------------------------------------------------------------- */
/*  Public view types                                                         */
/* -------------------------------------------------------------------------- */

export interface PaymentSessionView {
  reference: string;
  accessCode: string;
  authorizationUrl: string;
  amount: number;
  currency: "NGN";
  email: string;
  mode: "live" | "test";
}

export type StartPaystackResult =
  | { kind: "order"; order: StoredOrder }
  | { kind: "payment"; payment: PaymentSessionView };

export type FinalizePaymentResult =
  | { status: "paid"; order: StoredOrder }
  | {
      status: "refund_pending" | "refunded" | "refund_failed";
      message: string;
      paymentReference: string;
    };

function isRefundStatus(status: PaymentAttemptStatus): boolean {
  return status === "refund_pending" || status === "refunded" || status === "refund_failed";
}

function toPaymentSession(attempt: StoredPaymentAttempt): PaymentSessionView {
  if (!attempt.accessCode || !attempt.authorizationUrl) {
    throw new ApiError(
      503,
      "PAYMENT_NOT_READY",
      "Your payment session is still starting. Please try again in a moment.",
    );
  }
  return {
    reference: attempt.reference,
    accessCode: attempt.accessCode,
    authorizationUrl: attempt.authorizationUrl,
    amount: attempt.amount,
    currency: attempt.currency,
    email: attempt.email,
    mode: getPaystackMode(),
  };
}

/* -------------------------------------------------------------------------- */
/*  Start a Paystack payment                                                  */
/* -------------------------------------------------------------------------- */

export async function startPaystackCheckout(input: PlaceOrderRequest): Promise<StartPaystackResult> {
  if (!isPaystackConfigured()) {
    throw new ApiError(
      503,
      "PAYSTACK_NOT_CONFIGURED",
      "Pay before delivery isn't available right now. Choose pay on delivery to place your order.",
    );
  }
  return withLock(`pay-init:${(input.quoteId ?? "").trim()}`, () => startPaystackCheckoutLocked(input));
}

async function startPaystackCheckoutLocked(input: PlaceOrderRequest): Promise<StartPaystackResult> {
  const store = await readStore();
  const validated = validateCheckout(store, input);
  if (validated.existingOrder) {
    return { kind: "order", order: validated.existingOrder };
  }

  const { quote, cart, customer, destination, fingerprint } = validated;
  const total = cart.subtotal + quote.quote.price;

  const beingConfirmed = Object.values(store.payments).find(
    (p) => p.quoteId === quote.quoteId && p.status === "booking",
  );
  if (beingConfirmed) {
    throw new ApiError(
      409,
      "PAYMENT_IN_PROGRESS",
      "Your payment is already being confirmed. Please wait a moment and try again.",
    );
  }

  // Reuse a recent, still-pending session for this exact quote so opening the
  // Paystack popup twice never creates two chargeable transactions. If Paystack
  // reported an error on the previous session, the client asks for a fresh one.
  const reusable = input.restartPayment
    ? undefined
    : Object.values(store.payments)
        .filter(
          (p) =>
            p.quoteId === quote.quoteId &&
            (p.status === "pending" || p.status === "initializing") &&
            p.accessCode &&
            p.authorizationUrl &&
            p.email === customer.email &&
            p.amount === total,
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  if (reusable && Date.now() - new Date(reusable.createdAt).getTime() < PAYMENT_REUSE_WINDOW_MS) {
    return { kind: "payment", payment: toPaymentSession(reusable) };
  }

  // Before charging the customer, make sure the store's Travella wallet can
  // actually pay for the delivery. This avoids taking money we cannot book.
  try {
    const { wallet } = await getWallet();
    if (wallet.balance < quote.quote.price) {
      console.error(
        `[payments] delivery wallet low: balance=${wallet.balance} required=${quote.quote.price} quote=${quote.quoteId}`,
      );
      throw new ApiError(
        503,
        "DELIVERY_WALLET_LOW",
        "Pay before delivery is temporarily unavailable because our delivery wallet is low. Choose pay on delivery or try again shortly.",
      );
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("[payments] delivery wallet check failed:", error);
    throw new ApiError(
      503,
      "DELIVERY_WALLET_CHECK_FAILED",
      "We couldn't confirm delivery capacity for prepayment just now. Choose pay on delivery or try again shortly.",
    );
  }

  const createdAt = new Date().toISOString();

  // Reserve the payment reference and snapshot everything before calling Paystack.
  const reservation = await mutateStore((draft) => {
    const existing = Object.values(draft.orders).find((o) => o.quoteId === quote.quoteId);
    if (existing) return { kind: "order" as const, order: existing };

    const currentQuote = draft.quotes[quote.quoteId];
    if (!currentQuote) {
      throw new ApiError(404, "QUOTE_NOT_FOUND", "We could not find that delivery quote. Refresh the quote and try again.");
    }
    if (currentQuote.status === "used") {
      throw new ApiError(409, "QUOTE_ALREADY_USED", "That delivery quote has already been used. Refresh the quote to place another order.");
    }
    if (new Date(currentQuote.expiresAt).getTime() <= Date.now()) {
      throw new ApiError(410, "QUOTE_EXPIRED", "This delivery quote has expired. Refresh it to continue.");
    }
    if (currentQuote.fingerprint !== fingerprint) {
      throw new ApiError(
        409,
        "QUOTE_MISMATCH",
        "Your cart, phone or delivery address changed after the quote was created. Refresh the quote before placing the order.",
      );
    }
    if (draft.orders[currentQuote.draftReference]) {
      throw new ApiError(409, "REFERENCE_CONFLICT", "That order reference is already in use. Refresh the quote and try again.");
    }

    // Any older attempt for this quote is stale once we start a fresh session.
    for (const attempt of Object.values(draft.payments)) {
      if (
        attempt.quoteId === currentQuote.quoteId &&
        (attempt.status === "pending" || attempt.status === "initializing")
      ) {
        attempt.status = "abandoned";
        attempt.updatedAt = createdAt;
        attempt.error = "Superseded by a new payment session.";
      }
    }

    const reference = generatePaymentReference(draft, currentQuote.draftReference);
    const record: StoredPaymentAttempt = {
      reference,
      orderReference: currentQuote.draftReference,
      quoteId: currentQuote.quoteId,
      amount: total,
      currency: "NGN",
      email: customer.email,
      customer,
      destination,
      items: cart.normalized as QuoteLine[],
      subtotal: cart.subtotal,
      deliveryFee: currentQuote.quote.price,
      weightKg: cart.weightKg,
      packageDescription: currentQuote.packageDescription,
      status: "initializing",
      createdAt,
      updatedAt: createdAt,
    };
    draft.payments[reference] = record;
    return { kind: "attempt" as const, attempt: record };
  });

  if (reservation.kind === "order") {
    return { kind: "order", order: reservation.order };
  }

  const attempt = reservation.attempt;

  let initialized: InitializedTransaction;
  try {
    initialized = await initializeTransaction({
      email: attempt.email,
      amountKobo: attempt.amount * 100,
      reference: attempt.reference,
      callbackUrl: `${getSiteUrl()}/api/payments/paystack/callback`,
      metadata: {
        order_reference: attempt.orderReference,
        quote_id: attempt.quoteId,
        store: "Iroko Supply Co.",
      },
    });
  } catch (error) {
    const status = error instanceof PaystackError ? error.status : 502;
    console.error(
      `[payments] Paystack initialize failed for ${attempt.reference}:`,
      error instanceof Error ? error.message : error,
    );
    await setAttempt(
      attempt.reference,
      (p) => {
        if (p.status === "initializing") {
          p.status = "failed";
          p.error = "Paystack could not start the payment session.";
          p.updatedAt = new Date().toISOString();
        }
      },
    );
    if (status === 429) {
      throw new ApiError(429, "PAYSTACK_RATE_LIMITED", "Paystack is busy right now. Please wait a moment and try again.");
    }
    throw new ApiError(
      502,
      "PAYSTACK_INIT_FAILED",
      "We couldn't start your Paystack payment. Please try again or choose pay on delivery.",
    );
  }

  if (initialized.reference !== attempt.reference) {
    console.error(
      `[payments] Paystack returned an unexpected reference (${initialized.reference}) for ${attempt.reference}`,
    );
    await setAttempt(attempt.reference, (p) => {
      p.status = "failed";
      p.error = "Paystack returned an unexpected transaction reference.";
      p.updatedAt = new Date().toISOString();
    });
    throw new ApiError(502, "PAYSTACK_REFERENCE_MISMATCH", "Paystack returned an unexpected response. Please try again.");
  }

  const updated = await setAttempt(attempt.reference, (p) => {
    if (p.status === "initializing") {
      p.status = "pending";
      p.accessCode = initialized.accessCode;
      p.authorizationUrl = initialized.authorizationUrl;
      p.updatedAt = new Date().toISOString();
    }
  });

  return { kind: "payment", payment: toPaymentSession(updated) };
}

/* -------------------------------------------------------------------------- */
/*  Payment attempt helpers                                                   */
/* -------------------------------------------------------------------------- */

async function setAttempt(
  reference: string,
  mutate: (attempt: StoredPaymentAttempt) => void,
): Promise<StoredPaymentAttempt> {
  return mutateStore((store) => {
    const attempt = store.payments[reference];
    if (!attempt) {
      throw new ApiError(404, "PAYMENT_NOT_FOUND", "We couldn't find that payment session.");
    }
    mutate(attempt);
    return { ...attempt };
  });
}

function describeBookingError(error: unknown): string {
  if (error instanceof TravellaError) {
    console.error(`[payments] Travella booking failed: ${error.status} ${error.code}: ${error.message}`);
    return error.status === 402
      ? "The store's delivery wallet could not cover this booking."
      : error.message || "Travella rejected the booking.";
  }
  console.error("[payments] unexpected Travella booking error:", error);
  return "The delivery service returned an unexpected error.";
}

class BookingError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "BookingError";
    this.code = code;
  }
}

/* -------------------------------------------------------------------------- */
/*  Refunds                                                                   */
/* -------------------------------------------------------------------------- */

function refundFailureMessage(attempt: StoredPaymentAttempt): string {
  return `Your payment of ${formatNaira(attempt.amount)} was received, but we could not book the delivery or start the refund automatically. Please contact hello@iroko.example with payment reference ${attempt.reference} and we will refund you.`;
}

function refundResultFromAttempt(attempt: StoredPaymentAttempt): FinalizePaymentResult {
  if (attempt.status === "refunded") {
    return {
      status: "refunded",
      paymentReference: attempt.reference,
      message: `Your payment of ${formatNaira(attempt.amount)} was received, but we could not book the delivery. The payment has been refunded to your original payment method.`,
    };
  }
  if (attempt.status === "refund_pending") {
    return {
      status: "refund_pending",
      paymentReference: attempt.reference,
      message: `Your payment of ${formatNaira(attempt.amount)} was received, but we could not book the delivery. A refund has been initiated to your original payment method and may take a few business days to appear.`,
    };
  }
  return {
    status: "refund_failed",
    paymentReference: attempt.reference,
    message: refundFailureMessage(attempt),
  };
}

async function refundAttempt(
  attempt: StoredPaymentAttempt,
  tx: VerifiedTransaction,
  reason: string,
): Promise<FinalizePaymentResult> {
  const now = new Date().toISOString();
  const refundReference = `RF-${attempt.reference}`.slice(0, 64);
  await setAttempt(attempt.reference, (p) => {
    p.status = "refund_pending";
    p.bookingError = reason.slice(0, 300);
    p.refundReference = refundReference;
    p.updatedAt = now;
  });

  try {
    const refund = await refundTransaction({
      transaction: tx.id || tx.reference,
      amountKobo: attempt.amount * 100,
      currency: "NGN",
      customerNote: "We could not book your delivery, so your payment is being refunded.",
      merchantNote: `Iroko Supply Co. booking failed for ${attempt.orderReference}: ${reason}`.slice(0, 250),
      reference: refundReference,
    });

    const refundStatus = (refund.status || "").toLowerCase();
    const failed = refundStatus === "failed";
    const processed = refundStatus === "processed" || refundStatus === "refunded";
    const nextStatus: PaymentAttemptStatus = failed ? "refund_failed" : processed ? "refunded" : "refund_pending";

    const updated = await setAttempt(attempt.reference, (p) => {
      p.status = nextStatus;
      p.refundReference = refund.reference || refundReference;
      p.refundStatus = refund.status;
      p.updatedAt = new Date().toISOString();
      if (processed) p.refundedAt = new Date().toISOString();
      if (failed) p.error = "Paystack reported the refund as failed.";
    });
    return refundResultFromAttempt(updated);
  } catch (error) {
    console.error(
      `[payments] refund failed for ${attempt.reference}:`,
      error instanceof Error ? error.message : error,
    );
    const updated = await setAttempt(attempt.reference, (p) => {
      p.status = "refund_failed";
      p.updatedAt = new Date().toISOString();
      p.error = "Automatic refund could not be started.";
    });
    return refundResultFromAttempt(updated);
  }
}

/* -------------------------------------------------------------------------- */
/*  Verify payment, book Travella, create the order                           */
/* -------------------------------------------------------------------------- */

export async function finalizePaystackPayment(reference: string): Promise<FinalizePaymentResult> {
  const ref = (reference ?? "").trim();
  if (!ref) {
    throw new ApiError(400, "REFERENCE_REQUIRED", "Missing Paystack payment reference.");
  }
  const store = await readStore();
  const preview = store.payments[ref];
  if (!preview) {
    throw new ApiError(
      404,
      "PAYMENT_NOT_FOUND",
      "We couldn't find that payment session. If you were debited, contact hello@iroko.example.",
    );
  }
  return withLock(`pay-finalize:${preview.orderReference}`, () => finalizePaystackPaymentLocked(ref));
}

async function finalizePaystackPaymentLocked(reference: string): Promise<FinalizePaymentResult> {
  const store = await readStore();
  const attempt = store.payments[reference];
  if (!attempt) {
    throw new ApiError(404, "PAYMENT_NOT_FOUND", "We couldn't find that payment session.");
  }

  const existingOrder =
    Object.values(store.orders).find((o) => o.quoteId === attempt.quoteId) ?? store.orders[attempt.orderReference];

  if (existingOrder) {
    if (existingOrder.payment?.reference === attempt.reference || attempt.status === "booked") {
      if (attempt.status !== "booked") {
        await setAttempt(reference, (p) => {
          p.status = "booked";
          p.updatedAt = new Date().toISOString();
        });
      }
      return { status: "paid", order: existingOrder };
    }
    if (isRefundStatus(attempt.status)) {
      return refundResultFromAttempt(attempt);
    }
    // The quote was already booked through another payment attempt. If this
    // attempt was also paid, refund the duplicate; otherwise retire it.
    let duplicateTx: VerifiedTransaction | null = null;
    try {
      const tx = await verifyTransaction(reference);
      if (tx.status === "success") duplicateTx = tx;
    } catch (error) {
      console.error(`[payments] duplicate attempt verification failed for ${reference}:`, error);
    }
    if (duplicateTx) {
      const paid = await setAttempt(reference, (p) => {
        p.status = "booking";
        p.paidAt = duplicateTx.paidAt || new Date().toISOString();
        p.paystackTransactionId = duplicateTx.id;
        p.channel = duplicateTx.channel;
        p.gatewayResponse = duplicateTx.gatewayResponse;
        p.updatedAt = new Date().toISOString();
      });
      return refundAttempt(paid, duplicateTx, "This order was already paid through another Paystack transaction.");
    }
    await setAttempt(reference, (p) => {
      p.status = "abandoned";
      p.error = "Order was already placed through another payment session.";
      p.updatedAt = new Date().toISOString();
    });
    return { status: "paid", order: existingOrder };
  }

  if (isRefundStatus(attempt.status)) {
    return refundResultFromAttempt(attempt);
  }

  // Always confirm the transaction with Paystack before delivering value.
  let tx: VerifiedTransaction;
  try {
    tx = await verifyTransaction(reference);
  } catch (error) {
    console.error(
      `[payments] verify failed for ${reference}:`,
      error instanceof Error ? error.message : error,
    );
    throw new ApiError(
      502,
      "PAYSTACK_VERIFY_FAILED",
      "We couldn't confirm your payment with Paystack yet. If you were debited, wait a moment and try again — your payment is safe.",
    );
  }

  if (tx.reference !== reference) {
    console.error(`[payments] verified reference mismatch: expected ${reference}, got ${tx.reference}`);
    throw new ApiError(502, "PAYMENT_REFERENCE_MISMATCH", "Paystack returned a different transaction reference. Please contact support.");
  }

  if (tx.status !== "success") {
    const nextStatus: PaymentAttemptStatus =
      tx.status === "failed" || tx.status === "reversed"
        ? "failed"
        : tx.status === "abandoned"
          ? "abandoned"
          : "pending";
    await setAttempt(reference, (p) => {
      if (p.status !== "booked") {
        p.status = nextStatus;
        p.error = tx.gatewayResponse || `Payment status: ${tx.status}`;
        p.updatedAt = new Date().toISOString();
      }
    });
    throw new ApiError(
      402,
      "PAYMENT_NOT_COMPLETED",
      nextStatus === "pending"
        ? "Your payment is still processing. Wait a moment and try again."
        : "Your payment was not completed. No charge was confirmed — you can try again or choose pay on delivery.",
    );
  }

  const expectedKobo = attempt.amount * 100;
  const emailMatches = !tx.email || tx.email.toLowerCase() === attempt.email.toLowerCase();
  if (tx.amountKobo !== expectedKobo || tx.currency !== attempt.currency || !emailMatches) {
    console.error(
      `[payments] payment mismatch for ${reference}: amount=${tx.amountKobo}/${expectedKobo} currency=${tx.currency}/${attempt.currency} emailMatches=${emailMatches}`,
    );
    const paid = await setAttempt(reference, (p) => {
      p.status = "booking";
      p.paidAt = tx.paidAt || new Date().toISOString();
      p.paystackTransactionId = tx.id;
      p.channel = tx.channel;
      p.gatewayResponse = tx.gatewayResponse;
      p.updatedAt = new Date().toISOString();
    });
    return refundAttempt(paid, tx, "The confirmed payment did not match the order total.");
  }

  // Payment is confirmed. Record it before touching Travella so a retry or
  // webhook can safely continue from here.
  const paidAt = tx.paidAt || new Date().toISOString();
  const paidAttempt = await setAttempt(reference, (p) => {
    p.status = "booking";
    p.paidAt = paidAt;
    p.paystackTransactionId = tx.id;
    p.channel = tx.channel;
    p.gatewayResponse = tx.gatewayResponse;
    p.updatedAt = new Date().toISOString();
    p.error = undefined;
  });

  try {
    const fresh = await readStore();
    const quote = fresh.quotes[paidAttempt.quoteId];
    if (!quote) throw new BookingError("QUOTE_NOT_FOUND", "The delivery quote no longer exists.");
    if (quote.draftReference !== paidAttempt.orderReference) {
      throw new BookingError("REFERENCE_MISMATCH", "The order reference did not match the delivery quote.");
    }
    if (quote.status !== "active") {
      throw new BookingError("QUOTE_NOT_ACTIVE", "The delivery quote is no longer active.");
    }
    if (new Date(quote.expiresAt).getTime() <= Date.now()) {
      throw new BookingError("QUOTE_EXPIRED", "The delivery quote expired before payment completed.");
    }

    const cart = resolveCart(paidAttempt.items);
    const fingerprintNow = quoteFingerprint(cart.normalized, paidAttempt.destination, paidAttempt.customer.phone);
    const fingerprintAtPayment = quoteFingerprint(paidAttempt.items, paidAttempt.destination, paidAttempt.customer.phone);
    if (fingerprintNow !== quote.fingerprint || fingerprintAtPayment !== quote.fingerprint) {
      throw new BookingError("QUOTE_MISMATCH", "The cart or delivery details no longer match the quote.");
    }
    if (cart.subtotal !== paidAttempt.subtotal || cart.weightKg !== paidAttempt.weightKg) {
      throw new BookingError("PRICE_CHANGED", "Store prices or product weights changed before payment completed.");
    }
    if (quote.quote.price !== paidAttempt.deliveryFee) {
      throw new BookingError("DELIVERY_PRICE_CHANGED", "The delivery price changed before payment completed.");
    }

    let booking;
    try {
      booking = await createPackage(quote.quoteId, `package-${quote.quoteId}`);
    } catch (error) {
      throw new BookingError("TRAVELLA_BOOKING_FAILED", describeBookingError(error));
    }

    const order = buildOrderRecord({
      reference: paidAttempt.orderReference,
      createdAt: new Date().toISOString(),
      customer: paidAttempt.customer,
      destination: paidAttempt.destination,
      cart,
      quote,
      pkg: booking.package,
      payment: {
        method: "paystack",
        status: "paid",
        provider: "paystack",
        reference,
        amount: paidAttempt.amount,
        currency: paidAttempt.currency,
        channel: tx.channel,
        paidAt,
        gatewayResponse: tx.gatewayResponse,
        paystackTransactionId: tx.id,
      },
    });

    const saved = await mutateStore((locked) => {
      const already =
        Object.values(locked.orders).find((o) => o.quoteId === quote.quoteId) ?? locked.orders[order.reference];
      if (already) {
        const current = locked.payments[reference];
        if (current) {
          current.status = "booked";
          current.updatedAt = new Date().toISOString();
        }
        return already;
      }

      const current = locked.payments[reference];
      if (current) {
        current.status = "booked";
        current.updatedAt = new Date().toISOString();
      }
      const lockedQuote = locked.quotes[quote.quoteId];
      if (lockedQuote) {
        lockedQuote.status = "used";
        lockedQuote.usedFor = order.reference;
      }
      locked.orders[order.reference] = order;
      return order;
    });

    return { status: "paid", order: saved };
  } catch (error) {
    if (error instanceof BookingError) {
      console.error(
        `[payments] booking failed after payment for ${reference} (${error.code}): ${error.message}`,
      );
      return refundAttempt(paidAttempt, tx, error.message);
    }
    console.error(`[payments] unexpected booking failure after payment for ${reference}:`, error);
    return refundAttempt(paidAttempt, tx, "Unexpected delivery booking error.");
  }
}
