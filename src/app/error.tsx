"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { buttonClass } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="bg-cream py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[760px] px-5 text-center sm:px-8">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-sand text-ink">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-6 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-oxide">
          Something went wrong
        </p>
        <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,4rem)] font-extrabold leading-[0.96] tracking-[-0.04em]">
          We dropped a bolt.
        </h1>
        <p className="mx-auto mt-4 max-w-[48ch] text-[16px] leading-relaxed text-muted">
          This page hit an unexpected error. Try again, or head back to the shop. If you were placing an order,
          check your email or the Track page before retrying so you do not book twice.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button type="button" onClick={reset} className={buttonClass("primary", "lg", "group")}>
            <RotateCcw className="size-[18px]" aria-hidden="true" />
            Try this page again
          </button>
          <Link href="/shop" className={buttonClass("outline", "lg")}>
            Back to the shop
          </Link>
        </div>
      </div>
    </section>
  );
}
