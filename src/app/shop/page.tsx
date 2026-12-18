import type { Metadata } from "next";
import { CATEGORIES, PRODUCTS } from "@/data/products";
import { ShopClient } from "@/components/shop-client";

export const metadata: Metadata = {
  title: "Shop all hardware",
  description: `Browse ${PRODUCTS.length} tools and building supplies across power tools, hand tools, plumbing, electrical, safety and paint. Live delivery quotes at checkout.`,
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; q?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const initialCategory = CATEGORIES.some((c) => c.id === rawCategory) ? (rawCategory as string) : "all";
  const initialQuery = typeof rawQuery === "string" ? rawQuery.slice(0, 80) : "";

  return (
    <ShopClient
      key={`${initialCategory}|${initialQuery}`}
      initialCategory={initialCategory}
      initialQuery={initialQuery}
    />
  );
}
