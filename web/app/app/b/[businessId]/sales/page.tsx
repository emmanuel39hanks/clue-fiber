"use client";

import { useState } from "react";
import { BusinessGate, SalesTable } from "@/components/app/business";
import { NewSale } from "@/components/app/NewSale";
import { Card, EmptyState, PageHeader, Tabs } from "@/components/app/ui";
import type { SaleStatus } from "@/lib/engine";

type Tab = "all" | "open" | "paid" | "expired";

export default function SalesPage() {
  const [tab, setTab] = useState<Tab>("all");
  return (
    <BusinessGate>
      {(state) => {
        const count = (s: SaleStatus[]) => state.sales.filter((x) => s.includes(x.status)).length;
        const filtered =
          tab === "all" ? state.sales : state.sales.filter((s) => (tab === "expired" ? s.status === "expired" || s.status === "cancelled" : s.status === tab));
        return (
          <>
            <PageHeader title="Sales" sub="Take a payment over Fiber and watch it split to every owner." />
            <NewSale />
            <Tabs
              label="Filter sales"
              active={tab}
              onChange={setTab}
              tabs={[
                { key: "all", label: "All", count: state.sales.length },
                { key: "open", label: "Waiting", count: count(["open"]) },
                { key: "paid", label: "Paid", count: count(["paid"]) },
                { key: "expired", label: "Expired", count: count(["expired", "cancelled"]) },
              ]}
            />
            <Card>{filtered.length === 0 ? <EmptyState title={tab === "all" ? "No sales yet. Create your first one above." : "No sales here."} /> : <SalesTable sales={filtered} />}</Card>
          </>
        );
      }}
    </BusinessGate>
  );
}
