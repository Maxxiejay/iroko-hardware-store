"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Menu, PackageSearch, Search, ShoppingBag, Truck, X } from "lucide-react";
import { CATEGORIES } from "@/data/products";
import { Logo } from "@/components/ui";
import { useCart } from "@/components/cart-provider";

const PRIMARY_LINKS = [
  { href: "/shop", label: "Shop all" },
  ...CATEGORIES.map((category) => ({
    href: `/shop?category=${category.id}`,
    label: category.shortName,
  })),
];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { count, hydrated, openCart } = useCart();
  // The menu belongs to the pathname it was opened on, so navigating closes it without an effect.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const setMenuOpen = (open: boolean) => setMenuPath(open ? pathname : null);
  const [query, setQuery] = useState("");
  const [mobileQuery, setMobileQuery] = useState("");
  const closeMenuRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => closeMenuRef.current?.focus(), 40);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function submitSearch(event: FormEvent<HTMLFormElement>, value: string) {
    event.preventDefault();
    const trimmed = value.trim();
    router.push(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
    setMenuOpen(false);
  }

  return (
    <>
      <div className="bg-ink text-cream">
        <div className="mx-auto flex max-w-[1320px] items-center justify-center gap-2.5 px-4 py-2 text-center font-mono text-[10px] font-medium uppercase leading-snug tracking-[0.13em] sm:text-[11px]">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ochre" />
          <span className="hidden sm:inline">
            Delivery to all 36 states + FCT, booked live with Travella
          </span>
          <span className="sm:hidden">Nationwide delivery · live Travella quotes</span>
        </div>
      </div>

      <header className="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex h-[70px] w-full max-w-[1320px] items-center gap-4 px-5 sm:px-8 lg:px-12">
          <Logo />

          <form
            role="search"
            onSubmit={(event) => submitSearch(event, query)}
            className="relative mx-auto hidden w-full max-w-[420px] flex-1 md:block"
          >
            <label htmlFor="desktop-search" className="sr-only">
              Search products
            </label>
            <input
              id="desktop-search"
              type="search"
              name="q"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search drills, cable, taps…"
              autoComplete="off"
              className="h-11 w-full rounded-[7px] border border-ink/20 bg-cream pl-4 pr-11 text-sm text-ink transition-colors placeholder:text-muted/70 hover:border-ink/45 focus:border-oxide focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-oxide/15"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1 top-1 inline-flex size-9 items-center justify-center rounded-[5px] text-ink transition-colors hover:bg-sand"
            >
              <Search className="size-[18px]" aria-hidden="true" />
            </button>
          </form>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/track"
              className="hidden h-11 items-center gap-2 rounded-[7px] px-3 text-sm font-bold text-ink no-underline transition-colors hover:bg-sand lg:inline-flex"
            >
              <PackageSearch className="size-[18px] text-oxide" aria-hidden="true" />
              Track order
            </Link>
            <button
              type="button"
              onClick={openCart}
              aria-label={`Open cart${hydrated && count > 0 ? `, ${count} item${count === 1 ? "" : "s"}` : ""}`}
              className="inline-flex h-11 items-center gap-2 rounded-[7px] border border-ink/20 bg-cream px-3 text-sm font-bold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
            >
              <ShoppingBag className="size-[18px]" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              {hydrated && count > 0 ? (
                <span className="font-mono inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-oxide px-1 text-[11px] font-semibold leading-none text-white">
                  {count}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="inline-flex size-11 items-center justify-center rounded-[7px] border border-ink/20 text-ink transition-colors hover:bg-sand lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className="hidden border-b border-line bg-paper lg:block">
        <div className="mx-auto flex h-12 w-full max-w-[1320px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-12">
          <nav aria-label="Product categories" className="flex items-center gap-6 xl:gap-7">
            {PRIMARY_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="whitespace-nowrap text-sm font-semibold text-ink no-underline transition-colors hover:text-oxide"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/delivery"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-ink no-underline transition-colors hover:text-oxide"
          >
            <Truck className="size-4 text-oxide" aria-hidden="true" />
            Delivery &amp; coverage
          </Link>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-paper lg:hidden"
        >
          <div className="flex h-[70px] shrink-0 items-center justify-between border-b border-line px-5 sm:px-8">
            <Logo onClick={() => setMenuOpen(false)} />
            <button
              ref={closeMenuRef}
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex size-11 items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-ink hover:text-cream"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 px-5 py-6 sm:px-8">
            <form role="search" onSubmit={(event) => submitSearch(event, mobileQuery)} className="relative">
              <label htmlFor="mobile-search" className="sr-only">
                Search products
              </label>
              <input
                id="mobile-search"
                type="search"
                name="q"
                value={mobileQuery}
                onChange={(event) => setMobileQuery(event.target.value)}
                placeholder="Search drills, cable, taps…"
                autoComplete="off"
                className="h-12 w-full rounded-[7px] border border-ink/20 bg-cream pl-4 pr-12 text-base text-ink placeholder:text-muted/70 focus:border-oxide focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-1 top-1 inline-flex size-10 items-center justify-center rounded-[5px] text-ink transition-colors hover:bg-sand"
              >
                <Search className="size-5" aria-hidden="true" />
              </button>
            </form>

            <nav aria-label="Mobile navigation" className="mt-8">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
                Shop the range
              </p>
              <Link
                href="/shop"
                onClick={() => setMenuOpen(false)}
                className="mt-3 flex min-h-12 items-center justify-between border-b border-line font-display text-[27px] font-extrabold tracking-[-0.03em] text-ink no-underline"
              >
                Shop all
                <ArrowRight className="size-5 text-oxide" aria-hidden="true" />
              </Link>
              <div className="mt-4 grid grid-cols-2 gap-x-4">
                {CATEGORIES.map((category) => (
                  <Link
                    key={category.id}
                    href={`/shop?category=${category.id}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-12 items-center justify-between gap-2 border-b border-line/70 text-[15px] font-semibold text-ink no-underline transition-colors hover:text-oxide"
                  >
                    {category.shortName}
                    <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </nav>

            <nav aria-label="Help" className="mt-8">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
                Orders &amp; delivery
              </p>
              <div className="mt-2 flex flex-col">
                <Link
                  href="/track"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center gap-3 border-b border-line/70 text-[15px] font-semibold text-ink no-underline"
                >
                  <PackageSearch className="size-[18px] text-oxide" aria-hidden="true" />
                  Track an order
                </Link>
                <Link
                  href="/delivery"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center gap-3 border-b border-line/70 text-[15px] font-semibold text-ink no-underline"
                >
                  <Truck className="size-[18px] text-oxide" aria-hidden="true" />
                  Delivery &amp; coverage
                </Link>
              </div>
            </nav>

            <p className="mt-8 max-w-[34ch] text-sm leading-relaxed text-muted">
              Tools and site supplies dispatched from Akure, Ondo State, with every delivery quoted and booked
              through Travella.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
