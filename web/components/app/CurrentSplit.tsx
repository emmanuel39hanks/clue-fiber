"use client";

import { useEffect, useState } from "react";
import { engine, EngineError, explorerTx, percent, type EngineState, type OnchainTable, type Owner } from "@/lib/engine";

export function SplitBar({ owners }: { owners: Owner[] }) {
  const shades = ["bg-black", "bg-accent", "bg-accent-soft", "bg-navy", "bg-black/40"];
  return (
    <div className="flex h-3 w-full overflow-hidden rounded-full bg-black/[0.05]" aria-hidden="true">
      {owners.map((o, i) => (
        <span key={o.id} className={shades[i % shades.length]} style={{ width: `${o.bps / 100}%` }} />
      ))}
    </div>
  );
}

const short = (s: string) => `${s.slice(0, 10)}…${s.slice(-6)}`;

/** The split in force, and where it is recorded: the CKB registry cell when the engine reads from chain. */
export function CurrentSplit({ state }: { state: EngineState }) {
  const [onchain, setOnchain] = useState<OnchainTable | undefined>(undefined);
  const [chainNote, setChainNote] = useState<string | null>(null);
  const tableVersion = state.table?.version;

  useEffect(() => {
    let cancelled = false;
    engine
      .onchainTable()
      .then((r) => !cancelled && (setOnchain(r), setChainNote(null)))
      .catch((e) => {
        if (cancelled) return;
        setOnchain(null);
        setChainNote(e instanceof EngineError && e.status === 404 ? "This engine reads the split from a local file, not from CKB." : "Couldn't read the registry cell from CKB just now.");
      });
    return () => {
      cancelled = true;
    };
  }, [tableVersion]);

  const table = state.table;
  if (!table) return <p className="text-sm text-black/50">No split loaded yet.</p>;

  return (
    <div className="flex flex-col gap-5">
      <SplitBar owners={table.owners} />
      <ul className="flex flex-col divide-y divide-black/[0.06]">
        {table.owners.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium">{o.name}</p>
              <p className="truncate font-mono text-xs text-black/45" title={o.pubkey}>
                Fiber node {short(o.pubkey)}
              </p>
            </div>
            <span className="font-display text-xl font-medium tabular-nums">{percent(o.bps)}</span>
          </li>
        ))}
      </ul>
      <div className="rounded-[14px] bg-mist p-4 text-sm">
        <p className="font-medium">Version {table.version}</p>
        {onchain ? (
          <p className="mt-1 text-black/60">
            Recorded on CKB testnet in cell{" "}
            <a href={explorerTx(onchain.txHash)} target="_blank" rel="noreferrer" className="font-mono text-navy underline underline-offset-2">
              {short(onchain.outPoint)}
            </a>
            . Any owner can look it up.
            {onchain.version !== table.version && ` The chain already holds version ${onchain.version}; the engine picks it up within seconds.`}
          </p>
        ) : onchain === undefined ? (
          <p className="mt-1 text-black/50">Checking CKB…</p>
        ) : (
          <p className="mt-1 text-black/60">{chainNote ?? "No split has been published on CKB for this business yet."}</p>
        )}
      </div>
    </div>
  );
}
