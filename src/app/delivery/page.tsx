import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  MapPin,
  PackageCheck,
  Plus,
  Truck,
} from "lucide-react";
import { NIGERIA_STATES, SAMPLE_ROUTES, stateLabel } from "@/data/locations";
import { formatNaira } from "@/lib/format";
import { buttonClass, Eyebrow } from "@/components/ui";

export const metadata: Metadata = {
  title: "Delivery & coverage",
  description:
    "How Iroko Supply Co. delivers across Nigeria with Travella: live quotes at checkout, package booking, tracking and sample rates from Akure.",
};

const STEPS = [
  {
    icon: PackageCheck,
    step: "01",
    title: "Fill your cart.",
    body: "Pickup weight is added up from every product in your cart, from a 0.12 kg pair of goggles to a 24 kg pail of paint.",
  },
  {
    icon: Truck,
    step: "02",
    title: "Get a live quote.",
    body: "Enter your delivery address at checkout and Travella prices the trip from our Akure pickup point to your city, with the full breakdown shown.",
  },
  {
    icon: MapPin,
    step: "03",
    title: "Book it and track it.",
    body: "Placing the order converts the quote into a Travella package. Paystack orders are booked as soon as payment confirms; pay-on-delivery orders are booked straight away. Either way you get an order reference and package code.",
  },
];

const FAQS = [
  {
    question: "How is the delivery fee calculated?",
    answer:
      "Travella prices each route from our Akure pickup point. The fee covers a base fare, a weight component for your parcel, and any last-mile, handling or home-pickup charges that apply. Checkout shows the line-by-line breakdown before you place the order.",
  },
  {
    question: "How do I pay for my order?",
    answer:
      "At checkout you can pay before delivery with Paystack using a card, bank transfer or USSD, or choose pay on delivery and pay the rider in cash or by transfer when the parcel arrives. The store never sees or stores your card details. The delivery fee itself is settled with Travella from the store's delivery wallet when your package is booked.",
  },
  {
    question: "How long is a delivery quote valid?",
    answer:
      "Travella holds a quote for 24 hours. If you change your cart, phone number or delivery address, checkout clears the old quote so you can fetch a current one. Expired quotes can be refreshed with one click.",
  },
  {
    question: "How do I track my package?",
    answer:
      "After placing the order you will see an order reference like IRK-XXXXXX and a Travella package code like PKG-000. Enter either one on the Track page to see the current delivery status and checkpoint history.",
  },
  {
    question: "Can I pay before delivery?",
    answer:
      "Yes. Choose Pay before delivery at checkout and Paystack will securely collect the full order total. Your Travella package is booked only after Paystack confirms the payment. If you close the Paystack window without paying, no order is placed and your cart stays saved. If a payment succeeds but we cannot book the delivery, we automatically start a refund to your original payment method.",
  },
];

export default function DeliveryPage() {
  const stateCount = NIGERIA_STATES.length;
  const cityCount = NIGERIA_STATES.reduce((sum, item) => sum + item.cities.length, 0);

  return (
    <>
      {/* Header */}
      <div className="border-b border-line bg-paper">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-7 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              Delivery &amp; coverage
            </span>
          </nav>

          <div className="mt-7 grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-end lg:gap-16">
            <div>
              <Eyebrow className="text-oxide">Delivery by Travella</Eyebrow>
              <h1 className="mt-4 font-display text-[clamp(2.55rem,5.2vw,4.7rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
                Delivery across Nigeria, booked with Travella.
              </h1>
              <p className="mt-6 max-w-[54ch] text-[17px] leading-relaxed text-muted">
                One pickup point in Akure, {stateCount} states and the FCT covered, and a live quote for every
                order. Here is how the delivery works from cart to doorstep.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/shop" className={buttonClass("primary", "lg", "group")}>
                  Shop the range
                  <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link href="/track" className={buttonClass("outline", "lg")}>
                  Track an order
                </Link>
              </div>
            </div>

            <div className="rounded-[16px] border border-line bg-cream p-5 sm:p-7">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-oxide">
                Coverage at a glance
              </p>
              <dl className="mt-5 grid grid-cols-3 divide-x divide-line">
                <div className="pr-4">
                  <dt className="text-xs text-muted">States + FCT</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] mt-1.5 text-[38px] leading-none">{stateCount}</dd>
                </div>
                <div className="px-4">
                  <dt className="text-xs text-muted">Cities with checked rates</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] mt-1.5 text-[38px] leading-none">{cityCount}</dd>
                </div>
                <div className="pl-4">
                  <dt className="text-xs text-muted">Akure 1 kg from</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] mt-1.5 text-[30px] leading-none text-oxide sm:text-[38px]">₦4,500</dd>
                </div>
              </dl>
              <div className="mt-5 flex items-start gap-2.5 border-t border-line pt-5 text-[13px] leading-relaxed text-muted">
                <Clock className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                Quotes are held for 24 hours. Checkout always fetches the current price for your cart and address.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* How it works */}
      <section className="border-b border-line bg-cream py-14 sm:py-20">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <Eyebrow className="text-oxide">Three steps</Eyebrow>
          <h2 className="mt-4 max-w-3xl font-display text-[clamp(2.1rem,4vw,3.4rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
            From our Akure pickup point to your door.
          </h2>

          <ol className="mt-9 grid gap-5 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, step, title, body }) => (
              <li key={step} className="rounded-[14px] border border-line bg-paper p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-11 items-center justify-center rounded-full bg-ink text-cream">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-medium text-oxide">{step}</span>
                </div>
                <h3 className="mt-5 font-display text-[25px] font-extrabold leading-none tracking-[-0.025em]">
                  {title}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Sample rates */}
      <section className="border-b border-line bg-paper py-14 sm:py-20">
        <div className="mx-auto grid w-full max-w-[1320px] gap-9 px-5 sm:px-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:gap-16 lg:px-12">
          <div className="lg:sticky lg:top-24">
            <Eyebrow className="text-oxide">Sample rates</Eyebrow>
            <h2 className="mt-4 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
              What a 1 kg parcel costs from Akure.
            </h2>
            <p className="mt-5 text-[15.5px] leading-relaxed text-muted">
              These are sample quotes returned by Travella for a 1 kg parcel from Akure, collected on 18 December
              2026. Your checkout price is calculated fresh from the weight of your cart and your delivery address.
            </p>
            <div className="mt-6 rounded-[12px] border border-line bg-cream p-4 text-sm leading-relaxed text-muted">
              <span className="font-bold text-ink">Why weight matters:</span> a 20L pail of paint weighs 24 kg, so it
              adds more to the transport cost than a 0.15 kg LED bulb. The breakdown at checkout shows exactly what
              each part costs.
            </div>
            <Link href="/shop" className={buttonClass("primary", "md", "group mt-6")}>
              Build a cart for a live quote
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="overflow-hidden rounded-[14px] border border-line bg-cream">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] border-collapse text-left">
                <caption className="sr-only">
                  Sample Travella delivery quotes from Akure for a 1 kg parcel
                </caption>
                <thead>
                  <tr className="border-b border-line bg-sand/60">
                    <th scope="col" className="px-5 py-3.5 font-mono text-[10px] font-medium uppercase tracking-[0.13em] text-muted">
                      Destination
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-mono text-[10px] font-medium uppercase tracking-[0.13em] text-muted">
                      Type
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-mono text-[10px] font-medium uppercase tracking-[0.13em] text-muted">
                      Delivery total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_ROUTES.map((route) => (
                    <tr key={`${route.city}-${route.state}`} className="border-b border-line last:border-b-0">
                      <th scope="row" className="px-5 py-4 text-left">
                        <span className="block text-[15px] font-bold text-ink">{route.city}</span>
                        <span className="mt-0.5 block text-xs font-normal text-muted">{stateLabel(route.state)}</span>
                      </th>
                      <td className="px-5 py-4 text-sm text-muted">{route.kind}</td>
                      <td className="font-display font-bold tabular-nums tracking-[-0.02em] px-5 py-4 text-right text-[17px]">{formatNaira(route.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-start gap-2.5 border-t border-line bg-paper/70 px-5 py-4 text-[13px] leading-relaxed text-muted">
              <Clock className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
              Sample quotes for 1 kg from Akure, collected 18 Dec 2026. Not a price list; the live checkout quote is
              the one that applies.
            </div>
          </div>
        </div>
      </section>

      {/* Coverage */}
      <section className="border-b border-line bg-cream py-14 sm:py-20">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <Eyebrow className="text-oxide">Where we deliver</Eyebrow>
              <h2 className="mt-4 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
                All 36 states and the FCT.
              </h2>
              <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-muted">
                The city list at checkout covers {cityCount} cities across every state. If your town is not listed,
                choose the nearest city and add the town in the landmark field, or email us before ordering.
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
              {NIGERIA_STATES.map((item) => (
                <li key={item.state} className="flex items-start gap-2.5 text-[15px] text-ink">
                  <Check className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">{stateLabel(item.state)}</span>
                    <span className="block text-xs leading-snug text-muted">{item.cities.join(", ")}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-paper py-14 sm:py-20">
        <div className="mx-auto grid w-full max-w-[1320px] gap-9 px-5 sm:px-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-12">
          <div>
            <Eyebrow className="text-oxide">Questions</Eyebrow>
            <h2 className="mt-4 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
              Delivery questions, answered.
            </h2>
            <p className="mt-5 text-[15.5px] leading-relaxed text-muted">
              Still unsure about a route or a heavy item? Email{" "}
              <a
                href="mailto:hello@iroko.example"
                className="font-semibold text-ink underline decoration-ink/25 underline-offset-4 transition-colors hover:text-oxide hover:decoration-oxide"
              >
                hello@iroko.example
              </a>{" "}
              and we&apos;ll check it with Travella.
            </p>
          </div>

          <div className="divide-y divide-line border-y border-line">
            {FAQS.map((faq, index) => (
              <details key={faq.question} className="group py-1" open={index === 0}>
                <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-sans text-[17px] font-bold leading-snug text-ink [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition-transform duration-200 group-open:rotate-45">
                    <Plus className="size-4" aria-hidden="true" />
                  </span>
                </summary>
                <p className="max-w-[68ch] pb-5 pr-10 text-[15.5px] leading-relaxed text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-oxide text-white">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-7 px-5 py-14 sm:px-8 sm:py-16 lg:flex-row lg:items-center lg:justify-between lg:px-12">
          <div>
            <h2 className="font-display text-[clamp(2.1rem,4.2vw,3.6rem)] font-extrabold leading-[0.97] tracking-[-0.035em]">
              Fill a cart. See your live rate.
            </h2>
            <p className="mt-3 max-w-[52ch] text-[16px] leading-relaxed text-white/85">
              Add what you need, enter your address at checkout, and Travella will price the delivery in seconds.
            </p>
          </div>
          <Link href="/shop" className={buttonClass("cream", "lg", "group shrink-0")}>
            Shop the range
            <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
