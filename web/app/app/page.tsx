"use client";

import { Loading, PageTitle, Panel } from "@/components/app/AppShell";
import { useEngine } from "@/components/app/EngineProvider";
import { EngineNotices } from "@/components/app/EngineNotices";
import { NeedsAttention } from "@/components/app/NeedsAttention";
import { NewSale } from "@/components/app/NewSale";
import { OwnerTotalsGrid } from "@/components/app/OwnerTotalsGrid";
import { RecentSales } from "@/components/app/RecentSales";

export default function SalesPage() {
  const { state, loading } = useEngine();

  return (
    <>
      <PageTitle
        title="Sales"
        sub="Take a payment and watch it split. Each owner's share leaves the business's Fiber node as soon as the customer pays."
      />
      {loading && !state ? (
        <Loading label="Connecting to the engine" />
      ) : state ? (
        <div className="flex flex-col gap-5">
          <EngineNotices state={state} />
          <NewSale />
          <Panel title="Owners">
            <OwnerTotalsGrid state={state} />
          </Panel>
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <Panel title="Recent sales">
              <RecentSales sales={state.sales} />
            </Panel>
            <Panel title="Needs attention">
              <NeedsAttention sales={state.sales} />
            </Panel>
          </div>
        </div>
      ) : null}
    </>
  );
}
