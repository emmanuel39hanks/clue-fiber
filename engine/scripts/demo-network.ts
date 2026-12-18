// Sets up and maintains the hosted testnet demo: one customer wallet, the business, and three owners,
// all Fiber nodes we run. Safe to run on every start: each step checks what already exists.
//
// 1. funds each node (and the registry admin) from the CKB testnet faucet when its balance is low;
// 2. connects the peers and opens the channels one at a time (parallel opens compete for the same coins);
// 3. creates the demo business's ownership registry on CKB if it does not exist, and saves its type ID
//    and transaction for the engine (DEMO_TYPE_ARGS_FILE);
// 4. every few minutes, moves test money from the owners back to the demo customer, so the demo never
//    runs dry. This is demo upkeep only: real owners keep what they are paid.
//
// env: DATA_DIR, ADMIN_KEY_FILE, OWNER_NAMES ("Ama,Tomas,Lin"), OWNER_SHARES ("5000,3000,2000"),
//      CKB_RPC (optional), FAUCET_URL (optional)
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { ccc } from '@ckb-ccc/core';
import { SHANNONS_PER_CKB, formatCkb } from '../src/amount.ts';
import { CkbRegistry, loadSigner, testnetClient, waitCommitted } from '../src/ckb.ts';
import { FiberNode } from '../src/fiber.ts';

type NodeSpec = { name: string; rpcPort: number; p2pPort: number };
const CUSTOMER: NodeSpec = { name: 'customer', rpcPort: 8227, p2pPort: 8228 };
const BUSINESS: NodeSpec = { name: 'business', rpcPort: 8237, p2pPort: 8238 };
const OWNER_NODES: NodeSpec[] = [
  { name: 'owner1', rpcPort: 8247, p2pPort: 8248 },
  { name: 'owner2', rpcPort: 8257, p2pPort: 8258 },
  { name: 'owner3', rpcPort: 8267, p2pPort: 8268 },
];

const CKB = SHANNONS_PER_CKB;
const CUSTOMER_CHANNEL = 5_000n * CKB;
const OWNER_CHANNEL = 2_500n * CKB;
const MIN_BALANCE = 6_000n * CKB;
const KEEP = CKB; // left behind when recycling; local_balance already excludes the 99 CKB channel reserve
const UPKEEP_MS = 120_000;

const DATA_DIR = process.env.DATA_DIR ?? './data';
const STATE_FILE = `${DATA_DIR}/demo-network.json`;
const TYPE_ARGS_FILE = process.env.DEMO_TYPE_ARGS_FILE ?? `${DATA_DIR}/demo-registry`;
const DEMO_BUSINESS_ID = 'demo';
const FAUCET = process.env.FAUCET_URL ?? 'https://faucet-new.nervos.org';

const log = (msg: string) => console.log(`[demo-network] ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const node = (s: NodeSpec) => new FiberNode(`http://127.0.0.1:${s.rpcPort}`, 30_000);

type State = { claims: Record<string, number> };
async function loadState(): Promise<State> {
  try {
    return JSON.parse(await readFile(STATE_FILE, 'utf8')) as State;
  } catch {
    return { claims: {} };
  }
}
async function saveState(s: State) {
  await writeFile(STATE_FILE, JSON.stringify(s, null, 2));
}

async function waitForRpc(spec: NodeSpec) {
  for (let i = 0; ; i++) {
    try {
      return await node(spec).pubkey();
    } catch {
      if (i % 10 === 0) log(`waiting for the ${spec.name} node...`);
      await sleep(2000);
    }
  }
}

async function fundingLock(spec: NodeSpec): Promise<ccc.Script> {
  const info = await node(spec).call<{ default_funding_lock_script: { code_hash: string; hash_type: ccc.HashTypeLike; args: string } }>('node_info');
  const s = info.default_funding_lock_script;
  return ccc.Script.from({ codeHash: s.code_hash, hashType: s.hash_type, args: s.args });
}

/** Claims faucet CKB for a lock when its balance is low, at most once a day per lock. */
async function ensureFunds(client: ccc.Client, state: State, label: string, lock: ccc.Script) {
  const balance = await client.getBalanceSingle(lock);
  if (balance >= MIN_BALANCE) return;
  const address = ccc.Address.fromScript(lock, client).toString();
  if (Date.now() - (state.claims[address] ?? 0) < 24 * 3600_000) {
    log(`${label} has ${formatCkb(balance)} CKB; already claimed from the faucet today`);
    return;
  }
  log(`${label} has ${formatCkb(balance)} CKB; claiming from the faucet`);
  const res = await fetch(`${FAUCET}/api/claims`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ asset: 'ckb', address, amount: 10000, request_id: randomUUID() }),
  });
  const claim = (await res.json()) as { id?: number };
  if (!claim.id) throw new Error(`faucet refused the claim for ${label}: ${JSON.stringify(claim)}`);
  state.claims[address] = Date.now();
  await saveState(state);
  for (let i = 0; i < 90; i++) {
    const s = (await (await fetch(`${FAUCET}/api/claims/${claim.id}`)).json()) as { status: string; rejection_reason?: string };
    if (s.status === 'confirmed') return log(`${label} funded`);
    if (s.status === 'rejected') throw new Error(`faucet rejected the claim for ${label}: ${s.rejection_reason}`);
    await sleep(5000);
  }
  throw new Error(`faucet claim for ${label} did not confirm in time`);
}

/** Open channels from `from` to the peer, excluding ones that are closing or closed. */
async function openChannels(from: NodeSpec, peer: string) {
  const r = await node(from).call<{ channels: { pubkey: string; state: { state_name: string }; local_balance: string }[] }>('list_channels', [{ pubkey: peer }]);
  return r.channels.filter((c) => c.pubkey === peer && !['Closed', 'ShuttingDown'].includes(c.state.state_name));
}

async function localBalanceTo(from: NodeSpec, peer: string) {
  const chans = await openChannels(from, peer);
  return chans.filter((c) => c.state.state_name === 'ChannelReady').reduce((sum, c) => sum + BigInt(c.local_balance), 0n);
}

/** Opens a channel from `from` to `to` unless one exists, and waits until it is ready. */
async function ensureChannel(from: NodeSpec, to: NodeSpec, amount: bigint) {
  const toKey = await node(to).pubkey();
  await node(from).call('connect_peer', [{ address: `/ip4/127.0.0.1/tcp/${to.p2pPort}` }]).catch(() => undefined);
  for (let attempt = 1; attempt <= 5; attempt++) {
    const existing = await openChannels(from, toKey);
    if (existing.some((c) => c.state.state_name === 'ChannelReady')) return;
    if (existing.length === 0) {
      log(`opening a ${formatCkb(amount)} CKB channel ${from.name} -> ${to.name} (attempt ${attempt})`);
      await sleep(3000); // give the peer connection a moment
      try {
        await node(from).call('open_channel', [{ pubkey: toKey, funding_amount: `0x${amount.toString(16)}`, public: false }]);
      } catch (e) {
        log(`open_channel failed: ${(e as Error).message}; retrying`);
        await sleep(20_000);
        continue;
      }
    }
    for (let i = 0; i < 60; i++) {
      await sleep(10_000);
      const now = await openChannels(from, toKey);
      if (now.some((c) => c.state.state_name === 'ChannelReady')) return log(`channel ${from.name} -> ${to.name} ready`);
      if (now.length === 0) break; // funding was aborted; open again
    }
  }
  throw new Error(`could not open a channel ${from.name} -> ${to.name}`);
}

/** Creates the registry cell on first run and records its type ID for the engine. */
async function ensureRegistry(signer: ccc.Signer, names: string[], shares: number[]) {
  if (existsSync(TYPE_ARGS_FILE)) return;
  const owners = await Promise.all(
    OWNER_NODES.map(async (spec, i) => ({
      id: names[i].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || `owner-${i + 1}`,
      name: names[i],
      pubkey: await node(spec).pubkey(),
      address: null,
      bps: shares[i],
    })),
  );
  log('creating the ownership registry on CKB');
  const { typeArgs, txHash } = await CkbRegistry.create(signer, DEMO_BUSINESS_ID, { version: 1, owners });
  await waitCommitted(signer.client, txHash);
  await writeFile(TYPE_ARGS_FILE, `${typeArgs} ${txHash}\n`);
  log(`ownership registry committed in ${txHash}`);
}

/** Moves owners' demo earnings back to the demo customer once the customer runs low. */
async function upkeep() {
  const businessKey = await node(BUSINESS).pubkey();
  const customerKey = await node(CUSTOMER).pubkey();
  const customerCanSpend = await localBalanceTo(CUSTOMER, businessKey);
  if (customerCanSpend > CUSTOMER_CHANNEL / 2n) return;
  log(`demo customer has ${formatCkb(customerCanSpend)} CKB left to spend; recycling test funds`);
  for (const spec of OWNER_NODES) {
    const canSend = await localBalanceTo(spec, businessKey);
    if (canSend > KEEP + CKB) await node(spec).keysend(businessKey, canSend - KEEP).catch((e) => log(`${spec.name} -> business: ${e.message}`));
  }
  await sleep(3000);
  const businessCanSend = await localBalanceTo(BUSINESS, customerKey);
  if (businessCanSend > KEEP + CKB) await node(BUSINESS).keysend(customerKey, businessCanSend - KEEP).catch((e) => log(`business -> customer: ${e.message}`));
}

async function main() {
  const names = (process.env.OWNER_NAMES ?? 'Ama,Tomas,Lin').split(',').map((s) => s.trim());
  const shares = (process.env.OWNER_SHARES ?? '5000,3000,2000').split(',').map(Number);
  if (names.length !== OWNER_NODES.length || shares.length !== OWNER_NODES.length) throw new Error(`need exactly ${OWNER_NODES.length} owner names and shares`);
  const keyFile = process.env.ADMIN_KEY_FILE;
  if (!keyFile) throw new Error('ADMIN_KEY_FILE is required');

  const client = testnetClient(process.env.CKB_RPC);
  const signer = await loadSigner(client, keyFile);
  const state = await loadState();

  for (const spec of [CUSTOMER, BUSINESS, ...OWNER_NODES]) await waitForRpc(spec);
  for (const spec of [CUSTOMER, BUSINESS, ...OWNER_NODES]) await ensureFunds(client, state, spec.name, await fundingLock(spec));
  await ensureFunds(client, state, 'registry admin', (await signer.getAddressObjSecp256k1()).script);

  await ensureChannel(CUSTOMER, BUSINESS, CUSTOMER_CHANNEL);
  for (const spec of OWNER_NODES) await ensureChannel(BUSINESS, spec, OWNER_CHANNEL);
  await ensureRegistry(signer, names, shares);
  log('demo network ready');

  for (;;) {
    await upkeep().catch((e) => log(`upkeep: ${(e as Error).message}`));
    await sleep(UPKEEP_MS);
  }
}

main().catch((e) => {
  console.error(`[demo-network] ${(e as Error).stack ?? (e as Error).message}`);
  process.exit(1);
});
