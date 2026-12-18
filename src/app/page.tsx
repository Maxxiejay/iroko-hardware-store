import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { CATEGORIES, PRODUCTS, getFeaturedProducts, getProductsByCategory } from "@/data/products";
import { formatNaira } from "@/lib/format";
import { ProductCard } from "@/components/product-card";
import { Eyebrow, buttonClass } from "@/components/ui";

export default function HomePage() {
  const featured = getFeaturedProducts();
  const productCount = PRODUCTS.length;

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="overflow-hidden border-b border-line bg-paper">
        <div className="grid lg:grid-cols-[1fr_1.04fr]">
          <div className="flex flex-col justify-center px-5 py-12 sm:px-8 sm:py-14 lg:min-h-[calc(100svh-152px)] lg:py-10 lg:pl-[max(48px,calc((100vw-1320px)/2+48px))] lg:pr-8 xl:pr-14">
            <div className="flex flex-col items-start">
              <Eyebrow className="animate-hero-rise text-oxide [animation-delay:40ms]">
                Akure hardware · Nationwide delivery
              </Eyebrow>
              <h1 className="font-display mt-5 animate-hero-rise text-[clamp(2.65rem,4.75vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.038em] text-balance [animation-delay:110ms]">
                Tools and site supplies, <span className="text-oxide">delivered</span> across Nigeria.
              </h1>
              <p className="mt-5 max-w-[50ch] animate-hero-rise text-[16.5px] leading-relaxed text-muted [animation-delay:180ms]">
                Drills, spanners, pipes, cable and paint picked from our Akure bench. Every cart gets a live
                Travella delivery quote to your door before you place the order.
              </p>
              <div className="mt-7 flex w-full animate-hero-rise flex-col gap-3 [animation-delay:250ms] sm:w-auto sm:flex-row sm:items-center">
                <Link href="/shop" className={buttonClass("primary", "lg", "group whitespace-nowrap")}>
                  Shop the range
                  <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link href="/delivery" className={buttonClass("outline", "lg", "whitespace-nowrap")}>
                  See how delivery works
                </Link>
              </div>

              <dl className="mt-8 grid w-full animate-hero-rise grid-cols-1 gap-x-6 gap-y-3 border-t border-line pt-5 [animation-delay:320ms] min-[460px]:grid-cols-3">
                {[
                  { icon: MapPin, label: "36 states + FCT", note: "Delivery coverage" },
                  { icon: Truck, label: "Live quotes", note: "Priced by Travella" },
                  { icon: PackageCheck, label: "Tracked", note: "Every checkpoint" },
                ].map(({ icon: Icon, label, note }) => (
                  <div key={label} className="flex items-start gap-2.5">
                    <Icon className="mt-0.5 size-[18px] shrink-0 text-oxide" aria-hidden="true" />
                    <div>
                      <dt className="text-sm font-bold leading-tight text-ink">{label}</dt>
                      <dd className="mt-0.5 text-[13px] leading-tight text-muted">{note}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="relative min-h-[360px] animate-hero-reveal sm:min-h-[460px] lg:min-h-[calc(100svh-152px)]">
            <Image
              src="/images/hero.webp"
              alt="Hammers, pliers, gloves and hand tools laid out on a dark wooden workbench"
              fill
              preload
              sizes="(min-width: 1024px) 52vw, 100vw"
              className="object-cover object-center"
            />
            <div className="absolute bottom-4 left-4 right-4 rounded-[12px] border border-ink/10 bg-cream/95 p-4 text-ink shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55)] backdrop-blur-sm sm:bottom-6 sm:left-auto sm:right-6 sm:w-[292px]">
              <div className="flex items-center justify-between gap-3">
                <span className="whitespace-nowrap font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-oxide">
                  Travella live quote
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-success/10 px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-success">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
                  Live API
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <p className="font-display text-[19px] font-extrabold tracking-[-0.025em]">Akure → Ibadan</p>
                  <p className="mt-0.5 text-xs text-muted">1 kg parcel · Interstate</p>
                </div>
                <p className="font-display font-bold tabular-nums tracking-[-0.02em] text-[26px] leading-none">{formatNaira(7200)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Departments */}
      <section className="border-b border-line bg-paper py-16 sm:py-24">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <Eyebrow className="text-oxide">Browse the range</Eyebrow>
              <h2 className="mt-4 font-display text-[clamp(2.15rem,4.2vw,3.7rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
                Tools, pipes, cable and paint.
              </h2>
            </div>
            <p className="max-w-[38ch] text-[15px] leading-relaxed text-muted lg:pb-1">
              Six departments and {productCount} products, each weighed and ready for a live delivery quote at
              checkout.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6">
            {CATEGORIES.map((category) => {
              const count = getProductsByCategory(category.id).length;
              return (
                <Link
                  key={category.id}
                  href={`/shop?category=${category.id}`}
                  className="group block text-ink no-underline"
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-line bg-sand">
                    <Image
                      src={category.image}
                      alt={category.imageAlt}
                      fill
                      sizes="(min-width: 1024px) 400px, (min-width: 640px) 45vw, 100vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                    />
                    <span className="absolute left-3 top-3 rounded-full border border-ink/10 bg-cream/95 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink">
                      {count} products
                    </span>
                  </div>
                  <div className="mt-4 flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display text-[24px] font-extrabold leading-none tracking-[-0.025em] transition-colors group-hover:text-oxide">
                        {category.name}
                      </h3>
                      <p className="mt-2 text-[15px] leading-snug text-muted">{category.blurb}</p>
                    </div>
                    <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-ink/15 text-ink transition-all duration-200 group-hover:border-oxide group-hover:bg-oxide group-hover:text-white">
                      <ArrowUpRight className="size-[18px]" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ Featured stock */}
      <section className="border-b border-line bg-cream py-16 sm:py-24">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Eyebrow className="text-oxide">On the van this week</Eyebrow>
              <h2 className="mt-4 font-display text-[clamp(2.15rem,4.2vw,3.7rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
                Site essentials.
              </h2>
            </div>
            <Link
              href="/shop"
              className="group inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-bold text-ink no-underline transition-colors hover:text-oxide"
            >
              Shop all {productCount} products
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-9 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {featured.map((product, index) => (
              <ProductCard key={product.id} product={product} priority={index < 4} />
            ))}
          </div>

          <div className="mt-9 flex flex-col gap-3 rounded-[12px] border border-line bg-paper px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2.5 text-sm leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-oxide" aria-hidden="true" />
              Every product price is in naira. Delivery is added separately from your live Travella quote at
              checkout.
            </p>
            <Link href="/delivery" className="shrink-0 text-sm font-bold text-ink underline decoration-ink/25 underline-offset-4 transition-colors hover:text-oxide hover:decoration-oxide">
              How delivery pricing works
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ Delivery story */}
      <section id="delivery" className="[&_:focus-visible]:outline-ochre border-b border-line-dark bg-ink py-16 text-cream sm:py-24 lg:py-28">
        <div className="mx-auto grid w-full max-w-[1320px] gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_0.92fr] lg:items-center lg:gap-16 lg:px-12 xl:gap-20">
          <div>
            <Eyebrow className="text-ochre">Delivery by Travella</Eyebrow>
            <h2 className="mt-5 font-display text-[clamp(2.3rem,4.6vw,4.1rem)] font-extrabold leading-[0.96] tracking-[-0.035em]">
              From our Akure bench to your site.
            </h2>
            <p className="mt-6 max-w-[52ch] text-[16px] leading-relaxed text-cream/70">
              Travella prices the trip from our pickup point to your address, books the parcel and tracks it
              across Nigeria. You see the exact delivery fee before you confirm.
            </p>

            <ol className="mt-8 border-t border-cream/15">
              {[
                {
                  title: "Fill your cart.",
                  body: "Pickup weight is added up as you add tools and materials.",
                },
                {
                  title: "Get a live quote.",
                  body: "Enter your address and Travella prices the delivery from Akure to your door.",
                },
                {
                  title: "Book it and track it.",
                  body: "We turn the quote into a booked package and show every checkpoint on your order page.",
                },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-5 border-b border-cream/15 py-5">
                  <span className="font-mono mt-0.5 text-xs font-medium text-ochre">0{index + 1}</span>
                  <div>
                    <h3 className="font-sans text-[17px] font-bold leading-snug text-cream">{step.title}</h3>
                    <p className="mt-1 max-w-[46ch] text-[15px] leading-relaxed text-cream/65">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/delivery" className={buttonClass("cream", "md", "group")}>
                See delivery coverage
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link href="/track" className={buttonClass("outlineLight", "md")}>
                Track an order
              </Link>
            </div>
          </div>

          {/* Example quote ticket built from a real Travella quote response */}
          <div className="relative">
            <div className="relative overflow-hidden rounded-[16px] bg-cream p-5 text-ink shadow-[0_30px_60px_-30px_rgba(0,0,0,0.75)] sm:p-7">
              <div className="flex items-start justify-between gap-4 border-b border-dashed border-ink/20 pb-5">
                <div>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-oxide">
                    Travella Core · Live quote
                  </p>
                  <p className="mt-1.5 font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                    Delivery estimate
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-ink/15 px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted">
                  Example
                </span>
              </div>

              <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">From</p>
                  <p className="mt-1 font-display text-[22px] font-extrabold leading-none tracking-[-0.025em]">
                    Akure
                  </p>
                  <p className="mt-1.5 text-xs text-muted">Ondo State</p>
                </div>
                <div className="flex items-center gap-1.5 text-oxide" aria-hidden="true">
                  <span className="h-px w-5 border-t border-dashed border-ink/30 sm:w-9" />
                  <span className="inline-flex size-9 items-center justify-center rounded-full bg-oxide text-white">
                    <Truck className="size-4" />
                  </span>
                  <span className="h-px w-5 border-t border-dashed border-ink/30 sm:w-9" />
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">To</p>
                  <p className="mt-1 font-display text-[22px] font-extrabold leading-none tracking-[-0.025em]">
                    Ibadan
                  </p>
                  <p className="mt-1.5 text-xs text-muted">Oyo State</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-3 divide-x divide-ink/10 rounded-[10px] bg-paper py-3.5">
                <div className="px-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">Parcel</p>
                  <p className="mt-1 text-sm font-bold">1.0 kg</p>
                </div>
                <div className="px-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">Route</p>
                  <p className="mt-1 text-sm font-bold">Interstate</p>
                </div>
                <div className="px-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">Quote held</p>
                  <p className="mt-1 text-sm font-bold">24 hours</p>
                </div>
              </div>

              <dl className="mt-6 space-y-2.5 text-[15px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Transport (base + weight)</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[15px]">{formatNaira(3700)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Last-mile fee</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[15px]">{formatNaira(3500)}</dd>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-ink/15 pt-4">
                  <dt className="font-sans text-base font-bold">Delivery total</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[32px] leading-none text-oxide">{formatNaira(7200)}</dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-success" aria-hidden="true" />
                  Priced by Travella · live mode
                </span>
                <span>Akure → Ibadan · 1 kg</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Brand CTA */}
      <section className="bg-oxide text-white">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:flex-row lg:items-end lg:justify-between lg:px-12">
          <div className="max-w-3xl">
            <Eyebrow className="text-white/80">Ready when you are</Eyebrow>
            <h2 className="mt-4 font-display text-[clamp(2.4rem,5vw,4.4rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
              Need it on site this week?
            </h2>
            <p className="mt-5 max-w-[52ch] text-[16.5px] leading-relaxed text-white/85">
              Fill your cart, enter your delivery address and Travella will quote the trip to your door before you
              place the order.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-3 sm:flex-row sm:items-center lg:pb-1">
            <Link href="/shop" className={buttonClass("cream", "lg", "group")}>
              Shop the range
              <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="/track"
              className="inline-flex min-h-12 items-center gap-1.5 px-2 text-sm font-bold text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white"
            >
              Track an existing order
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
