"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { bizPath, BusinessGate } from "@/components/app/business";
import { useBusiness } from "@/components/app/BusinessProvider";
import { Avatar, Card, EmptyState, IconTile, SharePill } from "@/components/app/ui";
import { payouts, payoutTone, type Payout } from "@/lib/derive";
import { percent, type EngineState } from "@/lib/engine";
import { ckb, timeAgo, truncate, useNow } from "@/lib/format";

function OwnerLive({ state, ownerId }: { state: EngineState; ownerId: string }) {
  const { businessId } = useBusiness();
  const now = useNow();
  const owners = state.table?.owners ?? [];
  const index = owners.findIndex((o) => o.id === ownerId);
  const owner = owners[index];
  const totals = state.totals.find((t) => t.ownerId === ownerId);
  const items = payouts(state).filter((p) => p.share.ownerId === ownerId);

  // Payouts already settled when the page opened don't animate; ones that settle while watching do.
  const seen = useRef<Set<number> | null>(null);
  const [fresh, setFresh] = useState<Payout | null>(null);
  const paidKey = items.filter((i) => i.share.status === "success").map((i) => i.share.id).join(",");
  useEffect(() => {
    const paid = items.filter((i) => i.share.status === "success");
    if (seen.current === null) {
      seen.current = new Set(paid.map((i) => i.share.id));
      return;
    }
    const newcomer = paid.find((i) => !seen.current!.has(i.share.id));
    paid.forEach((i) => seen.current!.add(i.share.id));
    if (newcomer) queueMicrotask(() => setFresh(newcomer));
    // items is derived from paidKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paidKey]);
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(null), 4000);
    return () => clearTimeout(t);
  }, [fresh]);

  if (!owner && !totals) {
    return (
      <Card>
        <EmptyState title="This owner isn't in the current split.">
          <Link href={bizPath(businessId, "/owners")} className="text-xs font-medium text-accent hover:underline">
            All owners
          </Link>
        </EmptyState>
      </Card>
    );
  }
  const name = owner?.name ?? totals?.ownerName ?? ownerId;

  return (
    <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div className="flex flex-col gap-4">
        <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-black to-black/90 p-6 text-white md:rounded-[24px] md:p-7">
          <div className="flex items-center gap-3">
            <Avatar name={name} index={Math.max(index, 0)} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{name}</p>
              {owner && <p className="text-xs text-white/50">{percent(owner.bps)} of every payment</p>}
            </div>
          </div>
          <p className="mt-8 text-xs text-white/50">Paid so far</p>
          <p key={totals?.paid} className="clue-count mt-1 text-[44px] font-bold leading-none tracking-[-0.02em] tabular-nums">
            {ckb(totals?.paid ?? "0")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {totals && totals.onTheWay !== "0" && <span className="rounded-full bg-white/10 px-2.5 py-1 text-accent-soft">{ckb(totals.onTheWay)} on the way</span>}
            {totals && totals.needsAttention !== "0" && <span className="rounded-full bg-red-500/20 px-2.5 py-1 text-red-200">{ckb(totals.needsAttention)} needs a check</span>}
          </div>
          <div aria-live="polite" className="min-h-[60px]">
            {fresh && (
              <div className="clue-arrive mt-6 flex items-center justify-between gap-3 rounded-[14px] bg-accent px-4 py-3 text-white">
                <span className="truncate text-sm font-medium">From {fresh.sale.description}</span>
                <span className="text-xl font-bold tabular-nums">+{ckb(fresh.share.amount)}</span>
              </div>
            )}
          </div>
        </section>
        <Card title="Payout destination">
          <dl className="flex flex-col gap-3 text-xs">
            <div>
              <dt className="text-black/40">CKB address</dt>
              <dd className="mt-0.5 break-all font-mono text-black">{owner?.address ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-black/40">Fiber node</dt>
              <dd className="mt-0.5 break-all font-mono text-black">{owner?.pubkey ?? "Not added yet. Shares are held on the business node until it is."}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card title="Incoming" sub="Updates live as payments arrive">
        {items.length === 0 ? (
          <EmptyState title="No payouts yet. They land here the moment a payment arrives." />
        ) : (
          items.map((p) => (
            <div key={p.share.id} className={`flex items-center gap-3 border-b border-black/10 py-3 last:border-0 ${fresh?.share.id === p.share.id ? "clue-flash" : ""}`}>
              <IconTile tone={payoutTone(p.share)} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-black">{p.sale.description}</p>
                <p className="text-[11px] text-black/40">
                  {percent(p.share.bps)} of {ckb(p.sale.amount)}
                  {now ? ` · ${timeAgo(p.at, now)}` : ""}
                  {p.share.paymentHash && <span className="ml-2 hidden font-mono sm:inline">{truncate(p.share.paymentHash, 8, 4)}</span>}
                </p>
              </div>
              <p className="text-sm font-semibold text-black tabular-nums">+{ckb(p.share.amount)}</p>
              <SharePill status={p.share.status} />
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

export default function OwnerPage() {
  const params = useParams<{ ownerId: string }>();
  const ownerId = decodeURIComponent(params.ownerId);
  const { businessId } = useBusiness();
  return (
    <>
      <div className="mb-6 flex items-center gap-2 text-sm md:mb-8">
        <Link href={bizPath(businessId, "/owners")} className="text-black/40 hover:text-black">
          Owners
        </Link>
        <span className="text-black/20">/</span>
        <span className="font-medium text-black">Live view</span>
      </div>
      <BusinessGate>{(state) => <OwnerLive state={state} ownerId={ownerId} />}</BusinessGate>
    </>
  );
}
