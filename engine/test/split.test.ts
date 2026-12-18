import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitAmount, validateTable, type OwnershipTable } from '../src/split.ts';
import { formatCkb, parseCkb } from '../src/amount.ts';

const key = (n: number) => `02${n.toString(16).padStart(64, '0')}`;
const table = (bps: number[]): OwnershipTable => ({
  version: 1,
  owners: bps.map((b, i) => ({ id: `o${i}`, name: `Owner ${i}`, pubkey: key(i + 1), bps: b })),
});

test('splits by basis points', () => {
  const s = splitAmount(3_000_000_000n, table([5000, 3000, 2000]));
  assert.deepEqual(s.map((x) => x.amount), [1_500_000_000n, 900_000_000n, 600_000_000n]);
});

test('shares always add up to the sale, remainder goes to the largest owner', () => {
  for (const amount of [1n, 2n, 7n, 99n, 100_000_001n, 123_456_789_123n]) {
    const t = table([3333, 3333, 3334]);
    const s = splitAmount(amount, t);
    assert.equal(s.reduce((a, b) => a + b.amount, 0n), amount, `amount ${amount}`);
    for (const x of s) assert.ok(x.amount > 0n);
  }
  const s = splitAmount(10n, table([3000, 5000, 2000]));
  assert.deepEqual(s.map((x) => [x.ownerId, x.amount]), [['o0', 3n], ['o1', 5n], ['o2', 2n]]);
  const r = splitAmount(7n, table([3000, 5000, 2000]));
  assert.deepEqual(r.map((x) => [x.ownerId, x.amount]), [['o0', 2n], ['o1', 4n], ['o2', 1n]]);
});

test('owners whose share rounds to zero are skipped, not sent a zero payment', () => {
  const s = splitAmount(1n, table([9000, 1000]));
  assert.deepEqual(s.map((x) => [x.ownerId, x.amount]), [['o0', 1n]]);
});

test('rejects tables that do not add up to 100%', () => {
  assert.match(validateTable(table([5000, 3000])).join(), /80%/);
  assert.throws(() => splitAmount(100n, table([5000, 3000])), /not 100%/);
});

test('rejects duplicate owners and bad keys', () => {
  const t = table([5000, 5000]);
  t.owners[1].pubkey = t.owners[0].pubkey;
  assert.match(validateTable(t).join(), /duplicate Fiber node key/);
  t.owners[1].pubkey = 'nope';
  assert.match(validateTable(t).join(), /compressed public key/);
});

test('parses and formats CKB amounts', () => {
  assert.equal(parseCkb('12.5'), 1_250_000_000n);
  assert.equal(parseCkb('0.00000001'), 1n);
  assert.equal(formatCkb(1_250_000_000n), '12.5');
  assert.equal(formatCkb(1n), '0.00000001');
  assert.equal(formatCkb(100_000_000n), '1');
  assert.throws(() => parseCkb('1.123456789'));
  assert.throws(() => parseCkb('-1'));
  assert.throws(() => parseCkb('abc'));
});

test('registry records round-trip and reject foreign or invalid data', async () => {
  const { encodeRecord, decodeRecord } = await import('../src/ckb.ts');
  const t = table([6000, 4000]);
  const r = { ...t, business: key(9) };
  assert.deepEqual(decodeRecord(encodeRecord(r)), { ...r, owners: r.owners.map((o) => ({ ...o, address: null })) });
  assert.equal(decodeRecord('not json'), null);
  assert.equal(decodeRecord(JSON.stringify({ app: 'other', schema: 1, business: key(9), version: 1, owners: t.owners })), null);
  assert.equal(decodeRecord(encodeRecord({ ...table([6000, 3000]), business: key(9) })), null, 'shares must add up to 100%');
});

test('rate limiter caps each client and the total per window', async () => {
  const { RateLimiter } = await import('../src/ratelimit.ts');
  const rl = new RateLimiter(1000, 2, 3);
  assert.equal(rl.take('a', 0), true);
  assert.equal(rl.take('a', 1), true);
  assert.equal(rl.take('a', 2), false, 'per-client cap');
  assert.equal(rl.take('b', 3), true);
  assert.equal(rl.take('c', 4), false, 'overall cap');
  assert.equal(rl.take('a', 1000), true, 'new window');
});
