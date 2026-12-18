"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Banknote,
  CircleAlert,
  CreditCard,
  Loader2,
  MapPin,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { citiesForState, NIGERIA_STATES, stateLabel } from "@/data/locations";
import { formatDateTime, formatNaira, formatWeight } from "@/lib/format";
import { cn } from "@/lib/cn";
import { openPaystackPopup } from "@/lib/paystack-client";
import { buttonClass, errorClass, inputClass, labelClass, selectClass } from "@/components/ui";
import { useCart } from "@/components/cart-provider";
import { TravellaStatusPill } from "@/components/travella-status";

interface QuoteView {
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
  breakdown: Record<string, string | number | undefined> & { subtotal: number; total: number };
  draftReference: string;
  pricing: { subtotal: number; itemCount: number; weightKg: number };
  origin: { city: string; state: string };
  destination: { city: string; state: string };
  reused: boolean;
}

type FormState = {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  city: string;
  landmark: string;
  notes: string;
};

type FormField = keyof FormState;

interface ApiFailure {
  success?: false;
  error?: string;
  message?: string;
  fields?: Record<string, string>;
}

const EMPTY_FORM: FormState = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  state: "",
  city: "",
  landmark: "",
  notes: "",
};

const QUOTE_FIELDS: FormField[] = ["phone", "address", "state", "city", "landmark"];

type PaymentChoice = "paystack" | "pay_on_delivery";
type PaymentStage = "idle" | "popup" | "verifying";

interface PaystackSession {
  reference: string;
  accessCode: string;
  authorizationUrl: string;
  amount: number;
  currency: "NGN";
  email: string;
  mode: "live" | "test";
}

interface CheckoutOrderResponse {
  success?: boolean;
  requiresPayment?: boolean;
  order?: { reference: string; paid?: boolean; paymentMethod?: string };
  payment?: PaystackSession;
  error?: string;
  message?: string;
  fields?: Record<string, string>;
}

interface VerifyPaymentResponse {
  success?: boolean;
  order?: { reference: string; paid?: boolean };
  error?: string;
  message?: string;
  refund?: { status: string; paymentReference: string };
}

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={errorClass}>
      {message}
    </p>
  );
}

function quoteBreakdownRows(quote: QuoteView) {
  const b = quote.breakdown ?? {};
  const rows: Array<{ label: string; value: number; note?: string }> = [];
  const num = (key: string) => (typeof b[key] === "number" ? (b[key] as number) : 0);

  const transport = num("transportCost");
  if (transport > 0) {
    const base = num("basePrice");
    const weightFee = num("weightFee");
    let note: string | undefined;
    if (quote.deliveryType === "intra_city") {
      note = "Within Akure";
    } else if (base > 0 && weightFee > 0) {
      note = `Base ${formatNaira(base)} + weight ${formatNaira(weightFee)}`;
    } else if (base > 0) {
      note = `Base fare ${formatNaira(base)}`;
    }
    rows.push({ label: "Transport", value: transport, note });
  }
  if (num("lastMileFee") > 0) rows.push({ label: "Last-mile delivery", value: num("lastMileFee") });
  if (num("handlingFee") > 0) rows.push({ label: "Handling", value: num("handlingFee") });
  if (num("fragileFee") > 0) rows.push({ label: "Fragile handling", value: num("fragileFee") });
  if (num("homePickupFee") > 0) rows.push({ label: "Home pickup", value: num("homePickupFee") });
  if (num("voucherDiscount") > 0) rows.push({ label: "Voucher discount", value: -num("voucherDiscount") });
  if (rows.length === 0) rows.push({ label: "Delivery", value: quote.price });
  return rows;
}

export function CheckoutClient({
  paystackEnabled,
  initialNotice,
}: {
  paystackEnabled: boolean;
  initialNotice?: string | null;
}) {
  const router = useRouter();
  const { lines, subtotal, weightKg, count, hydrated, clearCart } = useCart();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [quoteState, setQuote] = useState<QuoteView | null>(null);
  const [quotedCartSig, setQuotedCartSig] = useState<string | null>(null);
  const [quotableAfterEdit, setQuotableAfterEdit] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>(
    paystackEnabled ? "paystack" : "pay_on_delivery",
  );
  const [paymentStage, setPaymentStage] = useState<PaymentStage>("idle");
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [restartPaystack, setRestartPaystack] = useState(false);
  const [clock, setClock] = useState<number>(() => Date.now());
  const quotePanelRef = useRef<HTMLFieldSetElement>(null);

  const cartSignature = useMemo(
    () => lines.map((line) => `${line.product.id}:${line.quantity}`).join("|"),
    [lines],
  );

  // A quote is only valid for the exact cart it was created for. If the cart changes
  // (here or in another tab), the derived value drops to null without an effect.
  const quote = quoteState && quotedCartSig === cartSignature ? quoteState : null;
  const wasInvalidatedByCart = Boolean(quoteState && quotedCartSig !== cartSignature);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  const quoteExpired = Boolean(quote && new Date(quote.expiresAt).getTime() <= clock);
  const needsFreshQuote = quotableAfterEdit || wasInvalidatedByCart;
  const cities = citiesForState(form.state);
  const orderTotal = subtotal + (quote ? quote.price : 0);

  function clearError(field: string) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function updateField(field: FormField, value: string) {
    setForm((prev) => {
      if (field === "state") {
        const nextCities = citiesForState(value);
        return {
          ...prev,
          state: value,
          city: nextCities.includes(prev.city) ? prev.city : (nextCities[0] ?? ""),
        };
      }
      return { ...prev, [field]: value };
    });
    clearError(field);
    if (field === "state") clearError("city");
    setSubmitError(null);
    setPaymentNotice(null);

    if (QUOTE_FIELDS.includes(field)) {
      if (quote) {
        setQuote(null);
        setQuotedCartSig(null);
        setQuotableAfterEdit(true);
      }
      setQuoteError(null);
    }
  }

  function validateForQuote(): boolean {
    const next: Record<string, string> = {};
    if (form.address.trim().length < 6) next.address = "Enter a full street address (at least 6 characters).";
    if (!form.state) next.state = "Choose your delivery state.";
    if (!form.city) next.city = "Choose your delivery city.";
    const digits = digitsOnly(form.phone);
    if (digits.length < 10 || digits.length > 15) {
      next.phone = "Enter a valid phone number, e.g. 0803 123 4567.";
    }
    setErrors((prev) => ({ ...prev, ...next }));
    return Object.keys(next).length === 0;
  }

  async function getQuote() {
    if (quoting) return;
    setQuoteError(null);
    setSubmitError(null);
    setPaymentNotice(null);
    if (!validateForQuote()) {
      setQuoteError("Complete the phone and delivery address above, then get your quote.");
      return;
    }
    setQuoting(true);
    try {
      const response = await fetch("/api/shipping/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
          destination: {
            address: form.address.trim(),
            city: form.city,
            state: form.state,
            landmark: form.landmark.trim(),
          },
          phone: form.phone.trim(),
        }),
      });
      const data = (await response.json()) as { success?: boolean; quote?: QuoteView } & ApiFailure;
      if (!response.ok || !data.success || !data.quote) {
        if (data.fields) mapServerFields(data.fields);
        setQuoteError(data.message || "We could not fetch a delivery quote. Please try again.");
        return;
      }
      setQuote(data.quote);
      setQuotedCartSig(cartSignature);
      setQuotableAfterEdit(false);
      setClock(Date.now());
      window.setTimeout(() => {
        quotePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 80);
    } catch {
      setQuoteError("We could not reach the store just now. Check your connection and try again.");
    } finally {
      setQuoting(false);
    }
  }

  function mapServerFields(fields: Record<string, string>) {
    const mapped: Record<string, string> = {};
    for (const [key, message] of Object.entries(fields)) {
      if (!message) continue;
      if (key === "destination.address" || key === "address") mapped.address = message;
      else if (key === "destination.city" || key === "city") mapped.city = message;
      else if (key === "destination.state" || key === "state") mapped.state = message;
      else if (key === "destination.landmark") mapped.landmark = message;
      else if (key === "phone" || key === "customer.phone") mapped.phone = message;
      else if (key === "customer.email" || key === "email") mapped.email = message;
      else if (key === "customer.fullName" || key === "fullName") mapped.fullName = message;
      else if (key === "customer.notes") mapped.notes = message;
      else mapped[key] = message;
    }
    if (Object.keys(mapped).length > 0) setErrors((prev) => ({ ...prev, ...mapped }));
  }

  function validateForOrder(): boolean {
    const next: Record<string, string> = {};
    if (form.fullName.trim().length < 2) next.fullName = "Enter the name of the person receiving the order.";
    if (!isValidEmail(form.email)) next.email = "Enter a valid email address for your receipt.";
    if (form.address.trim().length < 6) next.address = "Enter a full street address (at least 6 characters).";
    if (!form.state) next.state = "Choose your delivery state.";
    if (!form.city) next.city = "Choose your delivery city.";
    const digits = digitsOnly(form.phone);
    if (digits.length < 10 || digits.length > 15) next.phone = "Enter a valid phone number for the delivery.";
    setErrors((prev) => ({ ...prev, ...next }));

    if (Object.keys(next).length > 0) {
      const firstField = ["fullName", "email", "phone", "address", "state", "city"].find((f) => next[f]);
      if (firstField) {
        window.setTimeout(() => {
          document.getElementById(`checkout-${firstField}`)?.focus();
        }, 30);
      }
      return false;
    }
    return true;
  }

  async function verifyPaystackPayment(reference: string) {
    setPaymentStage("verifying");
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch("/api/payments/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const data = (await response.json()) as VerifyPaymentResponse;
        if (response.ok && data.success && data.order?.reference) {
          clearCart();
          router.push(`/orders/${encodeURIComponent(data.order.reference)}?new=1&paid=1`);
          return;
        }

        const retryable =
          response.status >= 500 ||
          response.status === 429 ||
          data.error === "PAYSTACK_VERIFY_FAILED";
        if (retryable && attempt < 2) {
          await sleep(1800);
          continue;
        }

        setSubmitting(false);
        setPaymentStage("idle");
        if (
          data.error === "QUOTE_EXPIRED" ||
          data.error === "QUOTE_MISMATCH" ||
          data.error === "QUOTE_ALREADY_USED" ||
          data.error === "QUOTE_MODE_MISMATCH" ||
          data.error === "QUOTE_NOT_FOUND"
        ) {
          setQuote(null);
          setQuotedCartSig(null);
          setQuotableAfterEdit(true);
        }
        setSubmitError(
          data.message ||
            "We couldn't confirm your payment yet. If you were debited, wait a moment and try again — you will not be charged twice.",
        );
        window.setTimeout(() => quotePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 40);
        return;
      } catch {
        if (attempt < 2) {
          await sleep(1800);
          continue;
        }
        setSubmitting(false);
        setPaymentStage("idle");
        setSubmitError(
          "We couldn't reach the store to confirm your payment. If you were debited, wait a moment and press the Paystack button again — the same payment will be checked without charging you twice.",
        );
        return;
      }
    }
  }

  async function handlePlaceOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || quoting) return;
    setSubmitError(null);
    setPaymentNotice(null);

    if (!validateForOrder()) {
      setSubmitError("Check the highlighted contact and delivery fields.");
      return;
    }
    if (!quote || quoteExpired) {
      setSubmitError(
        quoteExpired
          ? "This delivery quote has expired. Refresh it to continue."
          : "Get a delivery quote before placing your order.",
      );
      window.setTimeout(() => quotePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 30);
      return;
    }
    if (paymentChoice === "paystack" && !paystackEnabled) {
      setSubmitError("Pay before delivery isn't available right now. Choose pay on delivery to place your order.");
      return;
    }

    setSubmitting(true);
    setPaymentStage("idle");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId: quote.quoteId,
          paymentMethod: paymentChoice,
          ...(paymentChoice === "paystack" && restartPaystack ? { restartPayment: true } : {}),
          items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
          customer: {
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            notes: form.notes.trim(),
          },
          destination: {
            address: form.address.trim(),
            city: form.city,
            state: form.state,
            landmark: form.landmark.trim(),
          },
        }),
      });
      const data = (await response.json()) as CheckoutOrderResponse;

      if (!response.ok || !data.success) {
        if (data.fields) mapServerFields(data.fields);
        if (
          data.error === "QUOTE_EXPIRED" ||
          data.error === "QUOTE_MISMATCH" ||
          data.error === "QUOTE_ALREADY_USED" ||
          data.error === "QUOTE_MODE_MISMATCH" ||
          data.error === "QUOTE_NOT_FOUND"
        ) {
          setQuote(null);
          setQuotedCartSig(null);
          setQuotableAfterEdit(true);
        }
        setSubmitError(data.message || "We could not place the order. Please try again.");
        window.setTimeout(() => quotePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
        setSubmitting(false);
        return;
      }

      // Pay-on-delivery orders are booked immediately and come back as an order.
      if (data.order?.reference) {
        clearCart();
        router.push(
          `/orders/${encodeURIComponent(data.order.reference)}?new=1${data.order.paid ? "&paid=1" : ""}`,
        );
        return;
      }

      // Paystack: open the payment sheet for the server-initialized transaction.
      const payment = data.payment;
      if (data.requiresPayment && payment?.accessCode) {
        setPaymentStage("popup");
        setRestartPaystack(false);
        try {
          await openPaystackPopup(payment.accessCode, {
            onSuccess: (result) => {
              void verifyPaystackPayment(result?.reference || payment.reference);
            },
            onCancel: () => {
              setSubmitting(false);
              setPaymentStage("idle");
              setPaymentNotice(
                "Payment window closed before completion. Your cart is saved — press the Paystack button whenever you're ready.",
              );
            },
            onError: (error) => {
              setSubmitting(false);
              setPaymentStage("idle");
              setRestartPaystack(true);
              setSubmitError(
                error?.message
                  ? `Paystack couldn't complete the payment window: ${error.message}. Press the button to start a fresh Paystack session or choose pay on delivery.`
                  : "Paystack couldn't complete the payment window. Press the button to start a fresh Paystack session or choose pay on delivery.",
              );
            },
          });
        } catch (error) {
          setSubmitting(false);
          setPaymentStage("idle");
          setSubmitError(
            error instanceof Error && error.message
              ? `${error.message} Please try again or choose pay on delivery.`
              : "We couldn't open Paystack checkout. Please try again or choose pay on delivery.",
          );
        }
        return;
      }

      setSubmitting(false);
      setSubmitError("The store returned an unexpected checkout response. Please try again.");
    } catch {
      setSubmitting(false);
      setPaymentStage("idle");
      setSubmitError(
        paymentChoice === "paystack"
          ? "We could not reach the store to start your payment. Nothing was charged. Please try again."
          : "We could not reach the store just now. Your order was not placed. Please try again.",
      );
    }
  }

  /* ------------------------------- states ------------------------------- */

  if (!hydrated) {
    return (
      <section className="bg-cream py-16">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="rounded-[14px] border border-line bg-paper px-6 py-16 text-center text-muted">
            Checking your cart…
          </div>
        </div>
      </section>
    );
  }

  if (lines.length === 0) {
    return (
      <section className="bg-cream py-12 sm:py-16">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-[14px] border border-dashed border-ink/20 bg-paper px-6 py-16 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-sand text-ink">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.03em]">
              Nothing to check out yet.
            </h2>
            <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-muted">
              Your cart is empty. Add a few tools or site supplies and come back for a live Travella delivery
              quote.
            </p>
            <Link href="/shop" className={buttonClass("primary", "lg", "group mt-6")}>
              Shop the range
              <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const payingWithPaystack = paymentChoice === "paystack";
  const placeOrderDisabled = submitting || quoting || !quote || quoteExpired;
  const placeOrderLabel = submitting
    ? payingWithPaystack
      ? paymentStage === "popup"
        ? "Complete payment in Paystack…"
        : paymentStage === "verifying"
          ? "Confirming payment…"
          : "Starting Paystack…"
      : "Booking delivery…"
    : quote
      ? payingWithPaystack
        ? `Pay ${formatNaira(orderTotal)} & order`
        : `Place order · ${formatNaira(orderTotal)}`
      : payingWithPaystack
        ? "Pay & place order"
        : "Place order";

  const payButtonNote = submitting
    ? payingWithPaystack
      ? paymentStage === "popup"
        ? "Complete the payment in the Paystack window. Keep this page open."
        : paymentStage === "verifying"
          ? "Confirming your payment and booking delivery. Keep this page open."
          : "Starting your Paystack payment. Keep this page open."
      : "Travella is booking your package. Keep this tab open."
    : quote
      ? payingWithPaystack
        ? "You'll pay securely with Paystack. Delivery is booked the moment payment confirms."
        : "By placing the order you agree to pay the total on delivery."
      : "Get a delivery quote above to enable the button.";

  /* ------------------------------- render ------------------------------- */

  return (
    <section className="bg-cream py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-12">
          {/* ------------------------------------------------ left: form */}
          <form id="checkout-form" onSubmit={handlePlaceOrder} noValidate className="space-y-5">
            {initialNotice ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[10px] border border-ochre/60 bg-ochre/10 px-4 py-3 text-sm leading-relaxed text-ink"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                <span>{initialNotice}</span>
              </div>
            ) : null}

            {/* 1. Contact */}
            <fieldset className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <legend className="sr-only">Contact details</legend>
              <div className="flex items-center gap-3">
                <span className="font-mono inline-flex size-7 items-center justify-center rounded-full bg-ink text-[11px] font-medium text-cream">
                  1
                </span>
                <h2 className="font-display text-[24px] font-extrabold leading-none tracking-[-0.03em]">
                  Contact details
                </h2>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-muted">
                We use these for your order confirmation and delivery updates.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="checkout-fullName" className={labelClass}>
                    Receiver&apos;s full name
                  </label>
                  <input
                    id="checkout-fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(event) => updateField("fullName", event.target.value)}
                    placeholder="e.g. Chidi Okeke"
                    className={inputClass}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? "err-fullName" : undefined}
                    required
                  />
                  <FieldError id="err-fullName" message={errors.fullName} />
                </div>

                <div>
                  <label htmlFor="checkout-email" className={labelClass}>
                    Email address
                  </label>
                  <input
                    id="checkout-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => updateField("email", event.target.value)}
                    placeholder="you@example.com"
                    className={inputClass}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "err-email" : undefined}
                    required
                  />
                  <FieldError id="err-email" message={errors.email} />
                </div>

                <div>
                  <label htmlFor="checkout-phone" className={labelClass}>
                    Phone number
                  </label>
                  <input
                    id="checkout-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(event) => updateField("phone", event.target.value)}
                    placeholder="0803 123 4567"
                    className={inputClass}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? "err-phone" : undefined}
                    required
                  />
                  <FieldError id="err-phone" message={errors.phone} />
                </div>
              </div>
            </fieldset>

            {/* 2. Address */}
            <fieldset className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <legend className="sr-only">Delivery address</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono inline-flex size-7 items-center justify-center rounded-full bg-ink text-[11px] font-medium text-cream">
                    2
                  </span>
                  <h2 className="font-display text-[24px] font-extrabold leading-none tracking-[-0.03em]">
                    Delivery address
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-muted">
                  <MapPin className="size-3.5 text-oxide" aria-hidden="true" />
                  Nigeria · dispatched from Akure
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-muted">
                Travella delivers to every state and the FCT. Enter the address where someone can receive the
                package.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="checkout-address" className={labelClass}>
                    Street address
                  </label>
                  <input
                    id="checkout-address"
                    name="address"
                    type="text"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(event) => updateField("address", event.target.value)}
                    placeholder="Street, building or estate name"
                    className={inputClass}
                    aria-invalid={Boolean(errors.address)}
                    aria-describedby={errors.address ? "err-address" : undefined}
                    required
                  />
                  <FieldError id="err-address" message={errors.address} />
                </div>

                <div>
                  <label htmlFor="checkout-state" className={labelClass}>
                    State
                  </label>
                  <select
                    id="checkout-state"
                    name="state"
                    autoComplete="address-level1"
                    value={form.state}
                    onChange={(event) => updateField("state", event.target.value)}
                    className={cn(selectClass, "bg-white")}
                    aria-invalid={Boolean(errors.state)}
                    aria-describedby={errors.state ? "err-state" : undefined}
                    required
                  >
                    <option value="">Choose a state</option>
                    {NIGERIA_STATES.map((item) => (
                      <option key={item.state} value={item.state}>
                        {stateLabel(item.state)}
                      </option>
                    ))}
                  </select>
                  <FieldError id="err-state" message={errors.state} />
                </div>

                <div>
                  <label htmlFor="checkout-city" className={labelClass}>
                    City
                  </label>
                  <select
                    id="checkout-city"
                    name="city"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={(event) => updateField("city", event.target.value)}
                    disabled={!form.state}
                    className={cn(selectClass, "bg-white")}
                    aria-invalid={Boolean(errors.city)}
                    aria-describedby={errors.city ? "err-city" : undefined}
                    required
                  >
                    <option value="">{form.state ? "Choose a city" : "Choose a state first"}</option>
                    {cities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                  <FieldError id="err-city" message={errors.city} />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="checkout-landmark" className={labelClass}>
                    Nearest landmark{" "}
                    <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="checkout-landmark"
                    name="landmark"
                    type="text"
                    value={form.landmark}
                    onChange={(event) => updateField("landmark", event.target.value)}
                    placeholder="e.g. opposite the filling station on the main road"
                    className={inputClass}
                    aria-invalid={Boolean(errors.landmark)}
                    aria-describedby={errors.landmark ? "err-landmark" : undefined}
                  />
                  <FieldError id="err-landmark" message={errors.landmark} />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="checkout-notes" className={labelClass}>
                    Delivery notes{" "}
                    <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <textarea
                    id="checkout-notes"
                    name="notes"
                    rows={2}
                    value={form.notes}
                    onChange={(event) => updateField("notes", event.target.value)}
                    placeholder="Gate colour, best time to call, or anything the rider should know"
                    className={cn(inputClass, "min-h-[84px] resize-y")}
                    aria-invalid={Boolean(errors.notes)}
                    aria-describedby={errors.notes ? "err-notes" : undefined}
                  />
                  <FieldError id="err-notes" message={errors.notes} />
                </div>
              </div>
            </fieldset>

            {/* 3. Travella quote */}
            <fieldset
              ref={quotePanelRef}
              className="scroll-mt-28 rounded-[14px] border border-line bg-paper p-5 sm:p-6"
            >
              <legend className="sr-only">Delivery quote</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono inline-flex size-7 items-center justify-center rounded-full bg-ink text-[11px] font-medium text-cream">
                    3
                  </span>
                  <h2 className="font-display text-[24px] font-extrabold leading-none tracking-[-0.03em]">
                    Delivery quote
                  </h2>
                </div>
                <TravellaStatusPill className="text-muted" showBalance={false} />
              </div>

              {!quote ? (
                <div className="mt-5">
                  <div className="rounded-[12px] border border-dashed border-ink/20 bg-cream p-5">
                    <p className="text-[15px] font-bold text-ink">
                      {needsFreshQuote ? "Refresh your delivery quote." : "Get a live delivery quote."}
                    </p>
                    <p className="mt-1.5 max-w-[54ch] text-sm leading-relaxed text-muted">
                      {needsFreshQuote
                        ? "Your delivery details changed. Fetch an updated Travella quote for the new address before placing the order."
                        : `Travella will price the trip from Akure to ${
                            form.city ? form.city : "your city"
                          } for a ${formatWeight(weightKg)} parcel (${count} ${
                            count === 1 ? "item" : "items"
                          }). Your cart comes to ${formatNaira(subtotal)} before delivery.`}
                    </p>
                    <button
                      type="button"
                      onClick={getQuote}
                      disabled={quoting}
                      className={buttonClass("primary", "md", "group mt-4")}
                    >
                      {quoting ? (
                        <>
                          <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
                          Pricing delivery…
                        </>
                      ) : (
                        <>
                          {needsFreshQuote ? "Refresh delivery quote" : "Get delivery quote"}
                          <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      Nothing is booked or charged until you place the order.
                    </p>
                  </div>
                  {quoteError ? (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-danger/25 bg-[#fbeeea] px-4 py-3 text-sm leading-relaxed text-danger"
                    >
                      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>{quoteError}</span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="mt-5">
                  <div className="overflow-hidden rounded-[12px] border border-ink/15 bg-cream">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-ink/15 p-5">
                      <div>
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-oxide">
                          {quote.test ? "Travella sandbox quote" : "Travella live quote"}
                        </span>
                        <p className="mt-2 font-display text-[21px] font-extrabold leading-tight tracking-[-0.025em]">
                          {quote.origin.city}, {quote.origin.state}{" "}
                          <span className="text-oxide">→</span> {quote.destination.city},{" "}
                          {quote.destination.state}
                        </p>
                        <p className="mt-1 text-[13px] text-muted">
                          {formatWeight(quote.weightKg)} parcel ·{" "}
                          {quote.deliveryType === "intra_city" ? "Within Akure" : "Interstate delivery"} ·{" "}
                          {formatNaira(quote.pricing.subtotal)} goods
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.13em] text-muted">
                          Delivery fee
                        </p>
                        <p className="font-display font-bold tabular-nums tracking-[-0.02em] mt-1 text-[32px] leading-none">{formatNaira(quote.price)}</p>
                      </div>
                    </div>

                    <dl className="space-y-2.5 p-5 text-sm">
                      {quoteBreakdownRows(quote).map((row) => (
                        <div key={row.label} className="flex items-start justify-between gap-4">
                          <dt className="text-muted">
                            {row.label}
                            {row.note ? (
                              <span className="mt-0.5 block text-xs text-muted/80">{row.note}</span>
                            ) : null}
                          </dt>
                          <dd className="font-display font-bold tabular-nums tracking-[-0.02em] shrink-0 text-sm">{formatNaira(row.value)}</dd>
                        </div>
                      ))}
                      <div className="flex items-baseline justify-between gap-4 border-t border-ink/15 pt-3">
                        <dt className="font-sans text-[15px] font-bold text-ink">Delivery total</dt>
                        <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-xl">{formatNaira(quote.price)}</dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 bg-paper px-5 py-3.5">
                      <p className="text-xs leading-relaxed text-muted">
                        {quoteExpired ? (
                          <span className="font-semibold text-danger">This quote has expired.</span>
                        ) : (
                          <>
                            Held for you until{" "}
                            <span className="font-semibold text-ink">{formatDateTime(quote.expiresAt)}</span>
                          </>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={getQuote}
                        disabled={quoting || submitting}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-[6px] px-2 text-[13px] font-bold text-ink underline decoration-ink/25 underline-offset-4 transition-colors hover:text-oxide hover:decoration-oxide disabled:opacity-50"
                      >
                        {quoting ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <RefreshCw className="size-3.5" aria-hidden="true" />
                        )}
                        {quoteExpired ? "Get a fresh quote" : "Refresh quote"}
                      </button>
                    </div>
                  </div>

                  {quoteError ? (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-danger/25 bg-[#fbeeea] px-4 py-3 text-sm leading-relaxed text-danger"
                    >
                      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>{quoteError}</span>
                    </div>
                  ) : null}
                </div>
              )}
            </fieldset>

            {/* 4. Payment */}
            <fieldset className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <legend className="sr-only">Payment method</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono inline-flex size-7 items-center justify-center rounded-full bg-ink text-[11px] font-medium text-cream">
                    4
                  </span>
                  <h2 className="font-display text-[24px] font-extrabold leading-none tracking-[-0.03em]">
                    Payment
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-muted">
                  <ShieldCheck className="size-3.5 text-oxide" aria-hidden="true" />
                  Pay now or on delivery
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-muted">
                {quote
                  ? `Choose how to pay the full total of ${formatNaira(orderTotal)}.`
                  : "Choose how to pay once your delivery quote is ready."}
              </p>

              <div className="mt-5 grid gap-3" role="radiogroup" aria-label="Payment method">
                <label
                  className={cn(
                    "flex items-start gap-3 rounded-[12px] border-[1.5px] p-4 transition-colors",
                    paymentChoice === "paystack"
                      ? "border-ink bg-cream"
                      : "border-line bg-cream/60 hover:border-ink/35",
                    !paystackEnabled && "cursor-not-allowed opacity-65 hover:border-line",
                  )}
                >
                  <input
                    type="radio"
                    name="payment-method"
                    value="paystack"
                    checked={paymentChoice === "paystack"}
                    onChange={() => {
                      setPaymentChoice("paystack");
                      setSubmitError(null);
                      setPaymentNotice(null);
                    }}
                    disabled={!paystackEnabled || submitting}
                    className="mt-1 size-4 shrink-0 accent-[#c4481f]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ink">
                      <CreditCard className="size-[18px] text-oxide" aria-hidden="true" />
                      Pay before delivery
                      <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-cream">
                        Paystack
                      </span>
                    </span>
                    <span className="mt-1 block max-w-[60ch] text-sm leading-relaxed text-muted">
                      {paystackEnabled
                        ? "Pay securely by card, bank transfer or USSD. We book your Travella delivery as soon as Paystack confirms the payment."
                        : "Paystack isn't configured on this store yet. Add PAYSTACK_SECRET_KEY to enable prepayment."}
                    </span>
                  </span>
                </label>

                <label
                  className={cn(
                    "flex items-start gap-3 rounded-[12px] border-[1.5px] p-4 transition-colors",
                    paymentChoice === "pay_on_delivery"
                      ? "border-ink bg-cream"
                      : "border-line bg-cream/60 hover:border-ink/35",
                  )}
                >
                  <input
                    type="radio"
                    name="payment-method"
                    value="pay_on_delivery"
                    checked={paymentChoice === "pay_on_delivery"}
                    onChange={() => {
                      setPaymentChoice("pay_on_delivery");
                      setSubmitError(null);
                      setPaymentNotice(null);
                    }}
                    disabled={submitting}
                    className="mt-1 size-4 shrink-0 accent-[#c4481f]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ink">
                      <Banknote className="size-[18px] text-oxide" aria-hidden="true" />
                      Pay on delivery
                    </span>
                    <span className="mt-1 block max-w-[60ch] text-sm leading-relaxed text-muted">
                      Pay the rider in cash or by bank transfer when your order arrives. Your Travella delivery is
                      booked immediately.
                    </span>
                  </span>
                </label>
              </div>

              {payingWithPaystack && paystackEnabled ? (
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-oxide" aria-hidden="true" />
                  Payment is processed on Paystack&apos;s secure checkout. We never see or store your card details.
                </p>
              ) : null}
            </fieldset>

            {/* Errors + mobile submit */}
            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[10px] border border-danger/25 bg-[#fbeeea] px-4 py-3 text-sm leading-relaxed text-danger lg:hidden"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className="lg:hidden">
              {paymentNotice ? (
                <div
                  role="status"
                  className="mb-3 rounded-[10px] border border-ochre/60 bg-ochre/10 px-4 py-3 text-left text-[13px] leading-relaxed text-ink"
                >
                  {paymentNotice}
                </div>
              ) : null}
              <button
                type="submit"
                disabled={placeOrderDisabled}
                className={buttonClass("primary", "lg", "group w-full")}
              >
                {submitting ? (
                  <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
                ) : payingWithPaystack ? (
                  <CreditCard className="size-[18px]" aria-hidden="true" />
                ) : (
                  <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                )}
                {placeOrderLabel}
              </button>
              <p className="mt-2.5 text-center text-[13px] leading-relaxed text-muted">{payButtonNote}</p>
            </div>
          </form>

          {/* ------------------------------------------------ right: summary */}
          <aside className="rounded-[14px] border border-line bg-paper p-5 sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                Order summary
              </h2>
              <span className="text-[13px] font-semibold text-muted">
                {count} {count === 1 ? "item" : "items"} · {formatWeight(weightKg)}
              </span>
            </div>

            <ul className="mt-5 max-h-[292px] space-y-3.5 overflow-y-auto border-y border-line py-4 pr-1">
              {lines.map(({ product, quantity, lineTotal }) => (
                <li key={product.id} className="flex items-start gap-3">
                  <div className="relative size-[52px] shrink-0 overflow-hidden rounded-[8px] border border-line bg-sand">
                    <Image src={product.image} alt={product.imageAlt} fill sizes="52px" className="object-cover" />
                    <span className="font-mono absolute -right-0 -top-0 inline-flex size-5 items-center justify-center rounded-bl-[6px] bg-ink text-[10px] font-medium text-cream">
                      {quantity}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug text-ink">{product.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatNaira(product.price)} × {quantity}
                    </p>
                  </div>
                  <p className="font-display font-bold tabular-nums tracking-[-0.02em] shrink-0 text-sm">{formatNaira(lineTotal)}</p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2.5 text-[15px]">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[15px]">{formatNaira(subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Delivery via Travella</dt>
                <dd className={cn("text-[15px]", quote ? "font-display font-bold tabular-nums tracking-[-0.02em]" : "text-sm font-semibold text-muted")}>
                  {quote ? formatNaira(quote.price) : "Get a quote"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-ink/15 pt-3.5">
                <dt className="font-bold text-ink">Total {!quote ? <span className="font-normal text-muted">(before delivery)</span> : null}</dt>
                <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[28px] leading-none">{formatNaira(orderTotal)}</dd>
              </div>
            </dl>

            {/* Desktop submit (submits the form on the left via form attribute).
                The mobile submit sits at the bottom of the form itself. */}
            <div className="mt-5 hidden lg:block">
              {submitError ? (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2.5 rounded-[10px] border border-danger/25 bg-[#fbeeea] px-4 py-3 text-left text-[13px] leading-relaxed text-danger"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              ) : null}
              {paymentNotice ? (
                <div
                  role="status"
                  className="mb-3 rounded-[10px] border border-ochre/60 bg-ochre/10 px-4 py-3 text-left text-[13px] leading-relaxed text-ink"
                >
                  {paymentNotice}
                </div>
              ) : null}
              <button
                type="submit"
                form="checkout-form"
                disabled={placeOrderDisabled}
                className={buttonClass("primary", "lg", "group w-full")}
              >
                {submitting ? (
                  <Loader2 className="size-[18px] animate-spin" aria-hidden="true" />
                ) : payingWithPaystack ? (
                  <CreditCard className="size-[18px]" aria-hidden="true" />
                ) : (
                  <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                )}
                {placeOrderLabel}
              </button>
              <p className="mt-2.5 text-center text-[13px] leading-relaxed text-muted">{payButtonNote}</p>
            </div>

            <ul className="mt-5 space-y-2.5 border-t border-line pt-4 text-[13px] leading-snug text-muted">
              <li className="flex items-start gap-2.5">
                <Truck className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                One package, booked with Travella from Akure.
              </li>
              <li className="flex items-start gap-2.5">
                <PackageCheck className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                A package code and tracking page the moment you order.
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                {payingWithPaystack
                  ? "Paid before delivery. Nothing is booked until Paystack confirms your payment."
                  : "Quote held for 24 hours. Nothing is booked until you confirm."}
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
