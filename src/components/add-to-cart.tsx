"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag } from "lucide-react";
import type { Product } from "@/data/products";
import { formatNaira } from "@/lib/format";
import { buttonClass } from "@/components/ui";
import { useCart } from "@/components/cart-provider";

export function AddToCart({ product }: { product: Product }) {
  const router = useRouter();
  const { addItem } = useCart();
  const maxQty = Math.max(1, Math.min(product.stock, 20));
  const [quantity, setQuantity] = useState(1);

  function buyNow() {
    addItem(product.id, quantity, { open: false });
    router.push("/checkout");
  }

  return (
    <div className="mt-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <div className="flex h-[54px] shrink-0 items-center justify-between rounded-[7px] border-[1.5px] border-ink/20 bg-white sm:w-[148px]">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
            className="inline-flex size-[50px] items-center justify-center rounded-l-[5px] text-ink transition-colors hover:bg-sand disabled:opacity-30"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span aria-live="polite" className="font-mono min-w-8 text-center text-base font-medium tabular-nums">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
            disabled={quantity >= maxQty}
            aria-label="Increase quantity"
            className="inline-flex size-[50px] items-center justify-center rounded-r-[5px] text-ink transition-colors hover:bg-sand disabled:opacity-30"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => addItem(product.id, quantity)}
          className={buttonClass("primary", "lg", "group flex-1")}
        >
          <ShoppingBag className="size-[18px]" aria-hidden="true" />
          Add to cart
          <span className="hidden font-normal opacity-80 min-[380px]:inline">· {formatNaira(product.price * quantity)}</span>
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="button" onClick={buyNow} className={buttonClass("outline", "md", "group flex-1 sm:flex-none sm:min-w-[148px]")}>
          Buy it now
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
        <p className="text-[13px] leading-snug text-muted">
          Delivery is quoted live by Travella at checkout.
        </p>
      </div>
    </div>
  );
}
