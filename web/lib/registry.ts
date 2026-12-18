// Builds the ownership registry transactions in the browser, signed by the business admin's own wallet.
//
// The registry is one cell with a Type ID type script, locked by the admin's address. Its data is UTF-8 JSON:
//   {"app":"clue","schema":1,"business":"<business id>","version":N,"owners":[{id,name,address,pubkey,bps}]}
// Creating it derives the type ID from the first input; each new version consumes the current cell and
// creates the next one with the same lock and type, so only the admin can change it and the chain keeps
// the history. The engine pins the type ID and reads only committed cells.
import { ccc } from "@ckb-ccc/connector-react";
import type { Owner } from "./engine";

export type RegistryOwner = { id: string; name: string; address: string | null; pubkey: string | null; bps: number };

const PLACEHOLDER_ARGS = `0x${"00".repeat(32)}`;

export function encodeRecord(businessId: string, version: number, owners: RegistryOwner[]): string {
  return JSON.stringify({ app: "clue", schema: 1, business: businessId, version, owners });
}

export const toRegistryOwners = (owners: Owner[]): RegistryOwner[] =>
  owners.map((o) => ({ id: o.id, name: o.name, address: o.address ?? null, pubkey: o.pubkey ?? null, bps: o.bps }));

const typeId = (client: ccc.Client, args: string) => ccc.Script.fromKnownScript(client, ccc.KnownScript.TypeId, args);

/** Creates version 1 of the registry. Returns the type ID args and the transaction hash. */
export async function createRegistry(signer: ccc.Signer, businessId: string, owners: RegistryOwner[]): Promise<{ typeArgs: string; txHash: string }> {
  const client = signer.client;
  const lock = (await signer.getRecommendedAddressObj()).script;
  const data = ccc.bytesFrom(encodeRecord(businessId, 1, owners), "utf8");
  const tx = ccc.Transaction.from({ outputs: [{ lock, type: await typeId(client, PLACEHOLDER_ARGS) }], outputsData: [data] });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  // Type ID args come from the first input; replacing same-length args keeps the fee valid.
  const typeArgs = ccc.hashTypeId(tx.inputs[0]!, 0);
  tx.outputs[0]!.type = await typeId(client, typeArgs);
  const txHash = await signer.sendTransaction(tx);
  return { typeArgs, txHash };
}

/** Publishes the next version, consuming the current registry cell. Returns the transaction hash. */
export async function publishRegistry(
  signer: ccc.Signer,
  businessId: string,
  current: { typeArgs: string; outPoint: { txHash: string; index: number | string }; version: number },
  owners: RegistryOwner[],
): Promise<string> {
  const client = signer.client;
  const lock = (await signer.getRecommendedAddressObj()).script;
  const data = ccc.bytesFrom(encodeRecord(businessId, current.version + 1, owners), "utf8");
  const tx = ccc.Transaction.from({
    inputs: [{ previousOutput: { txHash: current.outPoint.txHash, index: current.outPoint.index } }],
    outputs: [{ lock, type: await typeId(client, current.typeArgs) }],
    outputsData: [data],
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  return signer.sendTransaction(tx);
}

/** True when an error from building a transaction means the wallet lacks CKB. */
export const isCapacityError = (e: unknown) => /capacity|insufficient|not enough/i.test(e instanceof Error ? e.message : String(e));
