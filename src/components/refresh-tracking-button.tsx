"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export function RefreshTrackingButton({ syncedAt }: { syncedAt: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="hidden text-xs text-muted sm:inline">Last checked {formatDateTime(syncedAt)}</span>
      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[7px] border-[1.5px] border-ink/25 bg-cream px-4 text-sm font-bold text-ink transition-all hover:-translate-y-0.5 hover:border-ink hover:bg-ink hover:text-cream disabled:pointer-events-none disabled:opacity-60"
      >
        <RefreshCw className={cn("size-4", pending && "animate-spin")} aria-hidden="true" />
        {pending ? "Checking Travella…" : "Refresh tracking"}
      </button>
    </div>
  );
}
