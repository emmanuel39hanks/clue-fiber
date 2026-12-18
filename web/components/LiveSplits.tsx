"use client";

import { useEffect, useState } from "react";
import { DEMO_BUSINESS_ID, engine, type Sale } from "@/lib/engine";

type Row = { id: number; amount: string; shares: { name: string; amount: string }[]; seconds: number | null };

const EXAMPLE: Row[] = [
  { id: -1, amount: "4.5", shares: [{ name: "Ama", amount: "2.25" }, { name: "Tomas", amount: "1.35" }, { name: "Lin", amount: "0.9" }], seconds: 0.4 },
];

/** Paid sales whose every share has arrived, newest first, with how long the split took. */
function toRows(sales: Sale[]): Row[] {
  return sales
    .filter((s) => s.status === "paid" && s.shares.length > 0 && s.shares.every((sh) => sh.status === "success"))
    .slice(0, 4)
    .map((s) => {
      const last = Math.max(...s.shares.map((sh) => sh.settledAt ?? 0));
      const seconds = s.paidAt && last >= s.paidAt ? (last - s.paidAt) / 1000 : null;
      return { id: s.id, amount: s.amount, shares: s.shares.map((sh) => ({ name: sh.ownerName, amount: sh.amount })), seconds };
    });
}

function duration(seconds: number) {
  return seconds < 1 ? `${Math.max(1, Math.round(seconds * 1000))} ms` : `${seconds.toFixed(1)} s`;
}

/** The latest real splits on the testnet demo, refreshed every few seconds. */
export default function LiveSplits() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const state = await engine.state(DEMO_BUSINESS_ID);
        if (!alive) return;
        setRows(toRows(state.sales));
        setOffline(false);
      } catch {
        if (alive) setOffline(true);
      }
    };
    void load();
    const timer = setInterval(load, 8000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const showExample = offline || (rows !== null && rows.length === 0);
  const list = showExample ? EXAMPLE : (rows ?? []);

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span
          className={`h-2 w-2 rounded-full ${showExample ? "bg-black/25" : "bg-[#34c77b] shadow-[0_0_0_4px_rgba(52,199,123,0.18)]"}`}
          aria-hidden="true"
        />
        <span className="font-medium text-black">{showExample ? "Example split" : "Live on testnet"}</span>
        <span className="text-black/45">
          {showExample ? (offline ? "the demo is offline right now" : "no sales yet") : "real Fiber payments, refreshed every few seconds"}
        </span>
      </div>

      {!showExample && rows?.[0]?.seconds != null && (
        <div className="mb-6">
          <p className="font-display text-[72px] font-medium leading-none tracking-[-0.05em] md:text-[96px]">{duration(rows[0].seconds)}</p>
          <p className="mt-2 text-sm text-black/55">to pay every owner of the latest sale, measured on testnet</p>
        </div>
      )}

      <ol className="flex flex-col gap-2" aria-live="polite">
        {rows === null && !offline
          ? [0, 1, 2].map((i) => <li key={i} className="h-[72px] animate-pulse rounded-[18px] bg-black/[0.04]" />)
          : list.map((r) => (
              <li
                key={r.id}
                className="grid grid-cols-1 items-center gap-3 rounded-[18px] border border-black/[0.07] bg-white px-5 py-4 md:grid-cols-[140px_1fr_auto] md:gap-5"
              >
                <p className="font-display text-[26px] font-medium leading-none tracking-[-0.03em]">
                  {r.amount}
                  <span className="ml-1 text-sm font-normal tracking-normal text-black/45">CKB</span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true" className="mr-1 hidden text-accent md:block">
                    <path d="M0 5h16M12 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  {r.shares.map((s) => (
                    <span key={s.name} className="rounded-full bg-[#eef3ff] px-3 py-1 text-sm">
                      <span className="text-black/55">{s.name}</span> <span className="font-medium">{s.amount}</span>
                    </span>
                  ))}
                </div>
                <p className="text-sm text-black/50 md:text-right">
                  {r.seconds !== null ? (
                    <>
                      split in <span className="font-medium text-black">{duration(r.seconds)}</span>
                    </>
                  ) : (
                    "split"
                  )}
                </p>
              </li>
            ))}
      </ol>
    </div>
  );
}
