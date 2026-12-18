import Link from "next/link";
import { ckb, percent, type EngineState } from "@/lib/engine";

/** One card per owner in the current split, with what they've been paid so far. */
export function OwnerTotalsGrid({ state }: { state: EngineState }) {
  const owners = state.table?.owners ?? [];
  if (owners.length === 0) return <p className="text-sm text-black/50">No ownership table is loaded yet.</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {owners.map((o) => {
        const t = state.totals.find((x) => x.ownerId === o.id);
        const attention = t && t.needsAttention !== "0";
        return (
          <li key={o.id}>
            <Link
              href={`/app/owner/${o.id}`}
              className="flex h-full flex-col gap-3 rounded-[16px] bg-card p-5 transition-colors hover:bg-black/[0.04]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{o.name}</span>
                <span className="text-sm text-accent">{percent(o.bps)}</span>
              </div>
              <p className="font-display text-2xl font-medium tabular-nums tracking-[-0.02em]">{ckb(t?.paid ?? "0")}</p>
              <p className="text-xs text-black/50">
                paid out{t?.onTheWay && t.onTheWay !== "0" ? ` · ${ckb(t.onTheWay)} on the way` : ""}
                {attention ? ` · ${ckb(t.needsAttention)} needs attention` : ""}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
