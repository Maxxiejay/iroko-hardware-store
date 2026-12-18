import crypto from "node:crypto";
import { applyWebhookStatus } from "@/lib/orders";

export const dynamic = "force-dynamic";

/**
 * Receives Travella package.status_changed events.
 *
 * Configure in the Travella dashboard / PATCH /v1/webhook:
 *   url: https://<public-domain>/api/webhooks/travella
 * and set TRAVELLA_WEBHOOK_SECRET to the signing secret returned once at creation/rotation.
 * The signature is HMAC-SHA256(rawBody, secret) in the X-Travella-Signature header ("sha256=<hex>").
 */
export async function POST(request: Request) {
  const secret = process.env.TRAVELLA_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhook] TRAVELLA_WEBHOOK_SECRET is not set; rejecting event.");
    return Response.json({ success: false, error: "WEBHOOK_NOT_CONFIGURED" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signatureHeader = request.headers.get("x-travella-signature") ?? "";
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;

  const providedBuffer = Buffer.from(signatureHeader);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return Response.json({ success: false, error: "INVALID_SIGNATURE" }, { status: 401 });
  }

  let payload: {
    event?: string;
    test?: boolean;
    data?: {
      packageCode?: string;
      merchantReference?: string;
      status?: string;
      updatedAt?: string;
    };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ success: false, error: "INVALID_JSON" }, { status: 400 });
  }

  if (payload.event !== "package.status_changed" || !payload.data) {
    return Response.json({ success: true, received: true, ignored: true });
  }

  try {
    const reference = await applyWebhookStatus({
      packageCode: payload.data.packageCode,
      merchantReference: payload.data.merchantReference,
      status: payload.data.status,
      updatedAt: payload.data.updatedAt,
      test: payload.test,
    });
    return Response.json({ success: true, received: true, matchedOrder: reference });
  } catch (error) {
    console.error("[webhook] failed to apply status update:", error);
    return Response.json({ success: false, error: "WEBHOOK_PROCESSING_FAILED" }, { status: 500 });
  }
}
