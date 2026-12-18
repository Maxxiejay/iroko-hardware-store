"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck } from "lucide-react";
import { getCategory } from "@/data/products";
import { formatNaira, formatWeight } from "@/lib/format";
import { buttonClass } from "@/components/ui";
import { useCart } from "@/components/cart-provider";

export function CartPageClient() {
  const { lines, count, subtotal, weightKg, hydrated, setQuantity, removeItem } = useCart();

  return (
    <section className="bg-cream py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-oxide">
              <span aria-hidden="true" className="h-[1.5px] w-4 bg-current opacity-70" />
              Iroko Supply Co.
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,4rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
              Your cart.
            </h1>
          </div>
          <Link
            href="/shop"
            className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ink no-underline transition-colors hover:text-oxide"
          >
            <ArrowRight className="size-4 rotate-180 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            Continue shopping
          </Link>
        </div>

        {!hydrated ? (
          <div className="mt-8 rounded-[14px] border border-line bg-paper px-6 py-16 text-center text-muted">
            Checking your cart…
          </div>
        ) : lines.length === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center rounded-[14px] border border-dashed border-ink/20 bg-paper px-6 py-16 text-center sm:py-20">
            <div className="flex size-16 items-center justify-center rounded-full bg-sand text-ink">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.03em]">
              Your cart is empty.
            </h2>
            <p className="mt-2 max-w-[40ch] text-[15px] leading-relaxed text-muted">
              Add tools or materials from the range and we&apos;ll weigh the parcel and fetch a delivery quote at
              checkout.
            </p>
            <Link href="/shop" className={buttonClass("primary", "lg", "group mt-6")}>
              Shop the range
              <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-7 lg:grid-cols-[1.3fr_0.7fr] lg:items-start lg:gap-10">
            <div className="overflow-hidden rounded-[14px] border border-line bg-paper">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-6">
                <p className="text-sm font-bold text-ink">
                  {count} {count === 1 ? "item" : "items"}
                </p>
                <p className="text-[13px] text-muted">Total parcel weight: {formatWeight(weightKg)}</p>
              </div>
              <ul className="divide-y divide-line">
                {lines.map(({ product, quantity, lineTotal }) => {
                  const category = getCategory(product.category);
                  return (
                    <li key={product.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:gap-5 sm:p-6">
                      <Link
                        href={`/shop/${product.slug}`}
                        className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[10px] border border-line bg-sand sm:size-[112px] sm:aspect-auto"
                      >
                        <Image
                          src={product.image}
                          alt={product.imageAlt}
                          fill
                          sizes="(min-width: 640px) 112px, 100vw"
                          className="object-cover transition-transform duration-300 hover:scale-[1.04]"
                        />
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                              {category?.name ?? "Hardware"} · {product.sku}
                            </p>
                            <h2 className="mt-1 font-sans text-[17px] font-bold leading-snug text-ink">
                              <Link
                                href={`/shop/${product.slug}`}
                                className="text-ink no-underline transition-colors hover:text-oxide"
                              >
                                {product.name}
                              </Link>
                            </h2>
                            <p className="mt-1 text-sm text-muted">
                              {formatNaira(product.price)} each · {formatWeight(product.weightKg)} per item
                            </p>
                          </div>
                          <p className="font-display font-bold tabular-nums tracking-[-0.02em] hidden shrink-0 text-lg sm:block">{formatNaira(lineTotal)}</p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="inline-flex h-11 items-center overflow-hidden rounded-[7px] border border-line bg-white">
                            <button
                              type="button"
                              onClick={() => setQuantity(product.id, quantity - 1)}
                              disabled={quantity <= 1}
                              aria-label={`Decrease quantity of ${product.name}`}
                              className="inline-flex size-11 items-center justify-center text-ink transition-colors hover:bg-sand disabled:opacity-30"
                            >
                              <Minus className="size-3.5" aria-hidden="true" />
                            </button>
                            <span className="font-mono w-9 text-center text-sm font-medium tabular-nums">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => setQuantity(product.id, quantity + 1)}
                              disabled={quantity >= Math.min(product.stock, 20)}
                              aria-label={`Increase quantity of ${product.name}`}
                              className="inline-flex size-11 items-center justify-center text-ink transition-colors hover:bg-sand disabled:opacity-30"
                            >
                              <Plus className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="flex items-center gap-3">
                            <p className="font-display font-bold tabular-nums tracking-[-0.02em] text-lg sm:hidden">{formatNaira(lineTotal)}</p>
                            <button
                              type="button"
                              onClick={() => removeItem(product.id)}
                              aria-label={`Remove ${product.name} from cart`}
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-[7px] px-2 text-[13px] font-semibold text-muted transition-colors hover:bg-[#f6e4dd] hover:text-danger"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <aside className="rounded-[14px] border border-line bg-paper p-5 sm:p-6 lg:sticky lg:top-24">
              <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                Order summary
              </h2>
              <dl className="mt-5 space-y-3 border-t border-line pt-5 text-[15px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-base">{formatNaira(subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Delivery</dt>
                  <dd className="text-sm font-semibold text-ink">Quoted at checkout</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-ink/15 pt-4">
                  <dt className="font-bold text-ink">Due today</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-2xl">{formatNaira(subtotal)}</dd>
                </div>
              </dl>
              <p className="mt-3 flex items-start gap-2 text-[13px] leading-snug text-muted">
                <Truck className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                The Travella delivery fee is shown before you place the order. Pay with Paystack before delivery, or
                pay on delivery.
              </p>
              <Link href="/checkout" className={buttonClass("primary", "lg", "group mt-5 w-full")}>
                Proceed to checkout
                <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <p className="mt-4 text-center text-xs leading-relaxed text-muted">
                Next step: delivery address and a live Travella quote.
              </p>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
