import { ApiError } from "@/lib/api-error";
import { finalizePaystackPayment } from "@/lib/payments";
import {
  isPaystackConfigured,
  verifyLegacyWebhookSignature,
  verifySignedWebhookSignature,
} from "@/lib/paystack";

export const dynamic = "force-dynamic";

/**
 * Paystack webhook receiver: POST /api/payments/paystack/webhook
 *
 * Supports both signature headers:
 *  - Paystack-Signature: t=<ts>,v1=<kid>:<hmac>  -> needs PAYSTACK_WEBHOOK_SECRET
 *  - x-paystack-signature: hex HMAC-SHA512(rawBody, PAYSTACK_SECRET_KEY)
 *
 * charge.success is acknowledged with 200 and then verified + booked
 * idempotently. The popup verification route and this webhook can safely race:
 * finalization is locked per order and Travella's Idempotency-Key is reused.
 */
export async function POST(request: Request) {
  if (!isPaystackConfigured()) {
    console.error("[paystack:webhook] PAYSTACK_SECRET_KEY is not configured; rejecting event.");
    return Response.json({ success: false, error: "PAYSTACK_NOT_CONFIGURED" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signedHeader = request.headers.get("paystack-signature");
  const legacyHeader = request.headers.get("x-paystack-signature");

  let valid = false;
  if (signedHeader) {
    valid = verifySignedWebhookSignature(rawBody, signedHeader);
    if (!valid && !process.env.PAYSTACK_WEBHOOK_SECRET) {
      console.error("[paystack:webhook] Paystack-Signature received but PAYSTACK_WEBHOOK_SECRET is not set.");
    }
  } else if (legacyHeader) {
    valid = verifyLegacyWebhookSignature(rawBody, legacyHeader);
  }

  if (!valid) {
    return Response.json({ success: false, error: "INVALID_SIGNATURE" }, { status: 401 });
  }

  let payload: {
    event?: string;
    data?: { reference?: string; status?: string; amount?: number; currency?: string };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ success: false, error: "INVALID_JSON" }, { status: 400 });
  }

  const event = payload.event;
  if (event !== "charge.success" || !payload.data?.reference) {
    return Response.json({ success: true, received: true, ignored: true });
  }

  const reference = payload.data.reference;
  try {
    const result = await finalizePaystackPayment(reference);
    if (result.status === "paid") {
      return Response.json({ success: true, received: true, orderReference: result.order.reference });
    }
    console.error(
      `[paystack:webhook] payment ${reference} captured but booking failed; refund status=${result.status}`,
    );
    // Acknowledge so Paystack stops retrying: the refund path is recorded locally.
    return Response.json({ success: true, received: true, refundStatus: result.status });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === "PAYMENT_NOT_FOUND") {
        console.error(`[paystack:webhook] charge.success for unknown reference ${reference}`);
        return Response.json({ success: true, received: true, ignored: true });
      }
      if (error.code === "PAYSTACK_VERIFY_FAILED" || error.status >= 500) {
        // Transient verification/upstream issue: non-2xx lets Paystack retry.
        console.error(`[paystack:webhook] retryable failure for ${reference}: ${error.code} ${error.message}`);
        return Response.json({ success: false, error: error.code }, { status: 500 });
      }
      console.error(`[paystack:webhook] ${reference}: ${error.code} ${error.message}`);
      return Response.json({ success: true, received: true });
    }
    console.error("[paystack:webhook] unexpected error:", error);
    return Response.json({ success: false, error: "WEBHOOK_PROCESSING_FAILED" }, { status: 500 });
  }
}
