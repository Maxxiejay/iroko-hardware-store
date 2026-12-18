import { ArrowRight, Search } from "lucide-react";
import { buttonClass, inputClass, labelClass } from "@/components/ui";

export function TrackOrderForm({
  defaultValue = "",
  autoFocus = false,
}: {
  defaultValue?: string;
  autoFocus?: boolean;
}) {
  return (
    <form action="/track" method="get" className="w-full">
      <label htmlFor="track-ref" className={labelClass}>
        Order reference or package code
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="track-ref"
            name="ref"
            type="text"
            defaultValue={defaultValue}
            autoFocus={autoFocus}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="IRK-7K4M2P or PKG-087"
            className={`${inputClass} h-[54px] pl-11 font-mono text-base uppercase tracking-[0.04em] placeholder:normal-case placeholder:tracking-normal`}
            required
          />
        </div>
        <button type="submit" className={buttonClass("primary", "lg", "group shrink-0")}>
          Track order
          <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
        Your order reference was shown on the confirmation page and looks like{" "}
        <span className="font-mono font-medium text-ink">IRK-XXXXXX</span>. A Travella package code such as{" "}
        <span className="font-mono font-medium text-ink">PKG-000</span> also works.
      </p>
    </form>
  );
}
