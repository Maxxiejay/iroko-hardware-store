"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getCategory, type Product } from "@/data/products";
import { formatNaira, formatWeight } from "@/lib/format";
import { useCart } from "@/components/cart-provider";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const { addItem } = useCart();
  const category = getCategory(product.category);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[14px] border border-line bg-cream transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_18px_36px_-26px_rgba(23,24,19,0.5)]">
      <Link
        href={`/shop/${product.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-sand"
        aria-label={`View ${product.name}`}
      >
        <Image
          src={product.image}
          alt={product.imageAlt}
          fill
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1280px) 300px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
        />
        <span className="absolute left-3 top-3 rounded-full border border-ink/10 bg-cream/95 px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-ink backdrop-blur-sm">
          {category?.shortName ?? "Hardware"}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        <h3 className="font-sans text-[14.5px] font-bold leading-snug text-ink sm:text-base">
          <Link href={`/shop/${product.slug}`} className="text-ink no-underline transition-colors hover:text-oxide">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted sm:text-sm">{product.tagline}</p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <div className="min-w-0">
            <p className="font-display font-bold tabular-nums tracking-[-0.02em] text-[19px] leading-none sm:text-[22px]">{formatNaira(product.price)}</p>
            <p className="mt-1.5 text-[11.5px] text-muted sm:text-xs">
              {formatWeight(product.weightKg)} · In stock
            </p>
          </div>
          <button
            type="button"
            onClick={() => addItem(product.id)}
            aria-label={`Add ${product.name} to cart`}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[7px] bg-ink text-cream transition-all duration-150 hover:-translate-y-0.5 hover:bg-oxide active:translate-y-0"
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
