// Engine behaviour against a fake Fiber node: happy path, retries, and the never-pay-twice rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.ts';
import { FiberRpcError, type FiberNode, type InvoiceStatus, type PaymentStatus } from '../src/fiber.ts';
import { Store } from '../src/store.ts';
import type { OwnershipTable } from '../src/split.ts';

const key = (n: number) => `03${n.toString(16).padStart(64, '0')}`;
const TABLE: OwnershipTable = {
  version: 1,
  owners: [
    { id: 'ama', name: 'Ama', pubkey: key(1), bps: 5000 },
    { id: 'tomas', name: 'Tomas', pubkey: key(2), bps: 3000 },
    { id: 'lin', name: 'Lin', pubkey: key(3), bps: 2000 },
  ],
};

class FakeNode {
  invoices = new Map<string, InvoiceStatus>();
  payments = new Map<string, PaymentStatus>();
  keysends: { to: string; amount: bigint }[] = [];
  failNextKeysend: 'definite' | 'uncertain' | null = null;
  failPaymentFor = new Set<string>();
  n = 0;
  async pubkey() {
    return key(99);
  }
  async newInvoice(_amount: bigint) {
    const hash = `0x${(++this.n).toString(16).padStart(64, '0')}`;
    this.invoices.set(hash, 'Open');
    return { invoice: `fibt${this.n}`, paymentHash: hash };
  }
  async invoiceStatus(h: string) {
    return this.invoices.get(h)!;
  }
  async keysend(to: string, amount: bigint) {
    if (this.failNextKeysend) {
      const kind = this.failNextKeysend;
      this.failNextKeysend = null;
      throw new FiberRpcError('boom', 'send_payment', kind === 'uncertain');
    }
    this.keysends.push({ to, amount });
    const h = `0xpay${++this.n}`;
    this.payments.set(h, this.failPaymentFor.has(to) ? 'Failed' : 'Success');
    this.failPaymentFor.delete(to);
    return { paymentHash: h, status: 'Created' as PaymentStatus };
  }
  async payment(h: string) {
    return { status: this.payments.get(h)!, error: this.payments.get(h) === 'Failed' ? 'no route' : null, fee: 0n };
  }
  async channels() {
    return [];
  }
}

const B = 'biz';

function setup(table: OwnershipTable = TABLE) {
  let clock = 1_000_000;
  const node = new FakeNode();
  const store = new Store(':memory:');
  store.createBusiness({ id: B, name: 'Test café', adminAddress: 'ckt1qtest', adminIdentity: 'id', now: 0 });
  store.setRegistry(B, `0x${'11'.repeat(32)}`, `0x${'22'.repeat(32)}`);
  const source = { current: table, describe: () => 'test', load: async () => source.current };
  const engine = new Engine(store, node as unknown as FiberNode, () => source, { now: () => clock, maxAttempts: 3 });
  return { node, store, engine, source, advance: (ms: number) => (clock += ms) };
}

async function ticks(e: Engine, n = 3) {
  for (let i = 0; i < n; i++) await e.tick();
}

test('a paid sale is split once to every owner', async () => {
  const { node, store, engine } = setup();
  await engine.start();
  engine.stop();
  const sale = await engine.createSale(B, 3_000_000_000n, 'coffee');
  await ticks(engine);
  assert.equal(node.keysends.length, 0, 'nothing is sent before the invoice is paid');
  node.invoices.set(sale.payment_hash, 'Paid');
  await ticks(engine, 4);
  assert.deepEqual(node.keysends.map((k) => k.amount), [1_500_000_000n, 900_000_000n, 600_000_000n]);
  assert.deepEqual(store.sharesForSale(sale.id).map((s) => s.status), ['success', 'success', 'success']);
  assert.equal(store.sale(sale.id)!.table_version, 1);
  await ticks(engine, 4);
  assert.equal(node.keysends.length, 3, 'no second payout');
});

test('a failed payout is retried after a backoff and then succeeds', async () => {
  const { node, store, engine, advance } = setup();
  await engine.start();
  engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Paid');
  node.failPaymentFor.add(key(3));
  await ticks(engine, 3);
  const lin = () => store.sharesForSale(sale.id).find((s) => s.owner_id === 'lin')!;
  assert.equal(lin().status, 'pending');
  assert.match(lin().error!, /no route/);
  advance(60_000);
  await ticks(engine, 3);
  assert.equal(lin().status, 'success');
  assert.equal(node.keysends.filter((k) => k.to === key(3)).length, 2);
});

test('an uncertain send is quarantined, never resent automatically', async () => {
  const { node, store, engine, advance } = setup();
  await engine.start();
  engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Paid');
  node.failNextKeysend = 'uncertain';
  await ticks(engine, 2);
  const unknown = store.sharesForSale(sale.id).filter((s) => s.status === 'unknown');
  assert.equal(unknown.length, 1);
  advance(120_000);
  await ticks(engine, 4);
  assert.equal(store.shareById(unknown[0].id)!.status, 'unknown');
  engine.requeueShare(unknown[0].id);
  await ticks(engine, 3);
  assert.equal(store.shareById(unknown[0].id)!.status, 'success');
});

test('shares left mid-send by a stopped engine are quarantined on restart', async () => {
  const { store, engine } = setup();
  await engine.start();
  engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  store.markPaidAndSplit(sale, TABLE, [{ ownerId: 'ama', amount: 1000n }], 1);
  const share = store.sharesForSale(sale.id)[0];
  store.claimShare(share.id, 2);
  await engine.start();
  engine.stop();
  assert.equal(store.shareById(share.id)!.status, 'unknown');
});

test('expired invoices close without any payout', async () => {
  const { node, store, engine } = setup();
  await engine.start();
  engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Expired');
  await ticks(engine);
  assert.equal(store.sale(sale.id)!.status, 'expired');
  assert.equal(node.keysends.length, 0);
});

test('saving the same table version updates its source but refuses changed content', () => {
  const { store } = setup();
  store.saveTable(B, TABLE, 'file:x', 1);
  store.saveTable(B, TABLE, 'ckb:abc:0', 2);
  assert.equal(store.latestTable(B)!.source, 'ckb:abc:0');
  const changed = { ...TABLE, owners: [{ ...TABLE.owners[0], bps: 6000 }, { ...TABLE.owners[1], bps: 2000 }, TABLE.owners[2]] };
  assert.throws(() => store.saveTable(B, changed, 'ckb:def:0', 3), /changed content/);
});

test('a share whose send succeeded but could not be recorded is never queued again', async () => {
  const { node, store, engine } = setup();
  await engine.start();
  await engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Paid');
  const original = store.updateShare.bind(store);
  store.updateShare = (id, fields, now) => {
    if (fields.status === 'inflight') throw new Error('disk full');
    original(id, fields, now);
  };
  await engine.tick(); // splits the sale and sends every share; recording each send fails
  store.updateShare = original;
  assert.equal(node.keysends.length, 3);
  assert.ok(store.sharesForSale(sale.id).every((s) => s.status === 'sending'), 'left in sending, not pending');
  await ticks(engine, 3);
  assert.equal(node.keysends.length, 3, 'no second payout');
  await engine.start(); // a restart quarantines them
  await engine.stop();
  assert.ok(store.sharesForSale(sale.id).every((s) => s.status === 'unknown'));
});

test('one sale the node cannot report on does not hold up the others', async () => {
  const { node, store, engine } = setup();
  await engine.start();
  await engine.stop();
  const broken = await engine.createSale(B, 1000n, 'broken');
  const good = await engine.createSale(B, 1000n, 'good');
  node.invoices.delete(broken.payment_hash); // node lost it: invoiceStatus returns undefined
  const orig = node.invoiceStatus.bind(node);
  node.invoiceStatus = async (h: string) => {
    if (h === broken.payment_hash) throw new FiberRpcError('invoice not found', 'get_invoice', false);
    return orig(h);
  };
  node.invoices.set(good.payment_hash, 'Paid');
  await ticks(engine, 3);
  assert.ok(store.sharesForSale(good.id).every((s) => s.status === 'success'));
  assert.match(engine.lastError ?? '', /sale 1: invoice not found/);
});

test('retrying a failed share starts its attempt count again', async () => {
  const { node, store, engine, advance } = setup();
  await engine.start();
  await engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Paid');
  // Lin's payment fails on every attempt until the limit (3 in this setup) is reached.
  for (let i = 0; i < 4; i++) {
    node.failPaymentFor.add(key(3));
    await ticks(engine, 2);
    advance(60_000);
  }
  const lin = store.sharesForSale(sale.id).find((s) => s.owner_id === 'lin')!;
  assert.equal(lin.status, 'failed');
  node.failPaymentFor.clear();
  engine.requeueShare(lin.id);
  assert.equal(store.shareById(lin.id)!.attempts, 0);
  await ticks(engine, 3);
  assert.equal(store.shareById(lin.id)!.status, 'success');
});

test('owners without a Fiber node have their shares held, then paid when they add one', async () => {
  const noNode: OwnershipTable = { version: 1, owners: [TABLE.owners[0], TABLE.owners[1], { ...TABLE.owners[2], pubkey: null, address: 'ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqf7lr56nqv88a540zeecutk2092xzdm2hgagdlhr' }] };
  const { node, store, engine, source } = setup(noNode);
  await engine.start();
  await engine.stop();
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Paid');
  await ticks(engine, 3);
  const lin = () => store.sharesForSale(sale.id).find((s) => s.owner_id === 'lin')!;
  assert.equal(lin().status, 'held');
  assert.equal(node.keysends.length, 2, 'only owners with a node are paid');
  source.current = { version: 2, owners: TABLE.owners }; // Lin adds a Fiber node
  await engine.refreshBusiness(B);
  await ticks(engine, 3);
  assert.equal(lin().status, 'success');
  assert.equal(node.keysends.length, 3);
});

test('each business is split with its own table', async () => {
  const { node, store, engine } = setup();
  store.createBusiness({ id: 'other', name: 'Other', adminAddress: 'ckt1qother', adminIdentity: 'id2', now: 0 });
  await engine.start();
  await engine.stop();
  await assert.rejects(engine.createSale('other', 1000n, 'x'), /no ownership table/);
  const sale = await engine.createSale(B, 1000n, 'x');
  node.invoices.set(sale.payment_hash, 'Paid');
  await ticks(engine, 3);
  assert.equal(store.sharesForSale(sale.id).length, 3);
  assert.equal(store.business(B)!.status, 'active');
});
