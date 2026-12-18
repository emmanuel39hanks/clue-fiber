// Pure split math. Amounts are integer base units (shannons for CKB).

export type Owner = {
  id: string;
  name: string;
  /** The owner's Fiber node public key. Without one, the owner's shares are held until they add one. */
  pubkey: string | null;
  /** The owner's CKB address, for identification and the owner's own view. */
  address?: string | null;
  /** Share in basis points: 10_000 = 100%. */
  bps: number;
};

export type OwnershipTable = {
  /** Increases every time the table changes; each sale records the version it was split with. */
  version: number;
  owners: Owner[];
};

export type Share = { ownerId: string; amount: bigint };

export const PUBKEY_RE = /^0[23][0-9a-f]{64}$/;
export const ADDRESS_RE = /^ck[bt]1[0-9a-z]{40,120}$/;

export function validateTable(table: OwnershipTable): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(table.version) || table.version < 1) errors.push('version must be a positive whole number');
  if (!Array.isArray(table.owners) || table.owners.length === 0) return [...errors, 'the table has no owners'];
  if (table.owners.length > 20) errors.push('a table can have at most 20 owners');
  const ids = new Set<string>();
  const keys = new Set<string>();
  let total = 0;
  for (const o of table.owners) {
    const label = typeof o.name === 'string' && o.name ? o.name : `owner ${o.id}`;
    if (typeof o.id !== 'string' || !/^[a-z0-9-]{1,32}$/.test(o.id)) errors.push(`${label}: id must be 1-32 lowercase letters, digits or dashes`);
    if (typeof o.name !== 'string' || !o.name.trim() || o.name.length > 40) errors.push(`${label}: name must be 1-40 characters`);
    if (!Number.isInteger(o.bps) || o.bps <= 0) errors.push(`${label}: share must be a positive whole number of basis points`);
    if (o.pubkey != null && !PUBKEY_RE.test(o.pubkey)) errors.push(`${label}: Fiber node key must be a 33-byte compressed public key in hex`);
    if (o.address != null && !ADDRESS_RE.test(o.address)) errors.push(`${label}: CKB address is not valid`);
    if (o.pubkey == null && o.address == null) errors.push(`${label}: needs a CKB address or a Fiber node key`);
    if (ids.has(o.id)) errors.push(`${label}: duplicate owner id`);
    if (o.pubkey && keys.has(o.pubkey)) errors.push(`${label}: duplicate Fiber node key`);
    ids.add(o.id);
    if (o.pubkey) keys.add(o.pubkey);
    total += o.bps;
  }
  if (total !== 10_000) errors.push(`shares add up to ${total / 100}%, not 100%`);
  return errors;
}

/**
 * Splits `amount` by basis points, rounding each share down.
 * The few base units lost to rounding go to the owner with the largest share
 * (first in table order on a tie), so the shares always add up to `amount`.
 */
export function splitAmount(amount: bigint, table: OwnershipTable): Share[] {
  const errors = validateTable(table);
  if (errors.length) throw new Error(`invalid ownership table: ${errors.join('; ')}`);
  if (amount <= 0n) throw new Error('amount must be positive');

  const shares = table.owners.map((o) => ({ ownerId: o.id, amount: (amount * BigInt(o.bps)) / 10_000n }));
  const assigned = shares.reduce((sum, s) => sum + s.amount, 0n);
  let largest = 0;
  table.owners.forEach((o, i) => {
    if (o.bps > table.owners[largest].bps) largest = i;
  });
  shares[largest].amount += amount - assigned;
  return shares.filter((s) => s.amount > 0n);
}
