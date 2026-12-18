import { z } from "zod";
import { ApiError, errorResponse } from "@/lib/api-error";
import { finalizePaystackPayment } from "@/lib/payments";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const schema = z.object({
  reference: z.string().trim().min(4, "Missing Paystack payment reference.").max(120),
});

export async function POST(request: Request) {
  try {
    const limit = checkRateLimit("pay-verify", getClientKey(request), 40, 10 * 60_000);
    if (!limit.ok) {
      return Response.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: "Too many payment checks in a short time. Please wait a moment and try again.",
        },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ApiError(400, "INVALID_JSON", "The request body could not be read.");
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, "VALIDATION_ERROR", "Missing Paystack payment reference.");
    }

    const result = await finalizePaystackPayment(parsed.data.reference);
    if (result.status === "paid") {
      return Response.json({
        success: true,
        order: {
          reference: result.order.reference,
          packageCode: result.order.travella.packageCode,
          total: result.order.total,
          paid: true,
          paymentMethod: "paystack",
        },
      });
    }

    // Payment was captured but delivery booking failed; a refund is queued or
    // needs manual attention. 409 keeps the checkout in place and shows copy.
    return Response.json(
      {
        success: false,
        error: result.status === "refund_failed" ? "BOOKING_FAILED_REFUND_FAILED" : "BOOKING_FAILED_REFUND_PENDING",
        message: result.message,
        refund: { status: result.status, paymentReference: result.paymentReference },
      },
      { status: 409 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
