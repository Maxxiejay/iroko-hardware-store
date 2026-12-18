"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Search, SearchX, X } from "lucide-react";
import { CATEGORIES, PRODUCTS, getCategory, type CategoryId } from "@/data/products";
import { cn } from "@/lib/cn";
import { ProductCard } from "@/components/product-card";
import { Eyebrow, selectClass } from "@/components/ui";

type SortKey = "featured" | "price-asc" | "price-desc" | "name";

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "featured", label: "Featured first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
];

export function ShopClient({
  initialCategory,
  initialQuery,
}: {
  initialCategory: string;
  initialQuery: string;
}) {
  const [category, setCategory] = useState<string>(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState<SortKey>("featured");

  const hasFilters = category !== "all" || query.trim().length > 0;

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of PRODUCTS) {
      map.set(product.category, (map.get(product.category) ?? 0) + 1);
    }
    return map;
  }, []);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = PRODUCTS.filter((product) => {
      if (category !== "all" && product.category !== category) return false;
      if (!needle) return true;
      const categoryName = getCategory(product.category)?.name ?? "";
      const haystack = `${product.name} ${product.sku} ${product.tagline} ${product.description} ${categoryName}`.toLowerCase();
      return needle.split(/\s+/).every((word) => haystack.includes(word));
    });

    list = [...list].sort((a, b) => {
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "price-desc") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name);
      return Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name);
    });

    return list;
  }, [category, query, sort]);

  function clearFilters() {
    setCategory("all");
    setQuery("");
    setSort("featured");
  }

  return (
    <>
      <section className="border-b border-line bg-paper">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-9 pt-7 sm:px-8 sm:pb-12 sm:pt-8 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              Shop
            </span>
          </nav>
          <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <Eyebrow className="text-oxide">The full range</Eyebrow>
              <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,4.4rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
                Shop all hardware.
              </h1>
            </div>
            <p className="max-w-[44ch] text-[15px] leading-relaxed text-muted lg:pb-1">
              {PRODUCTS.length} products across six departments. Add what you need, then get a live Travella
              delivery quote at checkout.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-cream py-7 sm:py-10">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
          {/* Controls */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-[400px]">
              <label htmlFor="shop-search" className="sr-only">
                Filter products by name or SKU
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="shop-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter by name, use or SKU…"
                autoComplete="off"
                className="h-12 w-full rounded-[7px] border-[1.5px] border-line bg-[#fffdf9] pl-11 pr-10 text-[15px] text-ink transition-colors placeholder:text-muted/70 hover:border-[#bdb5a5] focus:border-oxide focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-oxide/15"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-[5px] text-muted transition-colors hover:bg-sand hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="shop-sort" className="shrink-0 text-[13px] font-bold text-ink">
                Sort by
              </label>
              <select
                id="shop-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                className={cn(selectClass, "min-h-12 w-full min-w-[200px] bg-white lg:w-[220px]")}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category pills */}
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter by department">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                category === "all"
                  ? "border-ink bg-ink text-cream"
                  : "border-ink/15 bg-transparent text-ink hover:border-ink",
              )}
            >
              All products
              <span className={cn("mono text-[11px] font-medium", category === "all" ? "text-cream/60" : "text-muted")}>
                {PRODUCTS.length}
              </span>
            </button>
            {CATEGORIES.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id as CategoryId)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                    active
                      ? "border-ink bg-ink text-cream"
                      : "border-ink/15 bg-transparent text-ink hover:border-ink",
                  )}
                >
                  {item.shortName}
                  <span className={cn("mono text-[11px] font-medium", active ? "text-cream/60" : "text-muted")}>
                    {counts.get(item.id) ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Result count */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <p aria-live="polite" className="text-sm text-muted">
              Showing <span className="font-bold text-ink">{results.length}</span> of {PRODUCTS.length} products
              {category !== "all" ? (
                <>
                  {" "}
                  in <span className="font-bold text-ink">{getCategory(category)?.name}</span>
                </>
              ) : null}
              {query.trim() ? (
                <>
                  {" "}
                  for “<span className="font-bold text-ink">{query.trim()}</span>”
                </>
              ) : null}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ink underline decoration-ink/25 underline-offset-4 transition-colors hover:text-oxide hover:decoration-oxide"
              >
                <X className="size-4" aria-hidden="true" />
                Clear filters
              </button>
            ) : null}
          </div>

          {/* Grid */}
          {results.length > 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 max-[359px]:grid-cols-1 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {results.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 4} />
              ))}
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center justify-center rounded-[14px] border border-dashed border-ink/20 bg-paper px-6 py-16 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-sand">
                <SearchX className="size-6 text-ink" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-extrabold tracking-[-0.03em]">
                No products match that search.
              </h2>
              <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-muted">
                Try a shorter word like “drill”, “tap” or “cable”, or clear the filters to see all{" "}
                {PRODUCTS.length} products.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 inline-flex min-h-12 items-center justify-center rounded-[7px] border-[1.5px] border-ink bg-ink px-5 text-sm font-bold text-cream transition-all hover:-translate-y-0.5 hover:bg-oxide hover:border-oxide"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
