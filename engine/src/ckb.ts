// The ownership table recorded as a cell on CKB, so every owner can check it on chain.
//
// Each business's registry is a single cell with a Type ID type script, locked by the wallet of the person
// who created the business. Its data is UTF-8 JSON:
//   {"app":"clue","schema":1,"business":"<business id>","version":N,
//    "owners":[{"id","name","pubkey"|null,"address"|null,"bps"}]}
// The Type ID script lets exactly one live cell carry a given type ID, and a new one can only be created
// by consuming the current one, which needs the admin wallet's signature. Readers pin the type ID, so cells
// that anyone else creates (even under the admin lock) are ignored. Each update keeps the type ID and
// raises the version; the chain keeps the full history.
import { readFile } from 'node:fs/promises';
import { ccc } from '@ckb-ccc/core';
import type { OwnershipSource } from './engine.ts';
import { validateTable, type OwnershipTable } from './split.ts';

export type RegistryRecord = OwnershipTable & { business: string };

const APP = 'clue';
const SCHEMA = 1;
const PLACEHOLDER_ARGS = `0x${'00'.repeat(32)}`;

export function encodeRecord(r: RegistryRecord): string {
  return JSON.stringify({ app: APP, schema: SCHEMA, business: r.business, version: r.version, owners: r.owners });
}

export function decodeRecord(data: string): RegistryRecord | null {
  let v: unknown;
  try {
    v = JSON.parse(data);
  } catch {
    return null;
  }
  const o = v as Partial<RegistryRecord & { app: string; schema: number }>;
  if (o.app !== APP || o.schema !== SCHEMA || typeof o.business !== 'string' || typeof o.version !== 'number' || !Array.isArray(o.owners)) return null;
  const owners = o.owners.map((x) => ({ id: x.id, name: x.name, pubkey: x.pubkey ?? null, address: x.address ?? null, bps: x.bps }));
  const table = { version: o.version, owners };
  if (validateTable(table).length) return null;
  return { ...table, business: o.business };
}

/** Reads a private key file; accepts the key with or without a 0x prefix. */
export async function loadSigner(client: ccc.Client, keyFile: string): Promise<ccc.SignerCkbPrivateKey> {
  const key = (await readFile(keyFile, 'utf8')).trim();
  return new ccc.SignerCkbPrivateKey(client, key.startsWith('0x') ? key : `0x${key}`);
}

export function testnetClient(url?: string): ccc.Client {
  return new ccc.ClientPublicTestnet(url ? { url } : undefined);
}

export async function typeIdScript(client: ccc.Client, args: string): Promise<ccc.Script> {
  return ccc.Script.fromKnownScript(client, ccc.KnownScript.TypeId, args);
}

export type RegistryCell = { record: RegistryRecord; cell: ccc.Cell; outPoint: string; txHash: string };

export class CkbRegistry {
  readonly client: ccc.Client;
  readonly typeArgs: string;
  readonly adminLock: ccc.Script;
  /** The business ID the record must name. */
  readonly business: string;

  constructor(client: ccc.Client, typeArgs: string, adminLock: ccc.Script, businessId: string) {
    this.client = client;
    this.typeArgs = typeArgs;
    this.adminLock = adminLock;
    this.business = businessId;
  }

  /**
   * The live registry cell, or null if it does not exist yet. Only accepts a cell whose creating
   * transaction is committed, that is locked by the admin lock and that holds a valid record for this business.
   */
  async current(): Promise<RegistryCell | null> {
    const type = await typeIdScript(this.client, this.typeArgs);
    const cell = await this.client.findSingletonCellByType(type, true);
    if (!cell) return null;
    if (!cell.cellOutput.lock.eq(this.adminLock)) throw new Error('registry cell is not locked by the admin lock');
    const status = (await this.client.getTransaction(cell.outPoint.txHash))?.status;
    if (status !== 'committed') throw new Error(`registry transaction is ${status ?? 'unknown'}, not committed yet`);
    const record = decodeRecord(ccc.bytesTo(cell.outputData, 'utf8'));
    if (!record) throw new Error('registry cell data is not a valid ownership record');
    if (record.business !== this.business) throw new Error('registry cell is for a different business');
    const txHash = cell.outPoint.txHash;
    return { record, cell, outPoint: `${txHash}:${Number(cell.outPoint.index)}`, txHash };
  }

  /** Creates the first registry cell. Returns the new type ID args and the transaction hash. */
  static async create(signer: ccc.Signer, businessId: string, table: OwnershipTable): Promise<{ typeArgs: string; txHash: string }> {
    assertValid(table);
    const client = signer.client;
    const lock = (await signer.getAddressObjSecp256k1()).script;
    const data = ccc.bytesFrom(encodeRecord({ ...table, business: businessId }), 'utf8');
    const tx = ccc.Transaction.from({ outputs: [{ lock, type: await typeIdScript(client, PLACEHOLDER_ARGS) }], outputsData: [data] });
    await tx.completeInputsByCapacity(signer);
    await tx.completeFeeBy(signer, 1000);
    // Type ID args are derived from the first input; replacing same-length args keeps the fee valid.
    const typeArgs = ccc.hashTypeId(tx.inputs[0], 0);
    tx.outputs[0].type = await typeIdScript(client, typeArgs);
    const txHash = await signer.sendTransaction(tx);
    return { typeArgs, txHash };
  }

  /** Replaces the registry cell with the next version. Returns the transaction hash. */
  async publish(signer: ccc.Signer, table: OwnershipTable): Promise<string> {
    assertValid(table);
    const current = await this.current();
    if (!current) throw new Error('the registry cell does not exist; create it first');
    if (table.version <= current.record.version) {
      throw new Error(`version ${table.version} must be higher than the published version ${current.record.version}`);
    }
    const data = ccc.bytesFrom(encodeRecord({ ...table, business: this.business }), 'utf8');
    const tx = ccc.Transaction.from({
      inputs: [{ previousOutput: current.cell.outPoint }],
      outputs: [{ lock: this.adminLock, type: current.cell.cellOutput.type }],
      outputsData: [data],
    });
    await tx.completeInputsByCapacity(signer);
    await tx.completeFeeBy(signer, 1000);
    return signer.sendTransaction(tx);
  }
}

function assertValid(table: OwnershipTable) {
  const errors = validateTable(table);
  if (errors.length) throw new Error(`invalid ownership table: ${errors.join('; ')}`);
}

/** Polls until a transaction is committed. */
export async function waitCommitted(client: ccc.Client, txHash: string, timeoutMs = 180_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const status = (await client.getTransaction(txHash))?.status;
    if (status === 'committed') return;
    if (status === 'rejected') throw new Error(`transaction ${txHash} was rejected`);
    if (Date.now() > deadline) throw new Error(`transaction ${txHash} not committed in time (last status: ${status ?? 'unknown'})`);
    await new Promise((r) => setTimeout(r, 3000));
  }
}

/** Ownership source that reads a business's live registry cell. */
export class CkbOwnership implements OwnershipSource {
  readonly registry: CkbRegistry;
  private last = 'ckb:not-read';

  constructor(registry: CkbRegistry) {
    this.registry = registry;
  }

  describe() {
    return this.last;
  }

  async load(): Promise<OwnershipTable> {
    const cur = await this.registry.current();
    if (!cur) throw new Error('the ownership registry cell was not found on CKB (it may not be committed yet)');
    this.last = `ckb:${cur.outPoint}`;
    return { version: cur.record.version, owners: cur.record.owners };
  }
}
