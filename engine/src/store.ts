// SQLite record of every business, sale, owner's share, and ownership table version.
import { DatabaseSync } from 'node:sqlite';
import type { OwnershipTable, Share } from './split.ts';

export type BusinessStatus = 'draft' | 'pending' | 'active';
export type SaleStatus = 'open' | 'paid' | 'expired' | 'cancelled';
/**
 * held     - the owner has no Fiber node yet; the share waits on the business's node until they add one
 * pending  - waiting to be sent (or to be retried)
 * sending  - about to call the node; if the engine stops here we cannot know whether it went out
 * inflight - the node accepted the payment and is routing it
 * success  - the owner has the money
 * failed   - gave up after the retry limit; money stays with the business
 * unknown  - the engine stopped or lost the node mid-send; needs a manual check before any retry
 */
export type ShareStatus = 'held' | 'pending' | 'sending' | 'inflight' | 'success' | 'failed' | 'unknown';

export type BusinessRow = {
  id: string;
  name: string;
  /** CKB address of the wallet that created the business and signs its split. */
  admin_address: string;
  /** Wallet identity verified at sign-in; only this identity can run the business. */
  admin_identity: string;
  registry_type_args: string | null;
  registry_tx_hash: string | null;
  status: BusinessStatus;
  is_public: number;
  created_at: number;
};

export type SaleRow = {
  id: number;
  business_id: string;
  payment_hash: string;
  invoice: string;
  amount: string;
  description: string;
  status: SaleStatus;
  table_version: number | null;
  created_at: number;
  expires_at: number;
  paid_at: number | null;
};

export type ShareRow = {
  id: number;
  sale_id: number;
  business_id: string;
  owner_id: string;
  owner_name: string;
  owner_pubkey: string | null;
  bps: number;
  amount: string;
  status: ShareStatus;
  payment_hash: string | null;
  attempts: number;
  next_attempt_at: number;
  error: string | null;
  updated_at: number;
  settled_at: number | null;
};

export type StoredTable = OwnershipTable & { source: string; created_at: number };

export class Store {
  readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS businesses (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        admin_address TEXT NOT NULL,
        admin_identity TEXT NOT NULL,
        registry_type_args TEXT,
        registry_tx_hash TEXT,
        status TEXT NOT NULL,
        is_public INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ownership_tables (
        business_id TEXT NOT NULL REFERENCES businesses(id),
        version INTEGER NOT NULL,
        table_json TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (business_id, version)
      );
      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY,
        business_id TEXT NOT NULL REFERENCES businesses(id),
        payment_hash TEXT NOT NULL UNIQUE,
        invoice TEXT NOT NULL,
        amount TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL,
        table_version INTEGER,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        paid_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS shares (
        id INTEGER PRIMARY KEY,
        sale_id INTEGER NOT NULL REFERENCES sales(id),
        business_id TEXT NOT NULL REFERENCES businesses(id),
        owner_id TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        owner_pubkey TEXT,
        bps INTEGER NOT NULL,
        amount TEXT NOT NULL,
        status TEXT NOT NULL,
        payment_hash TEXT,
        attempts INTEGER NOT NULL DEFAULT 0,
        next_attempt_at INTEGER NOT NULL DEFAULT 0,
        error TEXT,
        updated_at INTEGER NOT NULL,
        settled_at INTEGER,
        UNIQUE (sale_id, owner_id)
      );
      CREATE INDEX IF NOT EXISTS shares_status ON shares(status);
      CREATE INDEX IF NOT EXISTS shares_business ON shares(business_id, owner_id);
      CREATE INDEX IF NOT EXISTS sales_status ON sales(status);
      CREATE INDEX IF NOT EXISTS sales_business ON sales(business_id, id);
      CREATE INDEX IF NOT EXISTS businesses_admin ON businesses(admin_identity);
    `);
  }

  tx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  // --- businesses ---

  createBusiness(b: { id: string; name: string; adminAddress: string; adminIdentity: string; isPublic?: boolean; now: number }): BusinessRow {
    this.db
      .prepare("INSERT INTO businesses (id, name, admin_address, admin_identity, status, is_public, created_at) VALUES (?, ?, ?, ?, 'draft', ?, ?)")
      .run(b.id, b.name, b.adminAddress, b.adminIdentity, b.isPublic ? 1 : 0, b.now);
    return this.business(b.id)!;
  }

  business(id: string): BusinessRow | undefined {
    return this.db.prepare('SELECT * FROM businesses WHERE id = ?').get(id) as BusinessRow | undefined;
  }

  businessesFor(identity: string): BusinessRow[] {
    return this.db.prepare('SELECT * FROM businesses WHERE admin_identity = ? ORDER BY created_at').all(identity) as BusinessRow[];
  }

  /** Businesses whose registry is known (pending or active): the engine reads their tables. */
  registeredBusinesses(): BusinessRow[] {
    return this.db.prepare("SELECT * FROM businesses WHERE registry_type_args IS NOT NULL ORDER BY created_at").all() as BusinessRow[];
  }

  setRegistry(id: string, typeArgs: string, txHash: string) {
    this.db.prepare("UPDATE businesses SET registry_type_args = ?, registry_tx_hash = ?, status = CASE WHEN status = 'active' THEN 'active' ELSE 'pending' END WHERE id = ?").run(typeArgs, txHash, id);
  }

  setBusinessStatus(id: string, status: BusinessStatus) {
    this.db.prepare('UPDATE businesses SET status = ? WHERE id = ?').run(status, id);
  }

  // --- ownership tables ---

  latestTable(businessId: string): StoredTable | null {
    const row = this.db.prepare('SELECT * FROM ownership_tables WHERE business_id = ? ORDER BY version DESC LIMIT 1').get(businessId) as
      | { version: number; table_json: string; source: string; created_at: number }
      | undefined;
    if (!row) return null;
    return { ...(JSON.parse(row.table_json) as OwnershipTable), version: row.version, source: row.source, created_at: row.created_at };
  }

  tableHistory(businessId: string) {
    return (
      this.db.prepare('SELECT version, table_json, source, created_at FROM ownership_tables WHERE business_id = ? ORDER BY version DESC').all(businessId) as {
        version: number;
        table_json: string;
        source: string;
        created_at: number;
      }[]
    ).map((r) => ({ version: r.version, owners: (JSON.parse(r.table_json) as OwnershipTable).owners, source: r.source, created_at: r.created_at }));
  }

  /** Saves the table if it is new. Returns true when a new version was saved. */
  saveTable(businessId: string, table: OwnershipTable, source: string, now: number): boolean {
    const latest = this.latestTable(businessId);
    const json = JSON.stringify({ version: table.version, owners: table.owners });
    if (latest && latest.version === table.version) {
      const same = JSON.stringify({ version: latest.version, owners: latest.owners }) === json;
      if (!same) throw new Error(`ownership table version ${table.version} changed content; publish a new version instead`);
      if (latest.source !== source) this.db.prepare('UPDATE ownership_tables SET source = ? WHERE business_id = ? AND version = ?').run(source, businessId, table.version);
      return false;
    }
    if (latest && table.version < latest.version) throw new Error(`ownership table version ${table.version} is older than ${latest.version}`);
    this.db.prepare('INSERT INTO ownership_tables (business_id, version, table_json, source, created_at) VALUES (?, ?, ?, ?, ?)').run(businessId, table.version, json, source, now);
    return true;
  }

  // --- sales ---

  insertSale(s: { businessId: string; paymentHash: string; invoice: string; amount: bigint; description: string; now: number; expiresAt: number }): SaleRow {
    this.db
      .prepare('INSERT INTO sales (business_id, payment_hash, invoice, amount, description, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(s.businessId, s.paymentHash, s.invoice, s.amount.toString(), s.description, 'open', s.now, s.expiresAt);
    return this.saleByHash(s.paymentHash)!;
  }

  saleByHash(hash: string): SaleRow | undefined {
    return this.db.prepare('SELECT * FROM sales WHERE payment_hash = ?').get(hash) as SaleRow | undefined;
  }

  sale(id: number): SaleRow | undefined {
    return this.db.prepare('SELECT * FROM sales WHERE id = ?').get(id) as SaleRow | undefined;
  }

  openSales(): SaleRow[] {
    return this.db.prepare("SELECT * FROM sales WHERE status = 'open' ORDER BY id").all() as SaleRow[];
  }

  setSaleStatus(id: number, status: SaleStatus) {
    this.db.prepare('UPDATE sales SET status = ? WHERE id = ?').run(status, id);
  }

  /**
   * Marks a sale paid and creates its shares in one transaction. Safe to call twice.
   * Owners without a Fiber node key get a 'held' share.
   */
  markPaidAndSplit(sale: SaleRow, table: OwnershipTable, shares: Share[], now: number) {
    this.tx(() => {
      const res = this.db.prepare("UPDATE sales SET status = 'paid', paid_at = ?, table_version = ? WHERE id = ? AND status = 'open'").run(now, table.version, sale.id);
      if (res.changes === 0) return;
      const ins = this.db.prepare(
        'INSERT OR IGNORE INTO shares (sale_id, business_id, owner_id, owner_name, owner_pubkey, bps, amount, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      );
      for (const s of shares) {
        const o = table.owners.find((x) => x.id === s.ownerId)!;
        ins.run(sale.id, sale.business_id, o.id, o.name, o.pubkey, o.bps, s.amount.toString(), o.pubkey ? 'pending' : 'held', now);
      }
    });
  }

  recentSales(businessId: string, limit: number): SaleRow[] {
    return this.db.prepare('SELECT * FROM sales WHERE business_id = ? ORDER BY id DESC LIMIT ?').all(businessId, limit) as SaleRow[];
  }

  // --- shares ---

  sharesForSale(saleId: number): ShareRow[] {
    return this.db.prepare('SELECT * FROM shares WHERE sale_id = ? ORDER BY bps DESC, id').all(saleId) as ShareRow[];
  }

  shareById(id: number): ShareRow | undefined {
    return this.db.prepare('SELECT * FROM shares WHERE id = ?').get(id) as ShareRow | undefined;
  }

  dueShares(now: number): ShareRow[] {
    return this.db.prepare("SELECT * FROM shares WHERE status = 'pending' AND next_attempt_at <= ? ORDER BY id").all(now) as ShareRow[];
  }

  inflightShares(): ShareRow[] {
    return this.db.prepare("SELECT * FROM shares WHERE status = 'inflight' ORDER BY id").all() as ShareRow[];
  }

  /** Releases an owner's held shares to their (new) Fiber node key. Returns how many were released. */
  releaseHeld(businessId: string, ownerId: string, pubkey: string, now: number): number {
    return Number(
      this.db
        .prepare("UPDATE shares SET status = 'pending', owner_pubkey = ?, next_attempt_at = 0, updated_at = ? WHERE business_id = ? AND owner_id = ? AND status = 'held'")
        .run(pubkey, now, businessId, ownerId).changes,
    );
  }

  /** Claims a pending share for sending. Returns false if another worker already took it. */
  claimShare(id: number, now: number): boolean {
    return this.db.prepare("UPDATE shares SET status = 'sending', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'pending'").run(now, id).changes === 1;
  }

  updateShare(id: number, fields: Partial<Pick<ShareRow, 'status' | 'payment_hash' | 'error' | 'next_attempt_at' | 'settled_at'>>, now: number) {
    const keys = Object.keys(fields) as (keyof typeof fields)[];
    const sql = `UPDATE shares SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`;
    this.db.prepare(sql).run(...keys.map((k) => fields[k] ?? null), now, id);
  }

  /** Puts a failed or unknown share back in the queue with a fresh attempt count. */
  requeueShare(id: number, now: number) {
    this.db.prepare("UPDATE shares SET status = 'pending', attempts = 0, error = NULL, next_attempt_at = 0, updated_at = ? WHERE id = ? AND status IN ('failed','unknown')").run(now, id);
  }

  /** Shares left in 'sending' by a stopped engine: we cannot know if they went out. */
  quarantineInterruptedSends(now: number): number {
    return Number(
      this.db
        .prepare("UPDATE shares SET status = 'unknown', error = 'engine stopped while sending; check the node before retrying', updated_at = ? WHERE status = 'sending'")
        .run(now).changes,
    );
  }

  totalsByOwner(businessId: string) {
    const stmt = this.db.prepare(
      `SELECT owner_id, owner_name,
              SUM(CASE WHEN status = 'success' THEN CAST(amount AS INTEGER) ELSE 0 END) AS paid,
              SUM(CASE WHEN status IN ('pending','sending','inflight') THEN CAST(amount AS INTEGER) ELSE 0 END) AS on_the_way,
              SUM(CASE WHEN status = 'held' THEN CAST(amount AS INTEGER) ELSE 0 END) AS held,
              SUM(CASE WHEN status IN ('failed','unknown') THEN CAST(amount AS INTEGER) ELSE 0 END) AS needs_attention,
              COUNT(*) AS shares
         FROM shares WHERE business_id = ? GROUP BY owner_id ORDER BY paid DESC`,
    );
    stmt.setReadBigInts(true);
    return stmt.all(businessId) as { owner_id: string; owner_name: string; paid: bigint; on_the_way: bigint; held: bigint; needs_attention: bigint; shares: bigint }[];
  }
}
