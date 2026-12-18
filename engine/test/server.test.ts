// API rules: wallet sign-in, business ownership, JSON-only posts, proxy-aware rate limiting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { ccc } from '@ckb-ccc/core';
import { Auth } from '../src/auth.ts';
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
  const store = new Store(':memory:');
  store.createBusiness({ id: 'demo', name: 'Demo', adminAddress: 'ckt1qdemo', adminIdentity: 'operator', isPublic: true, now: 0 });
  store.setRegistry('demo', `0x${'11'.repeat(32)}`, `0x${'22'.repeat(32)}`);
  const source = { describe: () => 't', load: async () => TABLE };
  const engine = new Engine(store, fakeNode as unknown as FiberNode, (b) => (b.id === 'demo' ? source : null));
  await engine.start();
  await engine.stop();
  const server = startServer(engine, {
    port: 0,
    allowedOrigins: [],
    maxSale: 10_000_000_000n,
    auth: new Auth('x'.repeat(40)),
    registryFor: async () => null,
    ...extra,
  });
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, store, close: () => server.close() };
}

const json = { 'content-type': 'application/json' };
const post = (url: string, body: unknown, headers: Record<string, string> = json) => fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
const sigBody = (sig: ccc.Signature) => ({ signature: sig.signature, identity: sig.identity, signType: sig.signType });

async function signIn(base: string, privateKey: string) {
  const signer = new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), privateKey);
  const address = await signer.getRecommendedAddress();
  const { message } = (await (await post(`${base}/api/auth/challenge`, { address })).json()) as { message: string };
  const sig = await signer.signMessage(message);
  const r = await post(`${base}/api/auth/verify`, { address, message, signature: sigBody(sig) });
  return { status: r.status, body: (await r.json()) as { token?: string; error?: string }, address, message, sig };
}

test('a wallet signs in by signing a one-time challenge', async () => {
  const s = await serve();
  const ok = await signIn(s.base, `0x${'01'.repeat(32)}`);
  assert.equal(ok.status, 200);
  const me = await fetch(`${s.base}/api/me`, { headers: { authorization: `Bearer ${ok.body.token}` } });
  assert.equal(me.status, 200);
  assert.equal(((await me.json()) as { address: string }).address, ok.address);
  const replay = await post(`${s.base}/api/auth/verify`, { address: ok.address, message: ok.message, signature: sigBody(ok.sig) });
  assert.equal(replay.status, 401, 'a challenge can only be used once');
  s.close();
});

test('a signature over a different message is refused', async () => {
  const s = await serve();
  const signer = new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), `0x${'02'.repeat(32)}`);
  const address = await signer.getRecommendedAddress();
  const { message } = (await (await post(`${s.base}/api/auth/challenge`, { address })).json()) as { message: string };
  const sig = await signer.signMessage(`${message} tampered`);
  assert.equal((await post(`${s.base}/api/auth/verify`, { address, message, signature: sigBody(sig) })).status, 401);
  s.close();
});

test('only the creating wallet can run its business', async () => {
  const s = await serve();
  const alice = await signIn(s.base, `0x${'03'.repeat(32)}`);
  const bob = await signIn(s.base, `0x${'04'.repeat(32)}`);
  const auth = (t?: string) => ({ ...json, authorization: `Bearer ${t}` });
  const created = (await (await post(`${s.base}/api/businesses`, { name: 'Alice & Co' }, auth(alice.body.token))).json()) as { id: string };
  const reg = { typeArgs: `0x${'33'.repeat(32)}`, txHash: `0x${'44'.repeat(32)}` };
  assert.equal((await post(`${s.base}/api/businesses/${created.id}/registry`, reg, auth(bob.body.token))).status, 403);
  assert.equal((await post(`${s.base}/api/businesses/${created.id}/registry`, reg, json)).status, 401);
  assert.equal((await post(`${s.base}/api/businesses/${created.id}/registry`, reg, auth(alice.body.token))).status, 202);
  assert.equal((await post(`${s.base}/api/businesses/${created.id}/sales`, { amount: '1' }, auth(bob.body.token))).status, 403);
  s.close();
});

test('anyone can try the public demo business', async () => {
  const s = await serve();
  assert.equal((await post(`${s.base}/api/businesses/demo/sales`, { amount: '1' })).status, 201);
  assert.equal((await fetch(`${s.base}/api/businesses/demo/state`)).status, 200);
  s.close();
});

test('posts must be JSON, so plain cross-site form posts are refused', async () => {
  const s = await serve();
  const r = await fetch(`${s.base}/api/businesses/demo/sales`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{"amount":"1"}' });
  assert.equal(r.status, 415);
  s.close();
});

test('behind a proxy, the right-most forwarded address is the client for rate limits', async () => {
  const s = await serve({ trustProxy: true });
  const h = (spoof: string) => ({ ...json, 'x-forwarded-for': `${spoof}, 203.0.113.7` });
  const codes: number[] = [];
  for (let i = 0; i < 7; i++) codes.push((await post(`${s.base}/api/businesses/demo/sales`, { amount: '1' }, h(`10.0.0.${i}`))).status);
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 201, 429], 'spoofed left-most entries do not reset the limit');
  s.close();
});
