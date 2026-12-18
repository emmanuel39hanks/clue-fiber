"use client";

import { useEffect, useState } from "react";
import { EXAMPLE_SPLIT, duration, fixed2, splitsFrom, type Split } from "@/lib/landing";
import { useDemoState } from "@/lib/useDemo";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { Avatar, OWNER_COLORS, PaidChip } from "./ui";

const ease = (p: number) => 1 - Math.pow(1 - p, 3);

/** Counts from 0 to `to` after `delay` ms. Shows the final value straight away for visitors who prefer less motion. */
function CountUp({ to, delay, duration: ms = 700 }: { to: number; delay: number; duration?: number }) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      setValue(to * ease(p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, ms, reduced]);

  return <>{fixed2(reduced ? to : value)}</>;
}

const STEP = 550; // ms between owner rows

function Card({ split, example }: { split: Split; example: boolean }) {
  const doneAt = 900 + split.owners.length * STEP;
  return (
    <div className="w-full max-w-[460px] rounded-[28px] border border-black/[0.06] bg-white p-5 shadow-[0_40px_90px_-40px_rgba(50,50,140,0.45)] md:p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[15px] font-semibold">Maple Court</p>
          <p className="text-xs text-black/45">This month</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f6f8] px-2.5 py-1 text-xs text-black/60">
          <span className={`h-1.5 w-1.5 rounded-full ${example ? "bg-black/25" : "bg-[#34c77b]"}`} aria-hidden="true" />
          {example ? "Example" : "Live"}
        </span>
      </div>

      <div className="clue-in mt-5 flex items-center justify-between rounded-2xl bg-[#f5f6f8] px-4 py-3.5" style={{ ["--d" as string]: "0.1s" }}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e6f7ee] text-[#0b7a43]" aria-hidden="true">
            +
          </span>
          <div>
            <p className="text-sm font-medium">{split.description}</p>
            <p className="text-xs text-black/45">Rent received</p>
          </div>
        </div>
        <p className="shrink-0 whitespace-nowrap pl-3 text-[15px] font-semibold tabular-nums">{fixed2(split.amount)} CKB</p>
      </div>

      <p className="mb-1 mt-5 px-1 text-xs font-medium text-black/45">Split between {split.owners.length} owners</p>
      <ul>
        {split.owners.map((o, i) => {
          const delay = 700 + i * STEP;
          return (
            <li
              key={o.name}
              className="clue-in flex items-center gap-3 border-b border-black/[0.06] px-1 py-3.5 last:border-b-0"
              style={{ ["--d" as string]: `${delay / 1000}s` }}
            >
              <Avatar name={o.name} color={OWNER_COLORS[i % OWNER_COLORS.length]} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{o.name}</p>
                <p className="text-xs text-black/45">
                  {o.bps / 100}%<span className="hidden sm:inline"> of every payment</span>
                </p>
              </div>
              <p className="w-[56px] text-right text-[15px] font-semibold tabular-nums sm:w-[84px]">
                <CountUp to={Number(o.amount)} delay={delay} />
              </p>
              <span className="clue-in" style={{ ["--d" as string]: `${(delay + 700) / 1000}s` }}>
                <PaidChip />
              </span>
            </li>
          );
        })}
      </ul>

      <div className="clue-in mt-3 flex items-center gap-2 rounded-2xl bg-[#f5f6f8] px-4 py-3 text-sm" style={{ ["--d" as string]: `${doneAt / 1000}s` }}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" className="text-accent">
          <path d="M8 1 2.5 8H7l-1 5 5.5-7H7z" fill="currentColor" />
        </svg>
        {split.seconds !== null ? (
          <span>
            Everyone paid in <strong className="font-semibold">{duration(split.seconds)}</strong>
            {example && <span className="text-black/45"> (example)</span>}
          </span>
        ) : (
          <span>Everyone paid</span>
        )}
      </div>
    </div>
  );
}

/** The hero's product card: the latest real payment at the demo property, or a labelled example. */
export default function PaymentCard() {
  const { state, settled } = useDemoState();

  if (!settled) {
    return <div className="h-[470px] w-full max-w-[460px] animate-pulse rounded-[28px] bg-white/60 lg:justify-self-end" aria-hidden="true" />;
  }
  const real = state ? splitsFrom(state.sales, 1)[0] : undefined;
  return (
    <div className="flex lg:justify-end">
      <Card key={real?.id ?? "example"} split={real ?? EXAMPLE_SPLIT} example={!real} />
    </div>
  );
}
