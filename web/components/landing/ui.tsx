// Small shared pieces for the landing page sections.
import type { ReactNode } from "react";

export const OWNER_COLORS = ["#6E98FB", "#0a0a0a", "#34c77b", "#9B8CFF", "#F59E6C"] as const;

export const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-black px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-black/80";
export const buttonSecondary =
  "inline-flex items-center justify-center gap-2 rounded-full border border-black/10 bg-white/80 px-6 py-3.5 text-sm font-medium text-black backdrop-blur transition-colors hover:bg-white";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1200px] px-5 md:px-8 ${className}`}>{children}</div>;
}

export function Heading({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`font-display text-[36px] font-medium leading-[1.02] tracking-[-0.04em] text-black md:text-[52px] ${className}`}>{children}</h2>
  );
}

export function Lead({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-base leading-7 text-black/60 md:text-lg ${className}`}>{children}</p>;
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-white"
      style={{ width: size, height: size, backgroundColor: color }}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Check({ className = "" }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" className={className}>
      <path d="m3 7.4 2.6 2.6L11 4.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PaidChip({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-[#e6f7ee] px-2.5 py-1 text-xs font-medium text-[#0b7a43] ${className}`}>
      <Check />
      Paid
    </span>
  );
}
