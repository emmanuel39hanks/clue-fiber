"use client";

// Editable list of owners for a split: name, CKB address, share, optional Fiber node key.
import type { Owner } from "@/lib/engine";
import type { RegistryOwner } from "@/lib/registry";
import { inputClass } from "./ui";

export type OwnerRow = { key: string; id: string; name: string; address: string; pubkey: string; percent: string };

let counter = 0;
export const newRow = (patch: Partial<OwnerRow> = {}): OwnerRow => ({ key: `row-${++counter}`, id: "", name: "", address: "", pubkey: "", percent: "", ...patch });
export const rowsFromOwners = (owners: Owner[]): OwnerRow[] =>
  owners.map((o) => newRow({ id: o.id, name: o.name, address: o.address ?? "", pubkey: o.pubkey ?? "", percent: String(o.bps / 100) }));

const toBps = (p: string): number | null => (/^\d{1,3}(\.\d{1,2})?$/.test(p.trim()) ? Math.round(Number(p) * 100) : null);
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28) || "owner";

export function validateRows(rows: OwnerRow[]): { errors: string[]; total: number } {
  const errors: string[] = [];
  let total = 0;
  const keys = new Set<string>();
  const addresses = new Set<string>();
  rows.forEach((r, i) => {
    const label = r.name.trim() || `Owner ${i + 1}`;
    if (!r.name.trim()) errors.push(`Owner ${i + 1} needs a name.`);
    if (!/^ckt1[0-9a-z]{40,}$/.test(r.address.trim())) errors.push(`${label}: enter a CKB testnet address (starts with ckt1).`);
    else if (addresses.has(r.address.trim())) errors.push(`${label}: this address is already in the split.`);
    addresses.add(r.address.trim());
    const pk = r.pubkey.trim().toLowerCase();
    if (pk) {
      if (!/^0[23][0-9a-f]{64}$/.test(pk)) errors.push(`${label}: a Fiber node key is 66 hex characters starting with 02 or 03.`);
      else if (keys.has(pk)) errors.push(`${label}: this node key is already in the split.`);
      keys.add(pk);
    }
    const bps = toBps(r.percent);
    if (bps === null || bps <= 0) errors.push(`${label}: the share must be a percentage above 0, with at most two decimals.`);
    else total += bps;
  });
  if (rows.length === 0) errors.push("Add at least one owner.");
  if (rows.length > 20) errors.push("A split can have at most 20 owners.");
  if (total !== 10_000) errors.push(`Shares add up to ${total / 100}%. They must add up to exactly 100%.`);
  return { errors, total };
}

/** Rows to registry owners. Existing owners keep their ids; new ones get a unique id from their name. */
export function toRegistryOwners(rows: OwnerRow[], takenIds: Iterable<string> = []): RegistryOwner[] {
  const taken = new Set([...takenIds, ...rows.filter((r) => r.id).map((r) => r.id)]);
  return rows.map((r) => {
    let id = r.id;
    if (!id) {
      const base = slug(r.name);
      id = base;
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id);
    }
    return { id, name: r.name.trim(), address: r.address.trim(), pubkey: r.pubkey.trim().toLowerCase() || null, bps: toBps(r.percent)! };
  });
}

export function OwnersEditor({ rows, onChange, disabled = false }: { rows: OwnerRow[]; onChange: (rows: OwnerRow[]) => void; disabled?: boolean }) {
  const { total } = validateRows(rows);
  const update = (i: number, patch: Partial<OwnerRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <div className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <fieldset key={r.key} disabled={disabled} className="grid gap-3 rounded-[16px] border border-black/10 bg-[#F8F9FA] p-4 md:grid-cols-[1fr_1.6fr_110px]">
          <legend className="sr-only">Owner {i + 1}</legend>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-black/60">
            Name
            <input value={r.name} onChange={(e) => update(i, { name: e.target.value })} maxLength={40} placeholder="Ama Mensah" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-black/60">
            CKB address
            <input value={r.address} onChange={(e) => update(i, { address: e.target.value })} spellCheck={false} placeholder="ckt1q…" className={`${inputClass} font-mono text-xs`} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-black/60">
            Share
            <span className="relative">
              <input value={r.percent} onChange={(e) => update(i, { percent: e.target.value })} inputMode="decimal" placeholder="50" className={`${inputClass} pr-8 tabular-nums`} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-black/40">%</span>
            </span>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-black/60 md:col-span-2">
            <span>
              Fiber node key <span className="font-normal text-black/40">(optional)</span>
            </span>
            <input value={r.pubkey} onChange={(e) => update(i, { pubkey: e.target.value })} spellCheck={false} placeholder="02… or 03…, 66 hex characters" className={`${inputClass} font-mono text-xs`} />
          </label>
          <div className="flex items-end justify-end">
            <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="rounded-[10px] px-3 py-2.5 text-xs font-medium text-red-500 hover:bg-red-50" aria-label={`Remove ${r.name || `owner ${i + 1}`}`}>
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      <p className="text-xs text-black/40">Shares for owners without a Fiber node are held on the business node and sent when they add one.</p>
      <div className="flex items-center justify-between gap-3">
        <button type="button" disabled={disabled} onClick={() => onChange([...rows, newRow()])} className="rounded-[10px] border border-black/10 bg-white px-4 py-2 text-sm font-medium text-black hover:bg-black/[0.03] disabled:opacity-50">
          + Add owner
        </button>
        <p className={`text-sm font-semibold tabular-nums ${total === 10_000 ? "text-emerald-600" : "text-red-500"}`} aria-live="polite">
          Total {total / 100}%
        </p>
      </div>
    </div>
  );
}
