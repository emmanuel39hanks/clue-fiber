// SQLite record of every sale, every owner's share of it, and every ownership table used.
import { DatabaseSync } from 'node:sqlite';
import type { OwnershipTable, Share } from './split.ts';

export type SaleStatus = 'open' | 'paid' | 'expired' | 'cancelled';
/**
 * pending  - waiting to be sent (or to be retried)
 * sending  - about to call the node; if the engine stops here we cannot know whether it went out
 * inflight - the node accepted the payment and is routing it
 * success  - the owner has the money
 * failed   - gave up after the retry limit; money stays with the business
 * unknown  - the engine stopped or lost the node mid-send; needs a manual check before any retry
 */
export type ShareStatus = 'pending' | 'sending' | 'inflight' | 'success' | 'failed' | 'unknown';

export type SaleRow = {
  id: number;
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
  owner_id: string;
  owner_name: string;
  owner_pubkey: string;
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

export class Store {
  readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS ownership_tables (
        version INTEGER PRIMARY KEY,
        table_json TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY,
        payment_hash TEXT NOT NULL UNIQUE,
        invoice TEXT NOT NULL,
        amount TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL,
        table_version INTEGER REFERENCES ownership_tables(version),
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        paid_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS shares (
        id INTEGER PRIMARY KEY,
        sale_id INTEGER NOT NULL REFERENCES sales(id),
        owner_id TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        owner_pubkey TEXT NOT NULL,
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
      CREATE INDEX IF NOT EXISTS sales_status ON sales(status);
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

  // --- ownership tables ---

  latestTable(): (OwnershipTable & { source: string; created_at: number }) | null {
    const row = this.db.prepare('SELECT * FROM ownership_tables ORDER BY version DESC LIMIT 1').get() as
      | { version: number; table_json: string; source: string; created_at: number }
      | undefined;
    if (!row) return null;
    return { ...(JSON.parse(row.table_json) as OwnershipTable), version: row.version, source: row.source, created_at: row.created_at };
  }

  tableHistory() {
    return (this.db.prepare('SELECT version, table_json, source, created_at FROM ownership_tables ORDER BY version DESC').all() as {
      version: number;
      table_json: string;
      source: string;
      created_at: number;
    }[]).map((r) => ({ version: r.version, owners: (JSON.parse(r.table_json) as OwnershipTable).owners, source: r.source, created_at: r.created_at }));
  }

  /** Saves the table if it differs from the latest one. Returns the version in effect. */
  saveTable(table: OwnershipTable, source: string, now: number): number {
    const latest = this.latestTable();
    const json = JSON.stringify({ version: table.version, owners: table.owners });
    if (latest && latest.version === table.version) {
      const same = JSON.stringify({ version: latest.version, owners: latest.owners }) === json;
      if (!same) throw new Error(`ownership table version ${table.version} changed content; publish a new version instead`);
      if (latest.source !== source) this.db.prepare('UPDATE ownership_tables SET source = ? WHERE version = ?').run(source, table.version);
      return latest.version;
    }
    if (latest && table.version < latest.version) throw new Error(`ownership table version ${table.version} is older than ${latest.version}`);
    this.db.prepare('INSERT INTO ownership_tables (version, table_json, source, created_at) VALUES (?, ?, ?, ?)').run(table.version, json, source, now);
    return table.version;
  }

  // --- sales ---

  insertSale(s: { paymentHash: string; invoice: string; amount: bigint; description: string; now: number; expiresAt: number }): SaleRow {
    this.db
      .prepare('INSERT INTO sales (payment_hash, invoice, amount, description, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(s.paymentHash, s.invoice, s.amount.toString(), s.description, 'open', s.now, s.expiresAt);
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

  /** Marks a sale paid and creates its shares in one transaction. Safe to call twice. */
  markPaidAndSplit(sale: SaleRow, tableVersion: number, owners: OwnershipTable['owners'], shares: Share[], now: number) {
    this.tx(() => {
      const res = this.db.prepare("UPDATE sales SET status = 'paid', paid_at = ?, table_version = ? WHERE id = ? AND status = 'open'").run(now, tableVersion, sale.id);
      if (res.changes === 0) return;
      const ins = this.db.prepare(
        "INSERT OR IGNORE INTO shares (sale_id, owner_id, owner_name, owner_pubkey, bps, amount, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)",
      );
      for (const s of shares) {
        const o = owners.find((x) => x.id === s.ownerId)!;
        ins.run(sale.id, o.id, o.name, o.pubkey, o.bps, s.amount.toString(), now);
      }
    });
  }

  recentSales(limit: number): SaleRow[] {
    return this.db.prepare('SELECT * FROM sales ORDER BY id DESC LIMIT ?').all(limit) as SaleRow[];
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

  totalsByOwner() {
    const stmt = this.db.prepare(
      `SELECT owner_id, owner_name, owner_pubkey,
              SUM(CASE WHEN status = 'success' THEN CAST(amount AS INTEGER) ELSE 0 END) AS paid,
              SUM(CASE WHEN status IN ('pending','sending','inflight') THEN CAST(amount AS INTEGER) ELSE 0 END) AS on_the_way,
              SUM(CASE WHEN status IN ('failed','unknown') THEN CAST(amount AS INTEGER) ELSE 0 END) AS needs_attention,
              COUNT(*) AS shares
         FROM shares GROUP BY owner_id ORDER BY paid DESC`,
    );
    stmt.setReadBigInts(true);
    return stmt.all() as { owner_id: string; owner_name: string; owner_pubkey: string; paid: bigint; on_the_way: bigint; needs_attention: bigint; shares: bigint }[];
  }
}
