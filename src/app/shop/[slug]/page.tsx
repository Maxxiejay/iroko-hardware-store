import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronRight,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  PRODUCTS,
  getCategory,
  getProductById,
  getRelatedProducts,
  type Product,
} from "@/data/products";
import { formatNaira, formatWeight } from "@/lib/format";
import { AddToCart } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";
import { buttonClass } from "@/components/ui";

export function generateStaticParams() {
  return PRODUCTS.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductById(slug);
  if (!product) return { title: "Product not found" };
  const category = getCategory(product.category);
  return {
    title: product.name,
    description: `${product.tagline} ${formatNaira(product.price)}. ${category?.name ?? "Hardware"} from Iroko Supply Co., delivered across Nigeria with Travella.`,
    openGraph: {
      title: `${product.name} · Iroko Supply Co.`,
      description: product.tagline,
      images: [{ url: product.image, alt: product.imageAlt }],
    },
  };
}

function productJsonLd(product: Product) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.description,
    image: product.image,
    brand: { "@type": "Brand", name: "Iroko Supply Co." },
    weight: { "@type": "QuantitativeValue", value: product.weightKg, unitCode: "KGM" },
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductById(slug);
  if (!product) notFound();

  const category = getCategory(product.category);
  const related = getRelatedProducts(product, 4);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }}
      />

      <section className="border-b border-line bg-cream">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-7 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            <Link href="/shop" className="text-muted no-underline transition-colors hover:text-oxide">
              Shop
            </Link>
            {category ? (
              <>
                <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                <Link
                  href={`/shop?category=${category.id}`}
                  className="text-muted no-underline transition-colors hover:text-oxide"
                >
                  {category.name}
                </Link>
              </>
            ) : null}
            <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              {product.name}
            </span>
          </nav>

          <div className="mt-7 grid gap-9 lg:grid-cols-[1.04fr_0.96fr] lg:gap-14 xl:gap-20">
            {/* Product photograph */}
            <div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[16px] border border-line bg-sand">
                <Image
                  src={product.image}
                  alt={product.imageAlt}
                  fill
                  preload
                  sizes="(min-width: 1024px) 620px, 100vw"
                  className="object-cover"
                />
                <span className="absolute left-4 top-4 rounded-full border border-ink/10 bg-cream/95 px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.13em] text-ink">
                  {category?.name ?? "Hardware"}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 divide-x divide-line rounded-[12px] border border-line bg-paper py-3.5">
                <div className="px-4">
                  <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.13em] text-muted">SKU</p>
                  <p className="font-mono mt-1 text-[13px] font-medium text-ink">{product.sku}</p>
                </div>
                <div className="px-4">
                  <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.13em] text-muted">
                    Item weight
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-ink">{formatWeight(product.weightKg)}</p>
                </div>
                <div className="px-4">
                  <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.13em] text-muted">
                    Availability
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-bold text-success">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
                    In stock
                  </p>
                </div>
              </div>
            </div>

            {/* Buy panel */}
            <div className="flex flex-col">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-oxide">
                <span aria-hidden="true" className="h-[1.5px] w-4 bg-current opacity-70" />
                {category?.name ?? "Hardware"}
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.3rem,4.4vw,3.8rem)] font-extrabold leading-[0.96] tracking-[-0.04em]">
                {product.name}
              </h1>
              <p className="mt-4 max-w-[50ch] text-[17px] leading-relaxed text-muted">{product.tagline}</p>

              <div className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-y border-line py-5">
                <p className="font-display font-bold tabular-nums tracking-[-0.02em] text-[clamp(2.1rem,4vw,2.8rem)] leading-none">{formatNaira(product.price)}</p>
                <p className="text-sm text-muted">per item · delivery quoted at checkout</p>
              </div>

              <p className="mt-5 max-w-[56ch] text-[15.5px] leading-relaxed text-ink/85">{product.description}</p>

              <AddToCart product={product} />

              <p className="mt-4 flex items-center gap-2 text-[13px] font-semibold text-ink">
                <span aria-hidden="true" className="size-2 rounded-full bg-success" />
                In stock — {product.stock} ready to pack in Akure
              </p>

              <div className="mt-7 rounded-[12px] border border-line bg-paper p-4 sm:p-5">
                <div className="flex items-center gap-2.5">
                  <Truck className="size-[18px] text-oxide" aria-hidden="true" />
                  <h2 className="font-sans text-[15px] font-bold text-ink">Delivery through Travella</h2>
                </div>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
                  <li className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                    A live delivery quote from our Akure pickup point to your address is shown at checkout.
                  </li>
                  <li className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                    This item adds {formatWeight(product.weightKg)} to the parcel weight.
                  </li>
                  <li className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                    Every order gets a package code and status checkpoints you can track.
                  </li>
                </ul>
                <Link
                  href="/delivery"
                  className="group mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-ink no-underline transition-colors hover:text-oxide"
                >
                  See coverage and sample rates
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Specs and ordering notes */}
          <div className="mt-12 grid gap-8 border-t border-line pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div>
              <h2 className="font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
                Specifications
              </h2>
              <dl className="mt-5 border-t border-ink/15">
                {product.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="flex items-start justify-between gap-6 border-b border-line py-3.5 text-[15px]"
                  >
                    <dt className="text-muted">{spec.label}</dt>
                    <dd className="text-right font-semibold text-ink">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-7">
              <div className="flex items-center gap-2.5">
                <PackageCheck className="size-5 text-oxide" aria-hidden="true" />
                <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                  Ordering &amp; delivery
                </h2>
              </div>
              <ol className="mt-5 space-y-4">
                {[
                  {
                    title: "We pack from Akure.",
                    body: "Your whole cart travels as one package from our pickup point in Ondo State.",
                  },
                  {
                    title: "Travella prices the trip.",
                    body: "At checkout, enter your delivery address and get a live quote based on the total parcel weight. The price is held for 24 hours.",
                  },
                  {
                    title: "We book it and you track it.",
                    body: "Placing the order converts the quote into a Travella package — straight away for pay on delivery, or as soon as Paystack confirms your prepayment. Use your order reference or package code to follow each checkpoint.",
                  },
                ].map((step, index) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="font-mono mt-0.5 text-xs font-medium text-oxide">0{index + 1}</span>
                    <div>
                      <h3 className="font-sans text-[15px] font-bold leading-snug text-ink">{step.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex flex-col gap-2.5 border-t border-line pt-5 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <ShieldCheck className="size-4 text-oxide" aria-hidden="true" />
                  Pay before delivery with Paystack, or pay the rider on delivery.
                </span>
                <Link
                  href="/track"
                  className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-ink no-underline transition-colors hover:text-oxide"
                >
                  Track an order
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related products */}
      <section className="bg-paper py-14 sm:py-20">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-oxide">
                Keep building
              </p>
              <h2 className="mt-3 font-display text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-none tracking-[-0.035em]">
                More kit for the job.
              </h2>
            </div>
            <Link
              href={category ? `/shop?category=${category.id}` : "/shop"}
              className={buttonClass("outline", "sm", "group shrink-0")}
            >
              View department
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </div>
      </section>

    </>
  );
}
