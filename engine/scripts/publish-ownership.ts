// Creates or updates the ownership registry on CKB testnet.
//
//   node scripts/publish-ownership.ts <table.json>
//
// env: ADMIN_KEY_FILE (private key file, never printed), BUSINESS_RPC, CKB_RPC (optional),
//      REGISTRY_TYPE_ARGS (omit to create a new registry; the new type ID args are printed)
import { readFile } from 'node:fs/promises';
import { CkbRegistry, loadSigner, testnetClient, waitCommitted } from '../src/ckb.ts';
import { FiberNode } from '../src/fiber.ts';
import type { OwnershipTable } from '../src/split.ts';

const file = process.argv[2];
const keyFile = process.env.ADMIN_KEY_FILE;
if (!file || !keyFile) throw new Error('usage: ADMIN_KEY_FILE=<key file> node scripts/publish-ownership.ts <table.json>');

const table = JSON.parse(await readFile(file, 'utf8')) as OwnershipTable;
const client = testnetClient(process.env.CKB_RPC);
const signer = await loadSigner(client, keyFile);
const business = await new FiberNode(process.env.BUSINESS_RPC ?? 'http://127.0.0.1:8237').pubkey();
console.log(`admin address: ${await signer.getRecommendedAddress()}`);

let txHash: string;
const typeArgs = process.env.REGISTRY_TYPE_ARGS;
if (typeArgs) {
  const registry = new CkbRegistry(client, typeArgs, (await signer.getAddressObjSecp256k1()).script, business);
  txHash = await registry.publish(signer, table);
} else {
  const created = await CkbRegistry.create(signer, business, table);
  txHash = created.txHash;
  console.log(`registry type ID args: ${created.typeArgs}`);
}
console.log(`sent ${txHash}, waiting for it to be committed...`);
await waitCommitted(client, txHash);
console.log(`committed: https://testnet.explorer.nervos.org/transaction/${txHash}`);
process.exit(0);
