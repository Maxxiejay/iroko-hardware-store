import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "ink" | "outline" | "outlineLight" | "cream";
type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2.5 rounded-[7px] border-[1.5px] font-sans font-bold leading-tight no-underline select-none transition-all duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none";

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-11 px-4 py-2.5 text-sm",
  md: "min-h-12 px-5 py-3 text-[15px]",
  lg: "min-h-[54px] px-7 py-[15px] text-base",
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-oxide bg-oxide text-white hover:-translate-y-0.5 hover:border-oxide-dark hover:bg-oxide-dark hover:shadow-[0_8px_20px_-10px_rgba(159,55,22,0.65)]",
  ink: "border-ink bg-ink text-cream hover:-translate-y-0.5 hover:border-ink-2 hover:bg-ink-2 hover:shadow-[0_8px_20px_-10px_rgba(23,24,19,0.55)]",
  outline:
    "border-ink/30 bg-transparent text-ink hover:-translate-y-0.5 hover:border-ink hover:bg-ink hover:text-cream",
  outlineLight:
    "border-cream/35 bg-transparent text-cream hover:-translate-y-0.5 hover:border-cream hover:bg-cream hover:text-ink",
  cream:
    "border-cream bg-cream text-ink hover:-translate-y-0.5 hover:border-white hover:bg-white hover:shadow-[0_10px_24px_-12px_rgba(0,0,0,0.6)]",
};

export function buttonClass(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  extra?: string,
): string {
  return cn(BASE, SIZES[size], VARIANTS[variant], extra);
}

export const ARROW_LINK =
  "group inline-flex items-center gap-1.5 text-sm font-bold text-ink no-underline transition-colors hover:text-oxide";

export const ARROW_ICON =
  "size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5";

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.15em]",
        className,
      )}
    >
      <span aria-hidden="true" className="h-[1.5px] w-4 bg-current opacity-70" />
      {children}
    </span>
  );
}

export function Logo({
  tone = "ink",
  onClick,
}: {
  tone?: "ink" | "light";
  onClick?: () => void;
}) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="Iroko Supply Co. — home"
      className="group inline-flex shrink-0 items-center gap-2.5 no-underline"
    >
      <svg
        viewBox="0 0 40 40"
        className="size-9 shrink-0 transition-transform duration-200 group-hover:-rotate-3 sm:size-10"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="7" fill="#C4481F" />
        <path d="M10 9.5h20v4.5h-7.5v12H30v4.5H10V26h7.5V14H10V9.5Z" fill="#FBF8F2" />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[22px] font-extrabold tracking-[-0.045em] sm:text-2xl",
            tone === "light" ? "text-cream" : "text-ink",
          )}
        >
          IROKO
        </span>
        <span
          className={cn(
            "mt-1 font-mono text-[8.5px] font-medium uppercase tracking-[0.28em]",
            tone === "light" ? "text-cream/65" : "text-muted",
          )}
        >
          Supply Co.
        </span>
      </span>
    </Link>
  );
}

export const inputClass =
  "block min-h-12 w-full rounded-[7px] border-[1.5px] border-line bg-[#fffdf9] px-3.5 py-2.5 font-sans text-base leading-snug text-ink transition-[border-color,box-shadow,background-color] duration-150 hover:border-[#bdb5a5] focus:border-oxide focus:bg-white focus:shadow-[0_0_0_3px_rgba(196,72,31,0.13)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:bg-[#fff9f7]";

export const selectClass = cn(
  inputClass,
  "appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23171813%22%20stroke-width%3D%222.2%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E')] bg-[length:16px_16px] bg-[position:right_13px_center] bg-no-repeat pr-10",
);

export const labelClass = "mb-1.5 block text-[13px] font-bold tracking-[0.01em] text-ink";
export const errorClass = "mt-1.5 text-[13px] font-semibold text-danger";
