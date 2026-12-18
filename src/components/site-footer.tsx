import Link from "next/link";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { CATEGORIES } from "@/data/products";
import { Logo } from "@/components/ui";
import { TravellaStatusPill } from "@/components/travella-status";

export function SiteFooter() {
  return (
    <footer className="[&_:focus-visible]:outline-ochre bg-ink text-cream">
      <div className="mx-auto w-full max-w-[1320px] px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_0.9fr_1.1fr] lg:gap-12">
          <div>
            <Logo tone="light" />
            <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-cream/70">
              Tools, plumbing, electrical and site supplies for Nigerian builders and homeowners. Ordered online,
              quoted live and delivered with Travella.
            </p>
            <div className="mt-5 inline-flex rounded-full border border-cream/15 bg-cream/[0.04] px-3.5 py-2">
              <TravellaStatusPill className="text-cream/75" />
            </div>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-cream/50">
              Shop
            </h2>
            <ul className="mt-4 space-y-1">
              <li>
                <Link
                  href="/shop"
                  className="inline-flex min-h-9 items-center text-[15px] text-cream/85 no-underline transition-colors hover:text-ochre"
                >
                  Shop all
                </Link>
              </li>
              {CATEGORIES.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/shop?category=${category.id}`}
                    className="inline-flex min-h-9 items-center text-[15px] text-cream/85 no-underline transition-colors hover:text-ochre"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-cream/50">
              Orders
            </h2>
            <ul className="mt-4 space-y-1">
              <li>
                <Link
                  href="/delivery"
                  className="inline-flex min-h-9 items-center text-[15px] text-cream/85 no-underline transition-colors hover:text-ochre"
                >
                  Delivery &amp; coverage
                </Link>
              </li>
              <li>
                <Link
                  href="/track"
                  className="inline-flex min-h-9 items-center text-[15px] text-cream/85 no-underline transition-colors hover:text-ochre"
                >
                  Track an order
                </Link>
              </li>
              <li>
                <Link
                  href="/cart"
                  className="inline-flex min-h-9 items-center text-[15px] text-cream/85 no-underline transition-colors hover:text-ochre"
                >
                  Your cart
                </Link>
              </li>
              <li>
                <Link
                  href="/credits"
                  className="inline-flex min-h-9 items-center text-[15px] text-cream/85 no-underline transition-colors hover:text-ochre"
                >
                  Photo credits
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-cream/50">
              Pickup &amp; support
            </h2>
            <ul className="mt-4 space-y-3 text-[15px] text-cream/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-[18px] shrink-0 text-ochre" aria-hidden="true" />
                <span>
                  Dispatched from Akure,
                  <br />
                  Ondo State, Nigeria
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-[18px] shrink-0 text-ochre" aria-hidden="true" />
                <a
                  href="mailto:hello@iroko.example"
                  className="text-cream/85 underline decoration-cream/25 underline-offset-4 transition-colors hover:text-ochre hover:decoration-ochre"
                >
                  hello@iroko.example
                </a>
              </li>
            </ul>
            <a
              href="https://dev.travella.io"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-cream no-underline transition-colors hover:text-ochre"
            >
              Delivery API by Travella
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-cream/15 pt-6 text-[13px] text-cream/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Iroko Supply Co. Prices in Nigerian naira (₦).</p>
          <p>Photographs via Pexels. Travella is a trademark of its owner.</p>
        </div>
      </div>
    </footer>
  );
}
