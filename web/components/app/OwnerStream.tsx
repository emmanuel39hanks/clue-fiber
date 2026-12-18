"use client";

import { useEffect, useRef, useState } from "react";
import { ckb, percent, type EngineState, type Share } from "@/lib/engine";
import { ShareChip } from "./StatusChip";

type Item = { share: Share; saleId: number; description: string; saleAmount: string; at: number };

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function itemsFor(state: EngineState, ownerId: string): Item[] {
  return state.sales.flatMap((sale) =>
    sale.shares
      .filter((s) => s.ownerId === ownerId)
      .map((s) => ({ share: s, saleId: sale.id, description: sale.description, saleAmount: sale.amount, at: s.settledAt ?? sale.paidAt ?? sale.createdAt })),
  );
}

/** An owner's live view: totals, and each share landing as it's paid. */
export function OwnerStream({ state, ownerId }: { state: EngineState; ownerId: string }) {
  const owner = state.table?.owners.find((o) => o.id === ownerId);
  const totals = state.totals.find((t) => t.ownerId === ownerId);
  const items = itemsFor(state, ownerId);

  // Shares already paid when the page opened don't animate; ones that settle while watching do.
  const seen = useRef<Set<number> | null>(null);
  const [fresh, setFresh] = useState<Item | null>(null);
  const paidIds = items.filter((i) => i.share.status === "success").map((i) => i.share.id).join(",");

  useEffect(() => {
    const paid = items.filter((i) => i.share.status === "success");
    if (seen.current === null) {
      seen.current = new Set(paid.map((i) => i.share.id));
      return;
    }
    const newcomer = paid.find((i) => !seen.current!.has(i.share.id));
    paid.forEach((i) => seen.current!.add(i.share.id));
    if (newcomer) setFresh(newcomer);
    // items is derived from paidIds; listing it would re-run on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paidIds]);

  // The arrival banner clears itself; its timer depends only on which share is showing.
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(null), 4000);
    return () => clearTimeout(t);
  }, [fresh]);

  if (!owner && !totals) {
    return <p className="py-10 text-center text-sm text-black/50">There is no owner called &ldquo;{ownerId}&rdquo; in this business.</p>;
  }

  const name = owner?.name ?? totals?.ownerName ?? ownerId;

  return (
    <div className="mx-auto flex max-w-[520px] flex-col gap-5">
      <section className="relative overflow-hidden rounded-[24px] bg-black p-6 text-white md:p-8">
        <div className="flex items-center justify-between">
          <p className="text-sm text-white/60">{name}&apos;s share</p>
          {owner && <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-accent-soft">{percent(owner.bps)} of every sale</span>}
        </div>
        <p className="mt-6 text-sm text-white/55">Paid to you so far</p>
        <p key={totals?.paid} className="clue-count mt-1 font-display text-[44px] font-medium leading-none tracking-[-0.03em] tabular-nums md:text-[56px]">
          {ckb(totals?.paid ?? "0")}
        </p>
        {totals && totals.onTheWay !== "0" && <p className="mt-3 text-sm text-accent-soft">{ckb(totals.onTheWay)} on the way</p>}
        {totals && totals.needsAttention !== "0" && <p className="mt-1 text-sm text-[#f6aea9]">{ckb(totals.needsAttention)} waiting on a manual check</p>}

        <div aria-live="polite" className="min-h-[56px]">
          {fresh && (
            <div className="clue-arrive mt-6 flex items-center justify-between rounded-[14px] bg-accent px-4 py-3 text-black">
              <span className="text-sm font-medium">New share from {fresh.description}</span>
              <span className="font-display text-xl font-medium tabular-nums">+{ckb(fresh.share.amount)}</span>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-[20px] border border-black/10 bg-white p-5">
        <h2 className="mb-3 font-display text-xl font-medium tracking-[-0.02em]">Incoming</h2>
        {items.length === 0 ? (
          <p className="py-4 text-sm text-black/50">No shares yet. They appear here the moment a sale is paid.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-black/[0.06]">
            {items.map((i) => (
              <li key={i.share.id} className={`flex items-center justify-between gap-3 py-3 ${fresh?.share.id === i.share.id ? "clue-flash" : ""}`}>
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.description}</p>
                  <p className="text-xs text-black/45">
                    {time(i.at)} · {percent(i.share.bps)} of {ckb(i.saleAmount)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums">{ckb(i.share.amount)}</span>
                  <ShareChip status={i.share.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-center text-xs text-black/45">
        In this demo each owner&apos;s wallet is a Fiber testnet node we run. Shares are real testnet payments to that node.
      </p>
    </div>
  );
}
