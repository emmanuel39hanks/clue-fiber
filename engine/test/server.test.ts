// API rules: admin actions fail closed, JSON-only posts, proxy-aware rate limiting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { Engine } from '../src/engine.ts';
import type { FiberNode } from '../src/fiber.ts';
import { startServer, type ServerOptions } from '../src/server.ts';
import { Store } from '../src/store.ts';

const key = (n: number) => `02${n.toString(16).padStart(64, '0')}`;
const TABLE = { version: 1, owners: [{ id: 'a', name: 'A', pubkey: key(1), bps: 10000 }] };

const fakeNode = {
  n: 0,
  async pubkey() {
    return key(9);
  },
  async newInvoice() {
    return { invoice: 'fibt1', paymentHash: `0x${(++fakeNode.n).toString(16).padStart(64, '0')}` };
  },
  async invoiceStatus() {
    return 'Open';
  },
  async channels() {
    return [];
  },
};

async function serve(extra: Partial<ServerOptions> = {}) {
  const engine = new Engine(new Store(':memory:'), fakeNode as unknown as FiberNode, { describe: () => 't', load: async () => TABLE });
  await engine.start();
  await engine.stop();
  const server = startServer(engine, { port: 0, allowedOrigins: [], maxSale: 10_000_000_000n, ...extra });
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => server.close() };
}

const post = (url: string, body: unknown, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
  fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });

test('admin actions are refused when no admin token is configured', async () => {
  const s = await serve();
  const r = await post(`${s.base}/api/shares/1/retry`, {}, { 'content-type': 'application/json', 'x-admin-token': '' });
  assert.equal(r.status, 403);
  s.close();
});

test('admin actions need the exact token', async () => {
  const s = await serve({ adminToken: 'secret-token' });
  assert.equal((await post(`${s.base}/api/shares/1/retry`, {}, { 'content-type': 'application/json', 'x-admin-token': 'wrong' })).status, 401);
  assert.equal((await post(`${s.base}/api/shares/1/retry`, {}, { 'content-type': 'application/json', 'x-admin-token': 'secret-token' })).status, 409);
  s.close();
});

test('posts must be JSON, so plain cross-site form posts are refused', async () => {
  const s = await serve();
  const r = await fetch(`${s.base}/api/sales`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{"amount":"1"}' });
  assert.equal(r.status, 415);
  assert.equal((await post(`${s.base}/api/sales`, { amount: '1' })).status, 201);
  s.close();
});

test('behind a proxy, the right-most forwarded address is the client for rate limits', async () => {
  const s = await serve({ trustProxy: true });
  const h = (spoof: string) => ({ 'content-type': 'application/json', 'x-forwarded-for': `${spoof}, 203.0.113.7` });
  const codes: number[] = [];
  for (let i = 0; i < 7; i++) codes.push((await post(`${s.base}/api/sales`, { amount: '1' }, h(`10.0.0.${i}`))).status);
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 201, 429], 'spoofed left-most entries do not reset the limit');
  s.close();
});

test('state requests clamp the sale limit', async () => {
  const s = await serve();
  const r = await fetch(`${s.base}/api/state?limit=-1`);
  assert.equal(r.status, 200);
  s.close();
});
