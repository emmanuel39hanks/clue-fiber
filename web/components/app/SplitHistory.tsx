import { percent, type TableVersion } from "@/lib/engine";

const when = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export function SplitHistory({ history }: { history: TableVersion[] }) {
  if (history.length === 0) return <p className="text-sm text-black/50">No versions yet.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {history.map((v) => (
        <li key={v.version} className="rounded-[12px] border border-black/10 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium">Version {v.version}</span>
            <span className="text-xs text-black/45">{when(v.created_at)}</span>
          </div>
          <p className="mt-1 text-sm text-black/65">{v.owners.map((o) => `${o.name} ${percent(o.bps)}`).join(" · ")}</p>
          <p className="mt-1 truncate font-mono text-[11px] text-black/40" title={v.source}>
            {v.source}
          </p>
        </li>
      ))}
    </ol>
  );
}
