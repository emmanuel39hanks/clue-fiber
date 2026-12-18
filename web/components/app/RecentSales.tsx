import { ckb, type Sale } from "@/lib/engine";
import { ShareList } from "./ShareList";
import { SaleChip } from "./StatusChip";

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function RecentSales({ sales }: { sales: Sale[] }) {
  if (sales.length === 0) {
    return <p className="py-6 text-sm text-black/50">No sales yet. Create an invoice above to take the first one.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-black/[0.06]">
      {sales.map((s) => (
        <li key={s.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="font-medium tabular-nums">{ckb(s.amount)}</span>
              <span className="text-sm text-black/55">{s.description}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-black/45">
                {time(s.paidAt ?? s.createdAt)}
                {s.tableVersion ? ` · split v${s.tableVersion}` : ""}
              </span>
              <SaleChip status={s.status} />
            </div>
          </div>
          <ShareList shares={s.shares} compact />
        </li>
      ))}
    </ul>
  );
}
