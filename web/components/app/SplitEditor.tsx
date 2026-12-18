"use client";

import { useState, type FormEvent } from "react";
import { engine, EngineError, explorerTx, setAdminToken, type Owner } from "@/lib/engine";

/** `key` identifies the row on screen; `id` is the owner's id, empty for an owner added here. */
type Row = { key: string; id: string; name: string; pubkey: string; percent: string };

let rowCounter = 0;
const rowKey = () => `row-${++rowCounter}`;
const toRows = (owners: Owner[]): Row[] =>
  owners.map((o) => ({ key: rowKey(), id: o.id, name: o.name, pubkey: o.pubkey, percent: String(o.bps / 100) }));
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32) || "owner";

/**
 * Owner ids for the new table. Existing owners keep theirs. A new owner gets one made from their name,
 * made unique against every id in this table and in past versions, so they never inherit someone else's history.
 */
export function assignIds(rows: Row[], takenIds: Iterable<string>): string[] {
  const kept = new Set(rows.filter((r) => r.id).map((r) => r.id));
  const taken = new Set([...takenIds, ...kept]);
  return rows.map((r) => {
    if (r.id) return r.id;
    const base = slug(r.name).slice(0, 28);
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return id;
  });
}

/** Percent text to basis points, or null if it isn't a number with at most two decimals. */
function toBps(p: string): number | null {
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(p.trim())) return null;
  return Math.round(Number(p) * 100);
}

export function validateRows(rows: Row[]): { errors: string[]; total: number } {
  const errors: string[] = [];
  let total = 0;
  const keys = new Set<string>();
  rows.forEach((r, i) => {
    const label = r.name.trim() || `Owner ${i + 1}`;
    if (!r.name.trim()) errors.push(`Owner ${i + 1} needs a name.`);
    if (!/^0[23][0-9a-fA-F]{64}$/.test(r.pubkey.trim())) errors.push(`${label}: the Fiber node key must be 66 hex characters starting with 02 or 03.`);
    else if (keys.has(r.pubkey.trim().toLowerCase())) errors.push(`${label}: this node key is already in the split.`);
    keys.add(r.pubkey.trim().toLowerCase());
    const bps = toBps(r.percent);
    if (bps === null || bps <= 0) errors.push(`${label}: the share must be a percentage above 0, with at most two decimals.`);
    else total += bps;
  });
  if (rows.length === 0) errors.push("Add at least one owner.");
  if (total !== 10_000) errors.push(`Shares add up to ${total / 100}%. They must add up to exactly 100%.`);
  return { errors, total };
}

export function SplitEditor({ owners, takenIds }: { owners: Owner[]; takenIds: string[] }) {
  const [rows, setRows] = useState<Row[]>(() => toRows(owners));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ txHash: string; version: number } | null>(null);
  const [token, setToken] = useState("");
  const [needToken, setNeedToken] = useState(false);
  const [tokenRejected, setTokenRejected] = useState(false);
  const { errors, total } = validateRows(rows);

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (errors.length) return;
    if (needToken && token.trim()) setAdminToken(token.trim());
    setBusy(true);
    setError(null);
    setResult(null);
    const ids = assignIds(rows, takenIds);
    const payload: Owner[] = rows.map((r, i) => ({ id: ids[i], name: r.name.trim(), pubkey: r.pubkey.trim().toLowerCase(), bps: toBps(r.percent)! }));
    try {
      setResult(await engine.publishTable(payload));
      setNeedToken(false);
      setTokenRejected(false);
    } catch (err) {
      if (err instanceof EngineError && err.status === 401) {
        // The client forgets a rejected token, so ask again.
        setTokenRejected(needToken && token.trim() !== "");
        setNeedToken(true);
        setToken("");
        setError(null);
        return;
      }
      setError(err instanceof EngineError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
      <ul className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <li key={r.key} className="grid gap-2 rounded-[14px] bg-mist p-3 sm:grid-cols-[1fr_1.6fr_110px_auto] sm:items-end">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-black/55">Name</span>
              <input value={r.name} onChange={(e) => update(i, { name: e.target.value })} maxLength={40} className="rounded-[8px] border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-accent" />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-black/55">Fiber node key</span>
              <input value={r.pubkey} onChange={(e) => update(i, { pubkey: e.target.value })} spellCheck={false} className="rounded-[8px] border border-black/15 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-accent" />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-black/55">Share</span>
              <span className="flex items-center rounded-[8px] border border-black/15 bg-white focus-within:border-accent">
                <input value={r.percent} onChange={(e) => update(i, { percent: e.target.value })} inputMode="decimal" className="w-full rounded-[8px] bg-transparent px-3 py-2 text-sm tabular-nums outline-none" />
                <span className="pr-3 text-black/45">%</span>
              </span>
            </label>
            <button
              type="button"
              onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              className="rounded-[8px] px-3 py-2 text-xs font-medium text-black/55 hover:bg-black/[0.05]"
              aria-label={`Remove ${r.name || `owner ${i + 1}`}`}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setRows((rs) => [...rs, { key: rowKey(), id: "", name: "", pubkey: "", percent: "" }])}
          className="rounded-[10px] border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/[0.03]"
        >
          Add owner
        </button>
        <p className={`text-sm tabular-nums ${total === 10_000 ? "text-[#1d6b34]" : "text-[#a1271b]"}`} aria-live="polite">
          Total {total / 100}%
        </p>
      </div>
      {errors.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-[#a1271b]" aria-live="polite">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {needToken && (
        <label className="flex flex-col gap-1 text-xs">
          <span className={tokenRejected ? "text-[#a1271b]" : "text-black/60"}>
            {tokenRejected ? "That token was not accepted. Enter the admin token again." : "Publishing a split needs this engine's admin token."}
          </span>
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" className="rounded-[8px] border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-accent" />
        </label>
      )}
      <div className="flex flex-col gap-2 border-t border-black/[0.06] pt-4">
        <button type="submit" disabled={busy || errors.length > 0} className="self-start rounded-[10px] bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-black/85 disabled:opacity-40">
          {busy ? "Publishing…" : "Publish new split to CKB"}
        </button>
        <p className="text-xs text-black/50">
          Publishing writes a new registry cell on CKB testnet and pays a small network fee from the business&apos;s admin key. The new split applies to sales paid after it confirms.
        </p>
      </div>
      {error && <p className="text-sm text-[#a1271b]" role="alert">{error}</p>}
      {result && (
        <p className="rounded-[12px] bg-[#e6f4ea] p-3 text-sm text-[#1d6b34]" role="status">
          Version {result.version} sent to CKB.{" "}
          <a href={explorerTx(result.txHash)} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            View the transaction
          </a>
          . It applies to sales paid after it confirms.
        </p>
      )}
    </form>
  );
}
