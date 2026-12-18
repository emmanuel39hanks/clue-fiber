import { ckb, percent, type Share } from "@/lib/engine";
import { ShareChip } from "./StatusChip";

/** The owners' shares of one sale, with their payout status. */
export function ShareList({ shares, compact = false }: { shares: Share[]; compact?: boolean }) {
  if (shares.length === 0) return null;
  return (
    <ul className={compact ? "flex flex-wrap gap-x-4 gap-y-1.5" : "flex flex-col divide-y divide-black/[0.06]"}>
      {shares.map((s) =>
        compact ? (
          <li key={s.id} className="flex items-center gap-2 text-sm">
            <span className="text-black/70">{s.ownerName}</span>
            <span className="tabular-nums">{ckb(s.amount)}</span>
            <ShareChip status={s.status} />
          </li>
        ) : (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-medium">{s.ownerName}</p>
              <p className="text-xs text-black/50">{percent(s.bps)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="tabular-nums">{ckb(s.amount)}</span>
              <ShareChip status={s.status} />
            </div>
          </li>
        ),
      )}
    </ul>
  );
}
