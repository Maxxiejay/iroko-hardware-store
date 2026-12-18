import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <section className="bg-cream py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[760px] px-5 text-center sm:px-8">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-sand text-ink">
          <SearchX className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-6 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-oxide">
          404 · Page not found
        </p>
        <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,4rem)] font-extrabold leading-[0.96] tracking-[-0.04em]">
          This page isn&apos;t on the shelf.
        </h1>
        <p className="mx-auto mt-4 max-w-[46ch] text-[16px] leading-relaxed text-muted">
          The link may be old or mistyped. Head back to the shop to browse tools and site supplies, or track an
          existing order.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/shop" className={buttonClass("primary", "lg", "group")}>
            Shop the range
            <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <Link href="/track" className={buttonClass("outline", "lg")}>
            Track an order
          </Link>
        </div>
      </div>
    </section>
  );
}
