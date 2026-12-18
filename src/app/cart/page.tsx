import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CartPageClient } from "@/components/cart-page-client";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review your Iroko Supply Co. cart before checkout.",
};

export default function CartPage() {
  return (
    <>
      <div className="border-b border-line bg-paper">
        <div className="mx-auto w-full max-w-[1320px] px-5 py-5 sm:px-8 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              Cart
            </span>
          </nav>
        </div>
      </div>
      <CartPageClient />
    </>
  );
}
