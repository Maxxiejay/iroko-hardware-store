import { z } from "zod";
import { ApiError, errorResponse } from "@/lib/api-error";
import { createDeliveryQuote } from "@/lib/orders";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(120),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(40),
  destination: z.object({
    address: z.string().trim().min(6, "Enter a full street address.").max(240),
    city: z.string().trim().min(2, "Choose a city.").max(80),
    state: z.string().trim().min(2, "Choose a state.").max(80),
    landmark: z.string().trim().max(160).optional().or(z.literal("")),
  }),
  phone: z.string().trim().min(7, "Enter the delivery phone number.").max(30),
});

function zodFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

export async function POST(request: Request) {
  try {
    const limit = checkRateLimit("quote", getClientKey(request), 12, 10 * 60_000);
    if (!limit.ok) {
      return Response.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: "You have requested a lot of quotes in a short time. Please wait a few minutes and try again.",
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

    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Check the delivery details and try again.",
        zodFields(parsed.error),
      );
    }

    const { items, destination, phone } = parsed.data;
    const quote = await createDeliveryQuote({
      items,
      destination: {
        address: destination.address,
        city: destination.city,
        state: destination.state,
        landmark: destination.landmark || undefined,
      },
      phone,
    });

    return Response.json({ success: true, quote });
  } catch (error) {
    return errorResponse(error);
  }
}
