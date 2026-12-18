// Starts the split engine and its API. Configuration comes from environment variables (see README).
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ccc } from '@ckb-ccc/core';
import { parseCkb } from './amount.ts';
import { CkbOwnership, CkbRegistry, loadSigner, testnetClient } from './ckb.ts';
import { Engine, type OwnershipSource } from './engine.ts';
import { FiberNode } from './fiber.ts';
import { FileOwnership } from './ownership.ts';
import { startServer, type RegistryAccess } from './server.ts';
import { Store } from './store.ts';

const env = (k: string, d?: string) => {
  const v = process.env[k] ?? d;
  if (v === undefined) throw new Error(`missing environment variable ${k}`);
  return v;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const dbPath = env('CLUE_DB', './data/clue.db');
mkdirSync(dirname(dbPath), { recursive: true });
const store = new Store(dbPath);
const business = new FiberNode(env('BUSINESS_RPC', 'http://127.0.0.1:8237'));

// The business node may still be starting (in the hosted container they start together).
let businessPubkey = '';
for (let i = 0; !businessPubkey; i++) {
  try {
    businessPubkey = await business.pubkey();
  } catch (e) {
    if (i % 15 === 0) console.log(`[engine] waiting for the business node: ${(e as Error).message}`);
    await sleep(2000);
  }
}

// OWNERSHIP_SOURCE=ckb (default) reads the registry cell on CKB; =file reads OWNERSHIP_FILE for local development.
let ownership: OwnershipSource;
let registry: RegistryAccess | undefined;
if (env('OWNERSHIP_SOURCE', 'ckb') === 'file') {
  ownership = new FileOwnership(env('OWNERSHIP_FILE', './ownership.json'));
} else {
  // Reads use their own client: the signing client caches its own unconfirmed transactions,
  // and the engine must only ever see committed tables.
  const reader = testnetClient(process.env.CKB_RPC);
  const writer = testnetClient(process.env.CKB_RPC);
  const keyFile = process.env.ADMIN_KEY_FILE;
  const signer = keyFile ? await loadSigner(writer, keyFile) : undefined;
  const address = process.env.REGISTRY_ADDRESS ?? (signer ? await signer.getRecommendedAddress() : undefined);
  if (!address) throw new Error('set REGISTRY_ADDRESS (or ADMIN_KEY_FILE) to read the ownership table from CKB');
  const adminLock = (await ccc.Address.fromString(address, reader)).script;
  // The registry's type ID is pinned by REGISTRY_TYPE_ARGS, or read from a file the demo setup writes.
  const typeArgsFile = env('REGISTRY_TYPE_ARGS_FILE', join(dirname(dbPath), 'registry-type-args'));
  const resolveTypeArgs = () => process.env.REGISTRY_TYPE_ARGS || (existsSync(typeArgsFile) ? readFileSync(typeArgsFile, 'utf8').trim() : '');
  const source = new CkbOwnership(async () => {
    const args = resolveTypeArgs();
    return args ? new CkbRegistry(reader, args, adminLock, businessPubkey) : null;
  });
  ownership = source;
  registry = {
    current: () => source.current(),
    publish: signer
      ? async (table) => {
          const args = resolveTypeArgs();
          if (!args) throw new Error('no ownership registry is configured yet');
          return new CkbRegistry(writer, args, adminLock, businessPubkey).publish(signer, table);
        }
      : undefined,
  };
}

const engine = new Engine(store, business, ownership);
let lastLogged = '';
engine.on('error_state', (msg: string) => {
  if (msg === lastLogged) return; // the same error repeats every poll; log it once
  lastLogged = msg;
  console.error(`[engine] ${msg}`);
});
engine.on('change', (ev) => console.log(`[engine] ${JSON.stringify(ev)}`));
await engine.start();

const host = env('HOST', '127.0.0.1');
const port = Number(env('PORT', '8787'));
const demoCustomerUrl = process.env.DEMO_CUSTOMER_RPC;
const server = startServer(engine, {
  port,
  host,
  allowedOrigins: env('ALLOWED_ORIGINS', 'http://localhost:3000,http://localhost:3010').split(',').map((s) => s.trim()),
  maxSale: parseCkb(env('MAX_SALE_CKB', '100')),
  trustProxy: env('TRUST_PROXY', 'false') === 'true',
  adminToken: process.env.ADMIN_TOKEN || undefined,
  demoCustomer: demoCustomerUrl ? new FiberNode(demoCustomerUrl) : undefined,
  registry,
});
console.log(`[api] listening on ${host}:${port}`);
if (!process.env.ADMIN_TOKEN) console.log('[api] ADMIN_TOKEN is not set: publishing a split and retrying shares are disabled');

// Finish the current poll before exiting, so a deploy does not leave sends half-recorded.
let stopping = false;
for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    if (stopping) return;
    stopping = true;
    server.close();
    await Promise.race([engine.stop(), sleep(15_000)]);
    process.exit(0);
  });
}
