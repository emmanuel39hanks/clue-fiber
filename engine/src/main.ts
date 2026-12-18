// Starts the split engine and its API. Configuration comes from environment variables (see README).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { ccc } from '@ckb-ccc/core';
import { parseCkb } from './amount.ts';
import { Auth } from './auth.ts';
import { CkbOwnership, CkbRegistry, loadSigner, testnetClient } from './ckb.ts';
import { Engine, type OwnershipSource } from './engine.ts';
import { FiberNode } from './fiber.ts';
import { startServer } from './server.ts';
import { Store, type BusinessRow } from './store.ts';

const env = (k: string, d?: string) => {
  const v = process.env[k] ?? d;
  if (v === undefined) throw new Error(`missing environment variable ${k}`);
  return v;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const dbPath = env('CLUE_DB', './data/clue.db');
const dataDir = dirname(dbPath);
mkdirSync(dataDir, { recursive: true });
const store = new Store(dbPath);
const node = new FiberNode(env('FIBER_RPC', process.env.BUSINESS_RPC ?? 'http://127.0.0.1:8237'));

// The node may still be starting (in the hosted container they start together).
for (let i = 0; ; i++) {
  try {
    await node.pubkey();
    break;
  } catch (e) {
    if (i % 15 === 0) console.log(`[engine] waiting for the Fiber node: ${(e as Error).message}`);
    await sleep(2000);
  }
}

// Session tokens are signed with a secret kept in the data directory, so sign-ins survive restarts.
const secretFile = join(dataDir, 'session-secret');
if (!process.env.SESSION_SECRET && !existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString('hex'), { mode: 0o600 });
const auth = new Auth(process.env.SESSION_SECRET ?? readFileSync(secretFile, 'utf8').trim());

// Registries are read with their own CKB client, so the engine never sees unconfirmed transactions.
const reader = testnetClient(process.env.CKB_RPC);
const registries = new Map<string, CkbRegistry>();
async function registryFor(b: BusinessRow): Promise<CkbRegistry | null> {
  if (!b.registry_type_args) return null;
  const key = `${b.id}:${b.registry_type_args}`;
  let reg = registries.get(key);
  if (!reg) {
    const adminLock = (await ccc.Address.fromString(b.admin_address, reader)).script;
    reg = new CkbRegistry(reader, b.registry_type_args, adminLock, b.id);
    registries.set(key, reg);
  }
  return reg;
}
const sources = new Map<string, OwnershipSource>();
function sourceFor(b: BusinessRow): OwnershipSource | null {
  if (!b.registry_type_args) return null;
  const key = `${b.id}:${b.registry_type_args}`;
  let src = sources.get(key);
  if (!src) {
    let inner: CkbOwnership | null = null;
    src = {
      describe: () => inner?.describe() ?? 'ckb:not-read',
      load: async () => {
        inner ??= new CkbOwnership((await registryFor(b))!);
        return inner.load();
      },
    };
    sources.set(key, src);
  }
  return src;
}

// The public demo business, run by the operator: created on first start, its registry linked once the
// demo setup has published it.
const demoKeyFile = process.env.DEMO_ADMIN_KEY_FILE;
const demoTypeArgsFile = process.env.DEMO_TYPE_ARGS_FILE;
async function ensureDemoBusiness() {
  if (!demoKeyFile || !demoTypeArgsFile) return;
  if (!store.business('demo')) {
    const signer = await loadSigner(reader, demoKeyFile);
    store.createBusiness({ id: 'demo', name: env('DEMO_BUSINESS_NAME', 'Corner Café'), adminAddress: await signer.getRecommendedAddress(), adminIdentity: 'operator', isPublic: true, now: Date.now() });
  }
  const demo = store.business('demo')!;
  if (!demo.registry_type_args && existsSync(demoTypeArgsFile)) {
    const [typeArgs, txHash] = readFileSync(demoTypeArgsFile, 'utf8').trim().split(/\s+/);
    store.setRegistry('demo', typeArgs, txHash ?? '');
  }
}
await ensureDemoBusiness();
setInterval(() => void ensureDemoBusiness().catch((e) => console.error(`[engine] demo business: ${e.message}`)), 30_000);

const engine = new Engine(store, node, sourceFor);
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
  auth,
  adminToken: process.env.ADMIN_TOKEN || undefined,
  demoCustomer: demoCustomerUrl ? new FiberNode(demoCustomerUrl) : undefined,
  registryFor,
});
console.log(`[api] listening on ${host}:${port}`);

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
