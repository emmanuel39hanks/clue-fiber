"use client";

import { useState } from "react";
import { BusinessGate } from "@/components/app/business";
import { Card, EmptyState, IconTile, PageHeader, SharePill, Tabs } from "@/components/app/ui";
import { payouts, payoutTone, type Payout } from "@/lib/derive";
import { ckb, timeAgo, truncate, useNow } from "@/lib/format";

type Tab = "all" | "paid" | "moving" | "attention";

const describe = (p: Payout) => {
  const amount = ckb(p.share.amount);
  switch (p.share.status) {
    case "success":
      return `${p.share.ownerName} received ${amount} from ${p.sale.description}`;
    case "held":
      return `${amount} held for ${p.share.ownerName} from ${p.sale.description}`;
    case "failed":
    case "unknown":
      return `${amount} to ${p.share.ownerName} needs attention (${p.sale.description})`;
    default:
      return `Sending ${amount} to ${p.share.ownerName} from ${p.sale.description}`;
  }
};

export default function ActivityPage() {
  const [tab, setTab] = useState<Tab>("all");
  const now = useNow();
  return (
    <BusinessGate>
      {(state) => {
        const all = payouts(state);
        const of = (t: Exclude<Tab, "all">) => all.filter((p) => (t === "moving" ? ["moving", "held"].includes(payoutTone(p.share)) : payoutTone(p.share) === t));
        const shown = tab === "all" ? all : of(tab);
        return (
          <>
            <PageHeader title="Activity" sub="Every payout to every owner, newest first." />
            <Tabs
              label="Filter activity"
              active={tab}
              onChange={setTab}
              tabs={[
                { key: "all", label: "All", count: all.length },
                { key: "paid", label: "Paid", count: of("paid").length },
                { key: "moving", label: "On the way", count: of("moving").length },
                { key: "attention", label: "Needs attention", count: of("attention").length },
              ]}
            />
            <Card>
              {shown.length === 0 ? (
                <EmptyState title={tab === "all" ? "No payouts yet. They appear the moment a payment arrives." : "Nothing here."} />
              ) : (
                shown.map((p) => (
                  <div key={p.share.id} className="flex items-center gap-3 border-b border-black/10 py-3.5 last:border-0 md:gap-4">
                    <IconTile tone={payoutTone(p.share)} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-black">{describe(p)}</p>
                      <p className="mt-0.5 text-xs text-black/40">
                        {now ? timeAgo(p.at, now) : ""}
                        {p.share.paymentHash && (
                          <span className="ml-2 font-mono" title={p.share.paymentHash}>
                            {truncate(p.share.paymentHash, 8, 6)}
                          </span>
                        )}
                      </p>
                    </div>
                    <SharePill status={p.share.status} />
                  </div>
                ))
              )}
            </Card>
          </>
        );
      }}
    </BusinessGate>
  );
}
