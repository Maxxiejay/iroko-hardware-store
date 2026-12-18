import { Check, CircleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { statusLabel } from "@/lib/format";

const STEPS = [
  { label: "Booked", description: "Package registered with Travella" },
  { label: "In transit", description: "On the road from Akure" },
  { label: "Out for delivery", description: "With the rider for hand-off" },
  { label: "Delivered", description: "Handed over at the address" },
];

const STEP_INDEX: Record<string, number> = {
  pending: 0,
  order_placed: 0,
  paid: 0,
  unpaid: 0,
  confirmed: 0,
  picked_up: 1,
  in_transit: 1,
  out_for_delivery: 2,
  delivered: 3,
};

export function OrderProgress({ status }: { status: string }) {
  if (status === "cancelled" || status === "returned") {
    return (
      <div className="rounded-[10px] border border-danger/25 bg-[#fbeeea] p-4">
        <div className="flex items-start gap-2.5">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-bold text-danger">
              This package is marked {statusLabel(status).toLowerCase()}.
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink/75">
              Contact us at hello@iroko.example with your order reference and we will sort it out with Travella.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const current = STEP_INDEX[status] ?? 0;

  return (
    <ol className="grid grid-cols-4 gap-2 sm:gap-4" aria-label="Delivery progress">
      {STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.label} className="min-w-0">
            <div className="flex items-center">
              <span
                className={cn(
                  "inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors sm:size-9",
                  done && "border-ink bg-ink text-cream",
                  active && "border-oxide bg-oxide text-white",
                  !done && !active && "border-line bg-cream text-muted",
                )}
                aria-hidden="true"
              >
                {done ? (
                  <Check className="size-4" strokeWidth={2.6} />
                ) : active && status === "delivered" ? (
                  <Check className="size-4" strokeWidth={2.6} />
                ) : active ? (
                  <span className="size-2 animate-pulse-dot rounded-full bg-white" />
                ) : (
                  <span>{index + 1}</span>
                )}
              </span>
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn("ml-2 h-[2px] flex-1 rounded-full", index < current ? "bg-ink" : "bg-line")}
                />
              ) : null}
            </div>
            <p
              className={cn(
                "mt-2.5 text-[12.5px] font-bold leading-tight sm:text-sm",
                active ? "text-ink" : done ? "text-ink" : "text-muted",
              )}
            >
              {step.label}
            </p>
            <p className="mt-1 hidden text-xs leading-snug text-muted sm:block">{step.description}</p>
            {active ? (
              <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-oxide sm:hidden">
                Current
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export function statusPillClass(status: string): string {
  if (status === "delivered") return "border-success/25 bg-success/10 text-success";
  if (status === "cancelled" || status === "returned") return "border-danger/25 bg-danger/10 text-danger";
  if (status === "in_transit" || status === "out_for_delivery" || status === "picked_up") {
    return "border-oxide/25 bg-oxide/10 text-oxide-dark";
  }
  return "border-line bg-sand text-ink";
}

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold",
        statusPillClass(status),
      )}
    >
      {status === "delivered" ? (
        <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      ) : status === "cancelled" || status === "returned" ? (
        <X className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      ) : (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      )}
      {statusLabel(status)}
    </span>
  );
}
