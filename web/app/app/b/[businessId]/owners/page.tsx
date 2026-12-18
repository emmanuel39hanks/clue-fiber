"use client";

import Link from "next/link";
import { bizPath, BusinessGate } from "@/components/app/business";
import { useBusiness } from "@/components/app/BusinessProvider";
import { Avatar, Card, EmptyState, MiniSparkline, PageHeader } from "@/components/app/ui";
import { ownerAmounts } from "@/lib/derive";
import { percent } from "@/lib/engine";
import { ckb, truncate } from "@/lib/format";

export default function OwnersPage() {
  const { businessId } = useBusiness();
  return (
    <BusinessGate>
      {(state) => {
        const owners = state.table?.owners ?? [];
        return (
          <>
            <PageHeader title="Owners" sub="Who gets a share of every payment, and what each has been paid." />
            {owners.length === 0 ? (
              <Card>
                <EmptyState title="No split published yet" />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {owners.map((o, i) => {
                  const t = state.totals.find((x) => x.ownerId === o.id);
                  return (
                    <Link
                      key={o.id}
                      href={bizPath(businessId, `/owners/${encodeURIComponent(o.id)}`)}
                      className="group flex flex-col gap-5 rounded-[20px] border border-black/10 bg-white p-5 transition-colors hover:border-black/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:rounded-[24px] md:p-6"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={o.name} index={i} size="lg" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-base font-semibold text-black">{o.name}</p>
                          <p className="truncate font-mono text-[11px] text-black/40" title={o.address ?? o.pubkey ?? undefined}>
                            {o.address ? truncate(o.address, 10, 6) : o.pubkey ? truncate(o.pubkey, 8, 6) : "—"}
                          </p>
                        </div>
                        <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">{percent(o.bps)}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-black/40">Paid</p>
                          <p className="text-lg font-bold text-black tabular-nums">{ckb(t?.paid ?? "0")}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-black/40">On the way</p>
                          <p className="text-lg font-bold text-black/60 tabular-nums">{ckb(t?.onTheWay ?? "0")}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-t border-black/10 pt-4">
                        <span className={`text-xs ${o.pubkey ? "text-emerald-600" : "text-amber-600"}`}>{o.pubkey ? "Fiber node connected" : "No Fiber node yet: shares are held"}</span>
                        <MiniSparkline data={ownerAmounts(state, o.id)} width={64} height={20} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        );
      }}
    </BusinessGate>
  );
}
