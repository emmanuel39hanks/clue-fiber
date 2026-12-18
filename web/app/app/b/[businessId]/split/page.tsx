"use client";

import { useState } from "react";
import { AdminHint, BusinessGate } from "@/components/app/business";
import { useBusiness } from "@/components/app/BusinessProvider";
import { OwnersEditor, rowsFromOwners, toRegistryOwners, validateRows, type OwnerRow } from "@/components/app/OwnersEditor";
import { Avatar, Card, PageHeader, buttonClass } from "@/components/app/ui";
import { useSession } from "@/components/app/WalletProvider";
import { engine, explorerTx, FAUCET_URL, percent, type EngineState, type Owner } from "@/lib/engine";
import { truncate, useNow, timeAgo } from "@/lib/format";
import { isCapacityError, publishRegistry } from "@/lib/registry";

const PALETTE = ["#6E98FB", "#000000", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444"];

function SplitBar({ owners }: { owners: Owner[] }) {
  return (
    <div className="flex h-3 w-full overflow-hidden rounded-full bg-black/5" aria-hidden="true">
      {owners.map((o, i) => (
        <span key={o.id} style={{ width: `${o.bps / 100}%`, background: PALETTE[i % PALETTE.length] }} />
      ))}
    </div>
  );
}

function Editor({ state }: { state: EngineState }) {
  const { businessId, isAdmin, refreshBusiness } = useBusiness();
  const { signer } = useSession();
  const [rows, setRows] = useState<OwnerRow[]>(() => rowsFromOwners(state.table?.owners ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; faucet?: boolean } | null>(null);
  const [sent, setSent] = useState<{ txHash: string; version: number } | null>(null);
  const { errors } = validateRows(rows);

  const publish = async () => {
    if (!signer || errors.length) return;
    setBusy(true);
    setError(null);
    try {
      const current = await engine.registry(businessId);
      if (!current) throw new Error("The current split isn't on CKB yet. Wait for it to confirm, then try again.");
      const owners = toRegistryOwners(rows, state.tableHistory.flatMap((t) => t.owners.map((o) => o.id)));
      const txHash = await publishRegistry(signer, businessId, current, owners);
      await engine.registerRegistry(businessId, current.typeArgs, txHash);
      setSent({ txHash, version: current.version + 1 });
      void refreshBusiness();
    } catch (e) {
      setError(isCapacityError(e) ? { text: "Your wallet needs a little testnet CKB to pay the network fee.", faucet: true } : { text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Change the split" sub="Publishes a new version from your wallet. It applies to payments received after it confirms on CKB.">
      <OwnersEditor rows={rows} onChange={setRows} disabled={!isAdmin || busy} />
      {isAdmin && errors.length > 0 && (
        <ul className="mt-4 list-disc pl-5 text-xs text-red-500" aria-live="polite">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-col gap-3 border-t border-black/10 pt-5">
        {isAdmin ? (
          <button type="button" onClick={() => void publish()} disabled={busy || errors.length > 0 || !signer} className={`${buttonClass.primary} self-start`}>
            {busy ? "Confirm in your wallet…" : `Publish version ${(state.table?.version ?? 0) + 1} to CKB`}
          </button>
        ) : (
          <AdminHint action="change the split" />
        )}
        {error && (
          <p className="text-sm text-red-500" role="alert">
            {error.text}{" "}
            {error.faucet && (
              <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="font-medium underline">
                Get testnet CKB from the faucet
              </a>
            )}
          </p>
        )}
        {sent && (
          <p className="rounded-[12px] bg-emerald-50 p-3 text-sm text-emerald-700" role="status">
            Version {sent.version} sent.{" "}
            <a href={explorerTx(sent.txHash)} target="_blank" rel="noreferrer" className="font-medium underline">
              View it on the CKB explorer
            </a>
            . Waiting for CKB to confirm; the split updates here on its own.
          </p>
        )}
      </div>
    </Card>
  );
}

export default function SplitPage() {
  const { business } = useBusiness();
  const now = useNow();
  return (
    <BusinessGate>
      {(state) => {
        const owners = state.table?.owners ?? [];
        return (
          <>
            <PageHeader title="Split" sub="Who owns what. The split is a cell on CKB that every owner can check." />
            <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-3 lg:items-start">
              <div className="flex flex-col gap-4 md:gap-6 lg:col-span-2">
                <Card
                  title="Current split"
                  sub={state.table ? `Version ${state.table.version}` : "Not confirmed yet"}
                  action={
                    business?.registryTxHash ? (
                      <a href={explorerTx(business.registryTxHash)} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-600 hover:bg-emerald-100">
                        Recorded on CKB ↗
                      </a>
                    ) : null
                  }
                >
                  <SplitBar owners={owners} />
                  <div className="mt-5 hidden grid-cols-[2fr_2fr_1fr] gap-3 border-b border-black/10 px-1 pb-3 md:grid">
                    {["Owner", "Pays out to", "Share"].map((h, i) => (
                      <p key={h} className={`text-[10px] uppercase tracking-wider text-black/40 ${i === 2 ? "text-right" : ""}`}>
                        {h}
                      </p>
                    ))}
                  </div>
                  {owners.map((o, i) => (
                    <div key={o.id} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-black/10 px-1 py-3 last:border-0 md:grid-cols-[2fr_2fr_1fr]">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} aria-hidden="true" />
                        <Avatar name={o.name} index={i} size="sm" />
                        <p className="truncate text-sm font-medium text-black">{o.name}</p>
                      </div>
                      <p className="hidden truncate font-mono text-xs text-black/50 md:block" title={o.address ?? o.pubkey ?? undefined}>
                        {o.address ? truncate(o.address, 12, 6) : o.pubkey ? `Fiber node ${truncate(o.pubkey, 8, 6)}` : "—"}
                        {!o.pubkey && <span className="ml-2 font-sans text-amber-600">(held, no node)</span>}
                      </p>
                      <p className="text-right text-sm font-semibold text-black tabular-nums">{percent(o.bps)}</p>
                    </div>
                  ))}
                </Card>
                {state.table && <Editor key={state.table.version} state={state} />}
              </div>
              <Card title="History" sub="Every version, newest first">
                {state.tableHistory.length === 0 ? (
                  <p className="py-6 text-center text-xs text-black/40">No versions yet</p>
                ) : (
                  state.tableHistory.map((t) => (
                    <div key={t.version} className="flex items-start gap-3 border-b border-black/10 py-3 last:border-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black/5 text-xs font-bold text-black">v{t.version}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-black">{t.owners.map((o) => `${o.name} ${percent(o.bps)}`).join(", ")}</p>
                        <p className="mt-0.5 text-[10px] text-black/40">{now ? timeAgo(t.created_at, now) : ""}</p>
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          </>
        );
      }}
    </BusinessGate>
  );
}
