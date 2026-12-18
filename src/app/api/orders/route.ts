import { z } from "zod";
import { ApiError, errorResponse } from "@/lib/api-error";
import { placeOrder } from "@/lib/orders";
import { startPaystackCheckout } from "@/lib/payments";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";
import type { StoredOrder } from "@/lib/store";

export const dynamic = "force-dynamic";

const orderSchema = z.object({
  quoteId: z.string().trim().min(4, "Get a delivery quote before placing your order.").max(120),
  paymentMethod: z.enum(["pay_on_delivery", "paystack"]).optional().default("pay_on_delivery"),
  restartPayment: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(120),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(40),
  customer: z.object({
    fullName: z.string().trim().min(2, "Enter the receiver's full name.").max(120),
    email: z.string().trim().email("Enter a valid email address.").max(180),
    phone: z.string().trim().min(7, "Enter a phone number for the delivery.").max(30),
    notes: z.string().trim().max(600).optional().or(z.literal("")),
  }),
  destination: z.object({
    address: z.string().trim().min(6, "Enter a full street address.").max(240),
    city: z.string().trim().min(2, "Choose a city.").max(80),
    state: z.string().trim().min(2, "Choose a state.").max(80),
    landmark: z.string().trim().max(160).optional().or(z.literal("")),
  }),
});

function zodFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

function orderSummary(order: StoredOrder) {
  const paid = order.payment?.method === "paystack" && order.payment.status === "paid";
  return {
    reference: order.reference,
    createdAt: order.createdAt,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    currency: order.currency,
    packageCode: order.travella.packageCode,
    status: order.travella.status,
    test: order.travella.mode === "test",
    paymentMethod: order.payment?.method ?? "pay_on_delivery",
    paid,
  };
}

export async function POST(request: Request) {
  try {
    const limit = checkRateLimit("order", getClientKey(request), 15, 10 * 60_000);
    if (!limit.ok) {
      return Response.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: "Too many order attempts in a short time. Please wait a few minutes and try again.",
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

    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Check the highlighted fields and try again.",
        zodFields(parsed.error),
      );
    }

    const { quoteId, paymentMethod, restartPayment, items, customer, destination } = parsed.data;
    const checkout = {
      quoteId,
      paymentMethod,
      restartPayment,
      items,
      customer: {
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        notes: customer.notes || undefined,
      },
      destination: {
        address: destination.address,
        city: destination.city,
        state: destination.state,
        landmark: destination.landmark || undefined,
      },
    };

    if (paymentMethod === "paystack") {
      const result = await startPaystackCheckout(checkout);
      if (result.kind === "order") {
        return Response.json({ success: true, requiresPayment: false, order: orderSummary(result.order) });
      }
      return Response.json(
        {
          success: true,
          requiresPayment: true,
          payment: result.payment,
        },
        { status: 201 },
      );
    }

    const order = await placeOrder(checkout);
    return Response.json(
      { success: true, requiresPayment: false, order: orderSummary(order) },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
