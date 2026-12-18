import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, CircleAlert, MapPin, PackageCheck, Truck } from "lucide-react";
import { getStoredOrder } from "@/lib/orders";
import { TrackOrderForm } from "@/components/track-order-form";
import { Eyebrow } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track an order",
  description: "Track an Iroko Supply Co. order with your IRK order reference or Travella package code.",
};

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.ref) ? params.ref[0] : params.ref;
  const reference = typeof raw === "string" ? raw.trim().slice(0, 64) : "";

  let notFoundMessage: string | null = null;
  if (reference) {
    const order = await getStoredOrder(reference);
    if (order) redirect(`/orders/${encodeURIComponent(order.reference)}`);
    notFoundMessage = `We couldn't find an order matching “${reference}”. Check the reference and try again.`;
  }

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
              Track order
            </span>
          </nav>
        </div>
      </div>

      <section className="bg-cream py-12 sm:py-16 lg:py-20">
        <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16 lg:px-12">
          <div>
            <Eyebrow className="text-oxide">Order tracking</Eyebrow>
            <h1 className="mt-4 font-display text-[clamp(2.5rem,5vw,4.4rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
              Track your delivery.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[16.5px] leading-relaxed text-muted">
              Follow your parcel from our Akure pickup point to your door. Enter the order reference from your
              confirmation, or the Travella package code.
            </p>

            <ul className="mt-8 space-y-4 border-t border-line pt-6">
              {[
                {
                  icon: PackageCheck,
                  title: "Booked with Travella",
                  body: "Your confirmation shows an order reference and a package code.",
                },
                {
                  icon: Truck,
                  title: "Every checkpoint in one place",
                  body: "Status updates are pulled live from Travella, with the latest update we stored as a fallback.",
                },
                {
                  icon: MapPin,
                  title: "Delivery details alongside",
                  body: "See the address, parcel weight and items in the same view.",
                },
              ].map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3.5">
                  <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-paper text-oxide ring-1 ring-line">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-sans text-[15px] font-bold leading-snug text-ink">{title}</h2>
                    <p className="mt-0.5 max-w-[44ch] text-sm leading-relaxed text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[14px] border border-line bg-paper p-5 sm:p-7">
            <h2 className="font-display text-[28px] font-extrabold leading-none tracking-[-0.03em]">
              Find an order
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              References are not case-sensitive. Spaces are ignored.
            </p>
            {notFoundMessage ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-[10px] border border-danger/25 bg-[#fbeeea] px-4 py-3 text-sm leading-relaxed text-danger"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{notFoundMessage}</span>
              </div>
            ) : null}
            <div className="mt-6">
              <TrackOrderForm defaultValue={reference} autoFocus={Boolean(notFoundMessage)} />
            </div>

            <div className="mt-6 rounded-[10px] border border-line bg-cream px-4 py-3.5 text-[13px] leading-relaxed text-muted">
              <span className="font-bold text-ink">Placed an order just now?</span> Your confirmation page opens
              automatically with your order reference. Save it or bookmark the page to come back later.
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
