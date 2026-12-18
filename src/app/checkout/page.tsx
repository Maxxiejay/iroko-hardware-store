import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { isPaystackConfigured } from "@/lib/paystack";
import { CheckoutClient } from "@/components/checkout-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Enter your delivery details, get a live Travella delivery quote and pay before delivery with Paystack or on delivery.",
};

function initialPaymentNotice(payment: string | undefined, reason: string | undefined): string | null {
  if (payment !== "failed") return null;
  switch (reason) {
    case "refunded":
      return "Your payment was received, but we could not book the delivery. The payment has been refunded to your original payment method — no order was placed.";
    case "refund_pending":
      return "Your payment was received, but we could not book the delivery. A refund has been initiated to your original payment method — no order was placed.";
    case "refund_failed":
      return "Your payment was received, but we could not book the delivery or start the refund automatically. Email hello@iroko.example with your payment reference and we will refund you.";
    case "paystack_verify_failed":
      return "We could not confirm your payment with Paystack yet. If you were debited, wait a moment and try again from checkout — you will not be charged twice.";
    default:
      return "Your payment was not completed, so no order was placed and your cart is still saved. You can try Paystack again or choose pay on delivery.";
  }
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string | string[]; reason?: string | string[] }>;
}) {
  const params = await searchParams;
  const payment = Array.isArray(params.payment) ? params.payment[0] : params.payment;
  const reason = Array.isArray(params.reason) ? params.reason[0] : params.reason;
  const paystackEnabled = isPaystackConfigured();
  const notice = initialPaymentNotice(payment, reason);

  return (
    <>
      <div className="border-b border-line bg-paper">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-8 pt-6 sm:px-8 sm:pb-10 sm:pt-7 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            <Link href="/cart" className="text-muted no-underline transition-colors hover:text-oxide">
              Cart
            </Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              Checkout
            </span>
          </nav>
          <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.15em] text-oxide">
                <span aria-hidden="true" className="h-[1.5px] w-4 bg-current opacity-70" />
                Delivery by Travella
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.5rem,5vw,4.3rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
                Checkout.
              </h1>
            </div>
            <p className="max-w-[48ch] text-[15px] leading-relaxed text-muted lg:pb-1">
              Enter your contact and delivery details, fetch a live Travella quote for your parcel, then pay with
              Paystack or choose pay on delivery.
            </p>
          </div>
        </div>
      </div>
      <CheckoutClient paystackEnabled={paystackEnabled} initialNotice={notice} />
    </>
  );
}
