"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { formatNaira, formatWeight } from "@/lib/format";
import { buttonClass } from "@/components/ui";
import { useCart } from "@/components/cart-provider";

export function CartDrawer() {
  const {
    isOpen,
    closeCart,
    lines,
    count,
    subtotal,
    hydrated,
    setQuantity,
    removeItem,
  } = useCart();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(focusTimer);
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button
        type="button"
        aria-label="Close cart"
        onClick={closeCart}
        className="absolute inset-0 h-full w-full cursor-pointer bg-ink/55 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className="relative flex h-full w-full max-w-[440px] animate-drawer-in flex-col bg-cream shadow-[-24px_0_60px_-20px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6 sm:py-5">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
              Iroko Supply Co.
            </p>
            <h2 id="cart-drawer-title" className="mt-0.5 font-display text-[26px] font-extrabold tracking-[-0.03em]">
              Your cart{" "}
              <span className="font-mono text-sm font-medium tracking-normal text-muted">
                ({hydrated ? count : 0})
              </span>
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-transparent text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-sand text-ink">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-extrabold tracking-[-0.03em]">
              Your cart is empty.
            </h3>
            <p className="mt-2 max-w-[26ch] text-[15px] leading-relaxed text-muted">
              Add a tool or a few site supplies and we&apos;ll price delivery at checkout.
            </p>
            <Link
              href="/shop"
              onClick={closeCart}
              className={buttonClass("primary", "md", "group mt-6")}
            >
              Shop the range
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 sm:px-6">
              <ul className="divide-y divide-line">
                {lines.map(({ product, quantity, lineTotal }) => (
                  <li key={product.id} className="flex gap-3.5 py-5 sm:gap-4">
                    <Link
                      href={`/shop/${product.slug}`}
                      onClick={closeCart}
                      className="relative size-[76px] shrink-0 overflow-hidden rounded-[9px] border border-line bg-sand sm:size-20"
                    >
                      <Image
                        src={product.image}
                        alt={product.imageAlt}
                        fill
                        sizes="80px"
                        className="object-cover transition-transform duration-300 hover:scale-[1.04]"
                      />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                            {product.sku}
                          </p>
                          <Link
                            href={`/shop/${product.slug}`}
                            onClick={closeCart}
                            className="mt-0.5 block font-sans text-[15px] font-bold leading-snug text-ink no-underline transition-colors hover:text-oxide"
                          >
                            {product.name}
                          </Link>
                        </div>
                        <p className="font-display font-bold tabular-nums tracking-[-0.02em] shrink-0 text-[15px]">{formatNaira(lineTotal)}</p>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {formatNaira(product.price)} each · {formatWeight(product.weightKg * quantity)}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex h-11 items-center overflow-hidden rounded-[7px] border border-line bg-white">
                          <button
                            type="button"
                            onClick={() => setQuantity(product.id, quantity - 1)}
                            aria-label={`Decrease quantity of ${product.name}`}
                            className="inline-flex size-11 items-center justify-center text-ink transition-colors hover:bg-sand disabled:opacity-35"
                            disabled={quantity <= 1}
                          >
                            <Minus className="size-3.5" aria-hidden="true" />
                          </button>
                          <span
                            aria-live="polite"
                            className="font-mono w-8 text-center text-sm font-medium tabular-nums"
                          >
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuantity(product.id, quantity + 1)}
                            aria-label={`Increase quantity of ${product.name}`}
                            className="inline-flex size-11 items-center justify-center text-ink transition-colors hover:bg-sand disabled:opacity-35"
                            disabled={quantity >= Math.min(product.stock, 20)}
                          >
                            <Plus className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(product.id)}
                          aria-label={`Remove ${product.name} from cart`}
                          className="inline-flex size-11 items-center justify-center rounded-[7px] text-muted transition-colors hover:bg-[#f6e4dd] hover:text-danger"
                        >
                          <Trash2 className="size-[18px]" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-line bg-paper/70 px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[15px] font-semibold">Subtotal</span>
                <span className="font-display font-bold tabular-nums tracking-[-0.02em] text-2xl">{formatNaira(subtotal)}</span>
              </div>
              <p className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-muted">
                <Truck className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                Delivery is quoted live by Travella at checkout, based on your address and the weight of your cart.
              </p>
              <Link
                href="/checkout"
                onClick={closeCart}
                className={buttonClass("primary", "lg", "group mt-4 w-full")}
              >
                Checkout
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={closeCart}
                className="mt-1 inline-flex min-h-11 w-full items-center justify-center text-sm font-bold text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:text-oxide hover:decoration-oxide"
              >
                Keep shopping
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
