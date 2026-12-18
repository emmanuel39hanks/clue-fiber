// Pure split math. Amounts are integer base units (shannons for CKB).

export type Owner = {
  id: string;
  name: string;
  pubkey: string;
  /** Share in basis points: 10_000 = 100%. */
  bps: number;
};

export type OwnershipTable = {
  /** Increases every time the table changes; each sale records the version it was split with. */
  version: number;
  owners: Owner[];
};

export type Share = { ownerId: string; amount: bigint };

export function validateTable(table: OwnershipTable): string[] {
  const errors: string[] = [];
  if (table.owners.length === 0) errors.push('the table has no owners');
  const ids = new Set<string>();
  const keys = new Set<string>();
  let total = 0;
  if (table.owners.length > 20) errors.push('a table can have at most 20 owners');
  for (const o of table.owners) {
    if (typeof o.id !== 'string' || !/^[a-z0-9-]{1,32}$/.test(o.id)) errors.push(`${o.name}: id must be 1-32 lowercase letters, digits or dashes`);
    if (typeof o.name !== 'string' || !o.name.trim() || o.name.length > 40) errors.push(`owner ${o.id}: name must be 1-40 characters`);
    if (!Number.isInteger(o.bps) || o.bps <= 0) errors.push(`${o.name}: share must be a positive whole number of basis points`);
    if (ids.has(o.id)) errors.push(`${o.name}: duplicate owner id`);
    if (keys.has(o.pubkey)) errors.push(`${o.name}: duplicate node key`);
    if (!/^0[23][0-9a-f]{64}$/.test(o.pubkey)) errors.push(`${o.name}: node key must be a 33-byte compressed public key in hex`);
    ids.add(o.id);
    keys.add(o.pubkey);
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
