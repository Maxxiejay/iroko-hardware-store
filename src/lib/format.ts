export function formatNaira(value: number): string {
  const rounded = Math.round(value);
  return `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(rounded)}`;
}

export function formatWeight(kg: number): string {
  const rounded = Math.round(kg * 100) / 100;
  const text = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  return `${text} kg`;
}

const DATE_TIME = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Africa/Lagos",
});

const DATE_ONLY = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Lagos",
});

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return `${DATE_TIME.format(date)} WAT`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return DATE_ONLY.format(date);
}

export function normalizeReference(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function formatDeliveryType(type: string | null | undefined): string {
  switch (type) {
    case "intra_city":
      return "Within Akure";
    case "interstate":
      return "Interstate delivery";
    case "inter_local":
      return "Interstate delivery";
    default:
      return type ? type.replace(/_/g, " ") : "Delivery";
  }
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return "Pending";
  const labels: Record<string, string> = {
    pending: "Booking received",
    order_placed: "Order placed",
    paid: "Paid",
    unpaid: "Unpaid",
    confirmed: "Confirmed",
    picked_up: "Picked up",
    in_transit: "In transit",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    cancelled: "Cancelled",
    returned: "Returned",
  };
  return labels[status] ?? status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function checkpointLabel(checkpoint: { status?: string; title?: string }): string {
  if (checkpoint.title && checkpoint.title.trim()) return checkpoint.title;
  return statusLabel(checkpoint.status);
}
