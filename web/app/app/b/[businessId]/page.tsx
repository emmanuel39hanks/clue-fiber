"use client";

import Link from "next/link";
import { bizPath, BusinessGate, NeedsAttention, OwnersCard, SalesTable } from "@/components/app/business";
import { useBusiness } from "@/components/app/BusinessProvider";
import { PaidChart } from "@/components/app/PaidChart";
import { Card, EmptyState, StatCard, buttonClass } from "@/components/app/ui";
import { medianSplitTime, paidSeries, totals } from "@/lib/derive";
import { formatCkb, seconds, useNow } from "@/lib/format";

export default function DashboardPage() {
  const { businessId, business, isDemo, isAdmin } = useBusiness();
  const now = useNow();
  const today = now ? new Date(now).toLocaleDateString("en", { weekday: "long", year: "numeric", month: "long", day: "numeric" }) : "";

  return (
    <BusinessGate>
      {(state) => {
        const t = totals(state);
        const median = medianSplitTime(state);
        const series = paidSeries(state);
        return (
          <>
            <div className="flex flex-col gap-3 rounded-[20px] bg-gradient-to-r from-black to-black/90 p-5 sm:flex-row sm:items-center sm:justify-between md:rounded-[24px] md:p-6">
              <div>
                <p className="text-xs text-white/60 md:text-sm">{isDemo ? "Public demo business" : isAdmin ? "Welcome back" : "Viewing"}</p>
                <p className="mt-0.5 text-lg font-semibold text-white md:text-xl">{business?.name ?? (isDemo ? "Maple Court" : "Your business")}</p>
                <p className="mt-1 text-xs text-white/50">
                  {state.table ? `${state.table.owners.length} owners · split v${state.table.version} on CKB testnet` : "Split not confirmed yet"}
                </p>
              </div>
              <p className="text-xs text-white/50 md:text-sm">{today}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link href={bizPath(businessId, "/sales")} className={buttonClass.primary}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M8 3v10M3 8h10" />
                </svg>
                New payment
              </Link>
              <Link href={bizPath(businessId, "/split")} className={buttonClass.accent}>
                Edit split
              </Link>
              <Link href={bizPath(businessId, "/owners")} className={buttonClass.secondary}>
                View owners
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              <StatCard label="Money received" value={formatCkb(t.volume)} note={t.volume > 0 ? "Paid in, testnet CKB" : "Nothing received yet"} />
              <StatCard label="Paid to owners" value={formatCkb(t.paidOut)} note={t.paidOut > 0 ? "Settled over Fiber" : "Nothing paid out yet"} tone={t.paidOut > 0 ? "up" : "neutral"} />
              <StatCard label="Median split time" value={median !== null ? seconds(median) : "—"} note="Payment received → last owner paid" tone={median !== null ? "up" : "neutral"} />
              <StatCard label="Payments" value={String(t.count)} note={t.waiting ? `${t.waiting} waiting for payment` : "None waiting"} tone={t.waiting ? "warn" : "neutral"} />
            </div>

            <Card
              title="Paid to owners"
              sub="Every payout, as it settled"
              action={
                <div className="text-right">
                  <p className="text-lg font-semibold text-black md:text-xl">{formatCkb(t.paidOut)}</p>
                  <p className="text-xs font-medium text-black/40">{series.length} payouts</p>
                </div>
              }
            >
              {series.length < 2 ? (
                <EmptyState title="The chart fills in as payments are paid out.">
                  <Link href={bizPath(businessId, "/sales")} className="text-xs font-medium text-accent hover:underline">
                    Create your first payment request
                  </Link>
                </EmptyState>
              ) : (
                <div className="w-full overflow-x-auto">
                  <div className="min-w-[560px]">
                    <PaidChart data={series} />
                  </div>
                </div>
              )}
            </Card>

            <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-3 lg:items-start">
              <Card
                title="Recent payments"
                className="lg:col-span-2"
                action={
                  <Link href={bizPath(businessId, "/sales")} className="text-xs font-medium text-accent hover:underline">
                    View all
                  </Link>
                }
              >
                {state.sales.length === 0 ? (
                  <EmptyState title="No payments yet">
                    <Link href={bizPath(businessId, "/sales")} className="text-xs font-medium text-accent hover:underline">
                      Create your first payment request
                    </Link>
                  </EmptyState>
                ) : (
                  <SalesTable sales={state.sales} limit={6} />
                )}
              </Card>
              <div className="flex flex-col gap-4 md:gap-6">
                <OwnersCard state={state} businessId={businessId} />
                <NeedsAttention state={state} />
              </div>
            </div>
          </>
        );
      }}
    </BusinessGate>
  );
}
