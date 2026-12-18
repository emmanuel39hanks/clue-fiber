// CKB amounts: 1 CKB = 100,000,000 shannons.
export const SHANNONS_PER_CKB = 100_000_000n;

/** Parses a decimal CKB string such as "12.5" into shannons. Rejects more than 8 decimals. */
export function parseCkb(input: string): bigint {
  const s = input.trim();
  const m = /^(\d{1,12})(?:\.(\d{1,8}))?$/.exec(s);
  if (!m) throw new Error(`"${input}" is not a CKB amount (up to 8 decimals)`);
  return BigInt(m[1]) * SHANNONS_PER_CKB + BigInt((m[2] ?? '').padEnd(8, '0'));
}

export function formatCkb(shannons: bigint): string {
  const neg = shannons < 0n;
  const v = neg ? -shannons : shannons;
  const whole = v / SHANNONS_PER_CKB;
  const frac = (v % SHANNONS_PER_CKB).toString().padStart(8, '0').replace(/0+$/, '');
  return `${neg ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
}
