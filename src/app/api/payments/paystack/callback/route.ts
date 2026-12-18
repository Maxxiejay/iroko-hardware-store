import { ApiError } from "@/lib/api-error";
import { finalizePaystackPayment } from "@/lib/payments";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Hosted-checkout / redirect return URL given to Paystack as callback_url.
 * The popup flow verifies client-side without leaving the page; this route is
 * the fallback for mobile webviews and redirect-style checkouts.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const reference =
    (url.searchParams.get("reference") || url.searchParams.get("trxref") || "").trim();

  const redirect = (path: string) => Response.redirect(new URL(path, request.url), 303);

  if (!reference) {
    return redirect("/checkout?payment=failed&reason=missing_reference");
  }

  try {
    const result = await finalizePaystackPayment(reference);
    if (result.status === "paid") {
      return redirect(`/orders/${encodeURIComponent(result.order.reference)}?new=1&paid=1`);
    }
    return redirect(`/checkout?payment=failed&reason=${encodeURIComponent(result.status)}`);
  } catch (error) {
    if (error instanceof ApiError) {
      console.error(`[paystack:callback] ${reference}: ${error.code} ${error.message}`);
      const reason = error.code.toLowerCase();
      const store = await readStore();
      const existing = Object.values(store.orders).find(
        (o) => o.payment?.reference === reference || o.quoteId === store.payments[reference]?.quoteId,
      );
      if (existing) {
        return redirect(`/orders/${encodeURIComponent(existing.reference)}`);
      }
      return redirect(`/checkout?payment=failed&reason=${encodeURIComponent(reason)}`);
    }
    console.error("[paystack:callback] unexpected error:", error);
    return redirect("/checkout?payment=failed&reason=server_error");
  }
}
