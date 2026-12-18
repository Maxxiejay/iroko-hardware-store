"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNaira } from "@/lib/format";

export interface TravellaStatusData {
  success: boolean;
  configured?: boolean;
  mode?: "live" | "test";
  test?: boolean;
  wallet?: { balance: number; currency: string; lastUpdated?: string };
  pickup?: { city: string; state: string; country: string };
  message?: string;
}

export function useTravellaStatus() {
  const [status, setStatus] = useState<TravellaStatusData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/travella/status", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as TravellaStatusData;
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        if (!cancelled) setStatus({ success: false, message: "Travella is not reachable right now." });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { status, loading };
}

export function TravellaStatusPill({
  className,
  showBalance = true,
}: {
  className?: string;
  showBalance?: boolean;
}) {
  const { status, loading } = useTravellaStatus();

  const ok = Boolean(status?.success && (status.mode === "live" || status.wallet));
  const mode = status?.mode === "live" ? "live" : "sandbox";

  let label = "Checking Travella…";
  if (!loading) {
    if (ok) {
      label =
        mode === "sandbox" && showBalance && status?.wallet
          ? `Travella sandbox · ${formatNaira(status.wallet.balance)} wallet`
          : `Travella ${mode} · connected`;
    } else if (status?.configured === false) {
      label = "Travella not configured";
    } else {
      label = "Travella status unavailable";
    }
  }

  return (
    <span
      className={cn("inline-flex items-center gap-2 text-xs font-medium", className)}
      title={
        ok && status?.pickup
          ? `Pickup point: ${status.pickup.city}, ${status.pickup.state}. ${mode === "sandbox" ? "No real money moves in sandbox mode." : "Live mode."}`
          : status?.message
      }
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-2 shrink-0 rounded-full",
          loading ? "bg-current opacity-40" : ok ? "animate-pulse-dot bg-[#6fcf97]" : "bg-oxide",
        )}
      />
      {label}
    </span>
  );
}
