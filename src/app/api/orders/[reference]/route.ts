import { errorResponse } from "@/lib/api-error";
import { getOrderWithTracking } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  try {
    const { reference } = await params;
    const order = await getOrderWithTracking(reference);
    if (!order) {
      return Response.json(
        { success: false, error: "ORDER_NOT_FOUND", message: "We could not find an order with that reference." },
        { status: 404 },
      );
    }

    // Public tracking view: omit the customer's email, phone and notes.
    return Response.json({
      success: true,
      order: {
        reference: order.reference,
        createdAt: order.createdAt,
        destination: order.destination,
        items: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          lineTotal: item.lineTotal,
        })),
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        total: order.total,
        currency: order.currency,
        payment: order.payment
          ? {
              method: order.payment.method,
              status: order.payment.status,
              provider: order.payment.provider,
              reference: order.payment.reference,
              amount: order.payment.amount,
              currency: order.payment.currency,
              paidAt: order.payment.paidAt,
              refundStatus: order.payment.refundStatus,
            }
          : { method: "pay_on_delivery", status: "due_on_delivery" },
        travella: order.travella,
        tracking: order.tracking,
        trackingLive: order.trackingLive,
        trackingWarning: order.trackingWarning,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
