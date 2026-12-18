import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  Truck,
} from "lucide-react";
import { getOrderWithTracking } from "@/lib/orders";
import {
  checkpointLabel,
  formatDateTime,
  formatDeliveryType,
  formatNaira,
  formatWeight,
  statusLabel,
} from "@/lib/format";
import { cn } from "@/lib/cn";
import { OrderProgress, StatusPill } from "@/components/order-progress";
import { RefreshTrackingButton } from "@/components/refresh-tracking-button";
import { TrackOrderForm } from "@/components/track-order-form";
import { buttonClass } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order tracking",
  description: "Follow an Iroko Supply Co. order from booking to delivery.",
};

interface TimelineEntry {
  status: string;
  title: string;
  description?: string | null;
  location?: string | null;
  timestamp?: string | null;
  isEstimate?: boolean;
}

function buildTimeline(
  checkpoints: Array<{
    status: string;
    title?: string;
    description?: string | null;
    location?: string | null;
    timestamp?: string | null;
  }>,
  order: NonNullable<Awaited<ReturnType<typeof getOrderWithTracking>>>,
): TimelineEntry[] {
  if (!checkpoints || checkpoints.length === 0) {
    const location = [order.tracking.pickupCity, order.tracking.pickupState].filter(Boolean).join(", ");
    return [
      {
        status: order.tracking.status,
        title: "Order booked with Travella",
        description: `Package ${order.travella.packageCode} was created from your delivery quote. We are waiting for the first carrier checkpoint.`,
        location: location || "Akure, Ondo",
        timestamp: order.createdAt,
      },
    ];
  }

  return checkpoints
    .map((checkpoint, index) => ({
      checkpoint,
      index,
      time: new Date(checkpoint.timestamp ?? 0).getTime() || 0,
    }))
    .sort((a, b) => b.time - a.time || b.index - a.index)
    .map(({ checkpoint }) => ({
      status: checkpoint.status,
      title: checkpointLabel(checkpoint),
      description: checkpoint.description,
      location: checkpoint.location,
      timestamp: checkpoint.timestamp,
    }));
}

function OrderNotFound({ reference }: { reference: string }) {
  const shown = reference.trim().slice(0, 40);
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
              Order not found
            </span>
          </nav>
        </div>
      </div>
      <section className="bg-cream py-12 sm:py-16">
        <div className="mx-auto w-full max-w-[760px] px-5 sm:px-8">
          <div className="rounded-[14px] border border-line bg-paper p-6 sm:p-8">
            <div className="flex size-14 items-center justify-center rounded-full bg-sand text-ink">
              <CircleAlert className="size-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-[clamp(2rem,4vw,2.8rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
              We couldn&apos;t find that order.
            </h1>
            <p className="mt-3 max-w-[54ch] text-[15.5px] leading-relaxed text-muted">
              {shown ? (
                <>
                  Nothing is stored under <span className="font-mono font-medium text-ink">{shown}</span>. Check the
                  reference from your confirmation page, or enter a Travella package code instead.
                </>
              ) : (
                "Enter the reference from your confirmation page, or a Travella package code."
              )}
            </p>
            <div className="mt-6">
              <TrackOrderForm defaultValue={shown} autoFocus />
            </div>
            <div className="mt-6 border-t border-line pt-5">
              <Link href="/shop" className={buttonClass("outline", "md", "group")}>
                Back to the shop
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ new?: string | string[] }>;
}) {
  const [{ reference }, query] = await Promise.all([params, searchParams]);
  const order = await getOrderWithTracking(reference);

  if (!order) return <OrderNotFound reference={reference} />;

  const isNew = query.new === "1";
  const status = order.tracking.status || order.travella.status || "pending";
  const checkpoints = order.tracking.checkpoints ?? [];
  const timeline = buildTimeline(checkpoints, order);
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const isTest = order.travella.mode === "test";
  const pickupLabel = [order.tracking.pickupCity, order.tracking.pickupState].filter(Boolean).join(", ") || "Akure, Ondo";
  const travellaPayment = order.tracking.paymentStatus ?? order.travella.paymentStatus;
  const travellaPaymentLabel =
    travellaPayment === "test" ? "Test wallet settled" : travellaPayment ? statusLabel(travellaPayment) : "—";
  const isPrepaid = order.payment?.method === "paystack" && order.payment.status === "paid";
  const paymentMethodLabel = isPrepaid
    ? order.payment?.channel
      ? `Paystack · ${order.payment.channel} · paid`
      : "Paystack · paid before delivery"
    : "Pay on delivery";
  const detailRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Order reference", value: order.reference, mono: true },
    { label: "Travella package", value: order.travella.packageCode, mono: true },
    { label: "Quote", value: order.quoteId, mono: true },
    { label: "Pickup point", value: pickupLabel },
    { label: "Parcel weight", value: formatWeight(order.weightKg) },
    { label: "Placed", value: formatDateTime(order.createdAt) },
    { label: "Payment", value: paymentMethodLabel },
    ...(isPrepaid && order.payment?.reference
      ? [
          { label: "Paystack reference", value: order.payment.reference, mono: true },
          { label: "Paid", value: formatDateTime(order.payment.paidAt) },
        ]
      : []),
    { label: "Travella delivery wallet", value: travellaPaymentLabel },
  ];

  return (
    <>
      {/* ------------------------------------------------------------ Header */}
      <div className="border-b border-line bg-paper">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-9 pt-6 sm:px-8 sm:pb-10 sm:pt-7 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            <Link href="/track" className="text-muted no-underline transition-colors hover:text-oxide">
              Track
            </Link>
            <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              {order.reference}
            </span>
          </nav>

          {isNew ? (
            <div className="mt-6 flex items-start gap-3 rounded-[12px] border border-success/25 bg-[#edf6ef] p-4 sm:items-center sm:p-5">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-success sm:mt-0" aria-hidden="true" />
              <div>
                <p className="text-[15px] font-bold text-ink">
                  {isPrepaid
                    ? "Order confirmed. Payment received and your delivery is booked with Travella."
                    : "Order confirmed. Your delivery is booked with Travella."}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted">
                  Keep your order reference <span className="font-mono font-semibold text-ink">{order.reference}</span>{" "}
                  and package code{" "}
                  <span className="font-mono font-semibold text-ink">{order.travella.packageCode}</span>.{" "}
                  {isPrepaid
                    ? `We received ${formatNaira(order.total)} via Paystack${
                        order.payment?.reference ? ` (${order.payment.reference})` : ""
                      }; nothing more is due on delivery.`
                    : `Pay the rider ${formatNaira(order.total)} when the parcel arrives.`}
                </p>
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.15em] text-oxide">
                <span aria-hidden="true" className="h-[1.5px] w-4 bg-current opacity-70" />
                {isNew ? "Order confirmed" : "Order tracking"}
              </p>
              <h1 className="mt-4 break-words font-display text-[clamp(2.3rem,5vw,4rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
                Order {order.reference}.
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
                <span>Placed {formatDateTime(order.createdAt)}</span>
                <span aria-hidden="true" className="hidden h-3.5 w-px bg-line sm:block" />
                <span>
                  Travella package{" "}
                  <span className="font-mono font-medium text-ink">{order.travella.packageCode}</span>
                </span>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em]",
                    isTest
                      ? "border-ochre/50 bg-ochre/15 text-ink"
                      : "border-success/25 bg-success/10 text-success",
                  )}
                >
                  {isTest ? "Sandbox order" : "Live order"}
                </span>
              </div>
            </div>
            <RefreshTrackingButton syncedAt={order.tracking.lastSyncedAt} />
          </div>
        </div>
      </div>

      {/* -------------------------------------------------------------- Body */}
      <section className="bg-cream py-8 sm:py-12">
        <div className="mx-auto grid w-full max-w-[1320px] gap-7 px-5 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-10 lg:px-12">
          <div className="space-y-6">
            {/* Status */}
            <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                    Delivery status
                  </h2>
                  <p className="mt-1.5 text-sm text-muted">
                    Live from Travella for package{" "}
                    <span className="font-mono font-medium text-ink">{order.travella.packageCode}</span>
                  </p>
                </div>
                <StatusPill status={status} />
              </div>

              <div className="mt-7">
                <OrderProgress status={status} />
              </div>

              {order.trackingWarning ? (
                <div className="mt-5 flex items-start gap-2.5 rounded-[10px] border border-ochre/50 bg-ochre/10 px-4 py-3 text-sm leading-relaxed text-ink">
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-oxide" aria-hidden="true" />
                  <span>{order.trackingWarning}</span>
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-[13px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="size-4 text-oxide" aria-hidden="true" />
                  {formatDeliveryType(order.travella.deliveryType)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 text-oxide" aria-hidden="true" />
                  {pickupLabel} → {order.tracking.deliveryCity ?? order.destination.city},{" "}
                  {order.destination.state}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      order.trackingLive ? "bg-success" : "bg-ochre",
                    )}
                  />
                  {order.trackingLive ? "Fetched live just now" : "Showing last stored update"}
                </span>
              </div>
            </div>

            {/* Timeline */}
            <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                  Tracking history
                </h2>
                <span className="rounded-full border border-line bg-cream px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                  {checkpoints.length > 0 ? `${checkpoints.length} ${checkpoints.length === 1 ? "checkpoint" : "checkpoints"}` : "Awaiting first scan"}
                </span>
              </div>

              {checkpoints.length === 0 ? (
                <p className="mt-3.5 text-sm leading-relaxed text-muted">
                  Travella has not posted a carrier checkpoint yet. Press{" "}
                  <span className="font-semibold text-ink">Refresh tracking</span> to check again.
                </p>
              ) : null}

              <ol className="mt-6">
                {timeline.map((entry, index) => {
                  const latest = index === 0;
                  return (
                    <li key={`${entry.status}-${entry.timestamp ?? index}-${index}`} className="relative flex gap-4 pb-7 last:pb-0">
                      {index < timeline.length - 1 ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-[7px] top-4 h-[calc(100%-8px)] w-[1.5px] bg-line"
                        />
                      ) : null}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "relative z-10 mt-1.5 size-4 shrink-0 rounded-full border-[3px] border-paper",
                          latest ? "bg-oxide ring-2 ring-oxide/20" : "bg-ink/25",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                          <p className="text-[15px] font-bold leading-snug text-ink">
                            {entry.title}
                            {latest ? (
                              <span className="ml-2 inline-flex translate-y-[-1px] items-center rounded-full bg-oxide/10 px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-[0.08em] text-oxide-dark">
                                Latest
                              </span>
                            ) : null}
                          </p>
                          <time
                            dateTime={entry.timestamp ?? undefined}
                            className="font-mono shrink-0 text-xs text-muted"
                          >
                            {formatDateTime(entry.timestamp)}
                          </time>
                        </div>
                        {entry.description ? (
                          <p className="mt-1.5 text-sm leading-relaxed text-muted">{entry.description}</p>
                        ) : null}
                        {entry.location ? (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                            <MapPin className="size-3.5 text-oxide" aria-hidden="true" />
                            {entry.location}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Items + totals */}
            <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                  Items in this parcel
                </h2>
                <span className="text-[13px] font-semibold text-muted">
                  {itemCount} {itemCount === 1 ? "item" : "items"} · {formatWeight(order.weightKg)}
                </span>
              </div>

              <ul className="mt-5 divide-y divide-line border-y border-line">
                {order.items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3.5 py-4">
                    <Link
                      href={`/shop/${item.slug}`}
                      className="relative size-14 shrink-0 overflow-hidden rounded-[8px] border border-line bg-sand"
                    >
                      <Image src={item.image} alt={item.name} fill sizes="56px" className="object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/shop/${item.slug}`}
                        className="text-[15px] font-bold leading-snug text-ink no-underline transition-colors hover:text-oxide"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatNaira(item.unitPrice)} × {item.quantity} · {item.sku}
                      </p>
                    </div>
                    <p className="font-display font-bold tabular-nums tracking-[-0.02em] shrink-0 text-[15px]">{formatNaira(item.lineTotal)}</p>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-2.5 text-[15px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[15px]">{formatNaira(order.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">
                    Delivery via Travella{" "}
                    <span className="text-xs text-muted/80">({formatDeliveryType(order.travella.deliveryType)})</span>
                  </dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[15px]">{formatNaira(order.deliveryFee)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-ink/15 pt-3.5">
                  <dt className="font-bold text-ink">{isPrepaid ? "Total paid" : "Total due on delivery"}</dt>
                  <dd className="font-display font-bold tabular-nums tracking-[-0.02em] text-[28px] leading-none">{formatNaira(order.total)}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Sidebar */}
          <aside className="space-y-6 lg:sticky lg:top-24">
            <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                Delivery details
              </h2>
              <div className="mt-5 flex items-start gap-3 border-t border-line pt-5">
                <MapPin className="mt-0.5 size-[18px] shrink-0 text-oxide" aria-hidden="true" />
                <address className="not-italic">
                  <p className="text-[15px] font-bold text-ink">{order.customer.fullName}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink/80">{order.destination.address}</p>
                  {order.destination.landmark ? (
                    <p className="text-sm leading-relaxed text-muted">Near {order.destination.landmark}</p>
                  ) : null}
                  <p className="mt-1 text-[15px] leading-relaxed text-ink/80">
                    {order.destination.city}, {order.destination.state}
                    <br />
                    {order.destination.country}
                  </p>
                </address>
              </div>

              <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-muted">Phone</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      <a href={`tel:${order.customer.phone.replace(/\s+/g, "")}`} className="text-ink no-underline hover:text-oxide">
                        {order.customer.phone}
                      </a>
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Email</dt>
                    <dd className="mt-0.5 break-all font-semibold text-ink">{order.customer.email}</dd>
                  </div>
                </div>
              </dl>

              {order.customer.notes ? (
                <div className="mt-5 rounded-[10px] border border-line bg-cream px-4 py-3">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                    Delivery notes
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/80">{order.customer.notes}</p>
                </div>
              ) : null}
            </div>

            <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-6">
              <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                Order details
              </h2>
              <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
                {detailRows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-4">
                    <dt className="text-muted">{row.label}</dt>
                    <dd className={cn("text-right font-semibold text-ink", row.mono && "mono text-[13px] font-medium")}>
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-[14px] border border-line bg-ink p-5 text-cream sm:p-6">
              <div className="flex items-center gap-2.5">
                <PackageCheck className="size-5 text-ochre" aria-hidden="true" />
                <h2 className="font-display text-[22px] font-extrabold leading-none tracking-[-0.03em]">
                  Need a hand?
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-cream/70">
                Send us your order reference and we&apos;ll check the delivery with Travella.
              </p>
              <a
                href={`mailto:hello@iroko.example?subject=${encodeURIComponent(`Order ${order.reference}`)}`}
                className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-cream underline decoration-cream/30 underline-offset-4 transition-colors hover:text-ochre hover:decoration-ochre"
              >
                <Mail className="size-4" aria-hidden="true" />
                hello@iroko.example
              </a>
              <div className="mt-4 flex flex-col gap-2 border-t border-cream/15 pt-4">
                <Link
                  href="/track"
                  className="inline-flex min-h-11 items-center text-sm font-bold text-cream no-underline transition-colors hover:text-ochre"
                >
                  Track another order →
                </Link>
                <Link
                  href="/shop"
                  className="inline-flex min-h-11 items-center text-sm font-bold text-cream no-underline transition-colors hover:text-ochre"
                >
                  Continue shopping →
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
