// Console building blocks: cards, stat cards, pills, tabs, avatars, skeletons, empty states.
import Link from "next/link";
import type { ReactNode } from "react";
import type { SaleStatus, ShareStatus } from "@/lib/engine";
import { initials } from "@/lib/format";

export function PageHeader({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-black">{title}</h1>
        <p className="mt-1 text-sm text-black/50">{sub}</p>
      </div>
      {action}
    </div>
  );
}

export function Card({ title, sub, action, children, className = "" }: { title?: string; sub?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] border border-black/10 bg-white p-5 md:rounded-[24px] md:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3 md:mb-5">
          <div>
            {title && <h2 className="text-sm font-semibold text-black md:text-base">{title}</h2>}
            {sub && <p className="mt-0.5 text-xs text-black/50">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="rounded text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
      {children}
    </Link>
  );
}

export function StatCard({ label, value, note, tone = "neutral" }: { label: string; value: string; note?: string; tone?: "up" | "neutral" | "warn" }) {
  const noteColor = tone === "up" ? "text-emerald-600" : tone === "warn" ? "text-amber-600" : "text-black/40";
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border border-black/10 bg-white p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-black/40">{label}</p>
      <p className="text-2xl font-bold leading-tight text-black tabular-nums">{value}</p>
      {note && <p className={`text-xs font-medium ${noteColor}`}>{note}</p>}
    </div>
  );
}

type PillTone = "emerald" | "amber" | "red" | "blue" | "gray";
const pillTone: Record<PillTone, string> = {
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  red: "bg-red-50 text-red-500",
  blue: "bg-blue-50 text-blue-600",
  gray: "bg-black/5 text-black/50",
};

export function Pill({ tone, children, pulse = false }: { tone: PillTone; children: ReactNode; pulse?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${pillTone[tone]}`}>
      {pulse && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

const shareLabel: Record<ShareStatus, [string, PillTone, boolean]> = {
  pending: ["Queued", "amber", false],
  sending: ["Sending", "blue", true],
  inflight: ["On the way", "blue", true],
  success: ["Paid", "emerald", false],
  failed: ["Failed", "red", false],
  unknown: ["Needs a check", "red", false],
  held: ["Held for owner", "amber", false],
};
const saleLabel: Record<SaleStatus, [string, PillTone]> = {
  open: ["Waiting", "amber"],
  paid: ["Paid", "emerald"],
  expired: ["Expired", "gray"],
  cancelled: ["Cancelled", "gray"],
};

export function SharePill({ status }: { status: ShareStatus }) {
  const [label, tone, pulse] = shareLabel[status];
  return (
    <Pill tone={tone} pulse={pulse}>
      {label}
    </Pill>
  );
}

export function SalePill({ status }: { status: SaleStatus }) {
  const [label, tone] = saleLabel[status];
  return <Pill tone={tone}>{label}</Pill>;
}

export function Tabs<K extends string>({ tabs, active, onChange, label }: { tabs: { key: K; label: string; count?: number }[]; active: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            active === t.key ? "bg-black text-white" : "border border-black/10 bg-white text-black/60 hover:text-black"
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className={`ml-1.5 tabular-nums ${active === t.key ? "text-white/60" : "text-black/35"}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

const avatarColors = ["bg-accent text-white", "bg-black text-white", "bg-emerald-500 text-white", "bg-amber-500 text-white", "bg-violet-500 text-white"];
export function Avatar({ name, index = 0, size = "md" }: { name: string; index?: number; size?: "sm" | "md" | "lg" }) {
  const dims = size === "sm" ? "h-8 w-8 text-[11px]" : size === "lg" ? "h-12 w-12 text-sm" : "h-9 w-9 text-xs";
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl font-semibold ${dims} ${avatarColors[index % avatarColors.length]}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** Small tile with a sign, like a transaction icon: + paid, … moving, ! attention. */
export function IconTile({ tone }: { tone: "paid" | "moving" | "held" | "attention" | "sale" }) {
  const cfg = {
    paid: ["bg-emerald-100 text-emerald-600", "+"],
    moving: ["bg-blue-100 text-blue-600", "→"],
    held: ["bg-amber-100 text-amber-600", "‖"],
    attention: ["bg-red-100 text-red-500", "!"],
    sale: ["bg-black/5 text-black", "◎"],
  }[tone];
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${cfg[0]}`} aria-hidden="true">
      {cfg[1]}
    </span>
  );
}

export function MiniSparkline({ data, color = "#6E98FB", width = 80, height = 24 }: { data: number[]; color?: string; width?: number; height?: number }) {
  if (data.length < 2) return <span className="inline-block text-[10px] text-black/25" style={{ width }} aria-hidden="true" />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const spread = max - min || 1;
  const pad = 2;
  const points = data.map((v, i) => `${pad + (i / (data.length - 1)) * (width - pad * 2)},${pad + (height - pad * 2) - ((v - min) / spread) * (height - pad * 2)}`).join(" ");
  return (
    <svg width={width} height={height} className="inline-block align-middle" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/5 text-black/30" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M4 7h16M4 12h10M4 17h6" />
        </svg>
      </span>
      <p className="text-sm text-black/40">{title}</p>
      {children}
    </div>
  );
}

export function SkeletonStatCard() {
  return (
    <div className="flex animate-pulse flex-col gap-2 rounded-[14px] border border-black/10 bg-white p-5">
      <div className="h-2.5 w-20 rounded bg-black/10" />
      <div className="h-6 w-28 rounded bg-black/10" />
      <div className="h-2 w-16 rounded bg-black/5" />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="flex animate-pulse items-center gap-3 border-b border-black/10 px-3 py-3.5">
      <div className="h-9 w-9 shrink-0 rounded-xl bg-black/10" />
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="h-3 w-32 rounded bg-black/10" />
        <div className="h-2 w-20 rounded bg-black/5" />
      </div>
      <div className="h-3 w-16 rounded bg-black/10" />
    </div>
  );
}

export function SkeletonCard({ rows = 3, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`rounded-[20px] border border-black/10 bg-white p-5 md:rounded-[24px] md:p-6 ${className}`}>
      <div className="mb-5 h-3.5 w-32 animate-pulse rounded bg-black/10" />
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonRow key={i} />
      ))}
    </div>
  );
}

const btnBase = "inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 md:px-5 md:py-3";
export const buttonClass = {
  primary: `${btnBase} bg-black text-white hover:bg-black/90`,
  accent: `${btnBase} bg-accent text-white hover:bg-[#5a87e8]`,
  secondary: `${btnBase} border border-black/10 bg-white text-black hover:bg-black/[0.03]`,
};

export const inputClass =
  "w-full rounded-[10px] border border-black/10 bg-white px-3 py-2.5 text-sm text-black outline-none transition-colors placeholder:text-black/30 focus:border-accent focus:ring-2 focus:ring-accent/20";
