// The split engine: watches the Fiber node for paid sales and pays every owner of each business their share.
import { EventEmitter } from 'node:events';
import { randomBytes } from 'node:crypto';
import { FiberNode, FiberRpcError } from './fiber.ts';
import { splitAmount, validateTable, type OwnershipTable } from './split.ts';
import type { BusinessRow, Store, ShareRow } from './store.ts';

export interface OwnershipSource {
  /** Where the table comes from, shown to users (for example a CKB cell's out point). */
  describe(): string;
  load(): Promise<OwnershipTable>;
}

/** Returns where a business's ownership table is read from, or null if it has none yet. */
export type SourceFor = (business: BusinessRow) => OwnershipSource | null;

export type EngineOptions = {
  pollMs?: number;
  tableRefreshMs?: number;
  maxAttempts?: number;
  invoiceExpirySeconds?: number;
  now?: () => number;
};

export type ChangeEvent = { kind: string; businessId?: string; saleId?: number; shareId?: number; version?: number; count?: number };

export class Engine extends EventEmitter {
  private timer: NodeJS.Timeout | null = null;
  private current: Promise<void> | null = null;
  private lastTableCheck = 0;
  private readonly pollMs: number;
  private readonly tableRefreshMs: number;
  private readonly maxAttempts: number;
  private readonly invoiceExpirySeconds: number;
  private readonly now: () => number;
  /** Last error from a poll of the node, cleared by the next clean poll. */
  lastError: string | null = null;
  /** Per business: why its ownership table could not be refreshed, absent when the last refresh worked. */
  readonly tableErrors = new Map<string, string>();

  readonly store: Store;
  readonly node: FiberNode;
  private readonly sourceFor: SourceFor;

  constructor(store: Store, node: FiberNode, sourceFor: SourceFor, opts: EngineOptions = {}) {
    super();
    this.store = store;
    this.node = node;
    this.sourceFor = sourceFor;
    this.pollMs = opts.pollMs ?? 400;
    this.tableRefreshMs = opts.tableRefreshMs ?? 5_000;
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.invoiceExpirySeconds = opts.invoiceExpirySeconds ?? 15 * 60;
    this.now = opts.now ?? Date.now;
  }

  private change(ev: ChangeEvent) {
    this.emit('change', ev);
  }

  async start() {
    const n = this.store.quarantineInterruptedSends(this.now());
    if (n) this.change({ kind: 'quarantined', count: n });
    // A missing table is not fatal: the API stays up and reports it, and the next refresh picks it up.
    await this.refreshTables();
    this.timer = setInterval(() => void this.tick(), this.pollMs);
  }

  /** Stops polling and waits for the poll in progress, so no send is left half-recorded. */
  async stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.current;
  }

  /** Refreshes one business's table right away (after its registry was registered or changed). */
  async refreshBusiness(id: string) {
    const b = this.store.business(id);
    if (b) await this.refreshTable(b);
  }

  /** Creates an invoice on the Fiber node for a new sale of a business. */
  async createSale(businessId: string, amount: bigint, description: string) {
    if (amount <= 0n) throw new Error('amount must be positive');
    if (!this.store.latestTable(businessId)) throw new Error('no ownership table loaded yet');
    const preimage = `0x${randomBytes(32).toString('hex')}`;
    const inv = await this.node.newInvoice(amount, description, preimage, this.invoiceExpirySeconds);
    const now = this.now();
    const sale = this.store.insertSale({ businessId, paymentHash: inv.paymentHash, invoice: inv.invoice, amount, description, now, expiresAt: now + this.invoiceExpirySeconds * 1000 });
    this.change({ kind: 'sale_created', businessId, saleId: sale.id });
    return sale;
  }

  /** Operator says an 'unknown' or 'failed' share was not paid out: queue it again. */
  requeueShare(shareId: number) {
    const share = this.store.shareById(shareId);
    if (!share) throw new Error('no such share');
    if (share.status !== 'unknown' && share.status !== 'failed') throw new Error(`share is ${share.status}, only unknown or failed shares can be retried`);
    this.store.requeueShare(shareId, this.now());
    this.change({ kind: 'share_requeued', businessId: share.business_id, shareId, saleId: share.sale_id });
  }

  /** One poll. Overlapping calls share the poll already running. */
  tick(): Promise<void> {
    this.current ??= this.poll().finally(() => {
      this.current = null;
    });
    return this.current;
  }

  private async poll() {
    // Each step handles its own items, so one bad sale, share or business cannot stop the others.
    const errors: string[] = [];
    if (this.now() - this.lastTableCheck >= this.tableRefreshMs) await this.refreshTables();
    errors.push(...(await this.checkOpenSales()));
    await this.sendDueShares();
    errors.push(...(await this.checkInflight()));
    this.lastError = errors.length ? errors.join('; ') : null;
    if (this.lastError) this.emit('error_state', this.lastError);
  }

  private async refreshTables() {
    this.lastTableCheck = this.now();
    for (const b of this.store.registeredBusinesses()) await this.refreshTable(b);
  }

  /** Loads a business's current table. Keeps the last good one if the source is unreachable or invalid. */
  private async refreshTable(b: BusinessRow) {
    const source = this.sourceFor(b);
    if (!source) return;
    const fail = (msg: string) => {
      this.tableErrors.set(b.id, msg);
      this.emit('error_state', `${b.id}: ${msg}`);
    };
    let table: OwnershipTable;
    try {
      table = await source.load();
    } catch (e) {
      return fail(`could not read the ownership table: ${(e as Error).message}`);
    }
    const errors = validateTable(table);
    if (errors.length) return fail(`ownership table rejected: ${errors.join('; ')}`);
    let isNew: boolean;
    try {
      isNew = this.store.saveTable(b.id, table, source.describe(), this.now());
    } catch (e) {
      return fail((e as Error).message);
    }
    this.tableErrors.delete(b.id);
    if (b.status !== 'active') {
      this.store.setBusinessStatus(b.id, 'active');
      this.change({ kind: 'business_active', businessId: b.id });
    }
    if (isNew) {
      // Owners who now have a Fiber node get their held shares.
      let released = 0;
      for (const o of table.owners) if (o.pubkey) released += this.store.releaseHeld(b.id, o.id, o.pubkey, this.now());
      this.change({ kind: 'table_changed', businessId: b.id, version: table.version, count: released });
    }
  }

  private async checkOpenSales(): Promise<string[]> {
    const errors: string[] = [];
    for (const sale of this.store.openSales()) {
      try {
        const status = await this.node.invoiceStatus(sale.payment_hash);
        if (status === 'Paid') {
          const table = this.store.latestTable(sale.business_id);
          if (!table) throw new Error('no ownership table loaded');
          const shares = splitAmount(BigInt(sale.amount), table);
          this.store.markPaidAndSplit(sale, table, shares, this.now());
          this.change({ kind: 'sale_paid', businessId: sale.business_id, saleId: sale.id });
        } else if (status === 'Expired' || status === 'Cancelled') {
          this.store.setSaleStatus(sale.id, status === 'Expired' ? 'expired' : 'cancelled');
          this.change({ kind: 'sale_closed', businessId: sale.business_id, saleId: sale.id });
        }
      } catch (e) {
        errors.push(`sale ${sale.id}: ${(e as Error).message}`);
      }
    }
    return errors;
  }

  private async sendDueShares() {
    const due = this.store.dueShares(this.now());
    await Promise.all(due.map((s) => this.sendShare(s)));
  }

  private async sendShare(share: ShareRow) {
    if (!share.owner_pubkey) return; // held shares are never due; guard anyway
    if (!this.store.claimShare(share.id, this.now())) return;
    const ev = { kind: 'share_updated', businessId: share.business_id, shareId: share.id, saleId: share.sale_id };
    let paymentHash: string;
    try {
      paymentHash = (await this.node.keysend(share.owner_pubkey, BigInt(share.amount))).paymentHash;
    } catch (e) {
      const err = e as Error;
      if (err instanceof FiberRpcError && err.uncertain) {
        // The request may have reached the node. Do not resend automatically: that could pay twice.
        this.store.updateShare(share.id, { status: 'unknown', error: err.message }, this.now());
      } else {
        // The node refused the payment, so nothing was sent and a retry is safe.
        this.retryLater(share, err.message);
      }
      this.change(ev);
      return;
    }
    // The payment is out. If recording it fails, the share stays 'sending' and is quarantined as
    // 'unknown' on the next start; it is never put back to 'pending'.
    try {
      this.store.updateShare(share.id, { status: 'inflight', payment_hash: paymentHash, error: null }, this.now());
    } catch (e) {
      this.lastError = `share ${share.id} was sent (payment ${paymentHash}) but could not be recorded: ${(e as Error).message}`;
      this.emit('error_state', this.lastError);
    }
    this.change(ev);
  }

  private async checkInflight(): Promise<string[]> {
    const errors: string[] = [];
    for (const share of this.store.inflightShares()) {
      const ev = { kind: 'share_updated', businessId: share.business_id, shareId: share.id, saleId: share.sale_id };
      try {
        if (!share.payment_hash) throw new Error('in flight without a payment hash');
        const p = await this.node.payment(share.payment_hash);
        if (p.status === 'Success') {
          this.store.updateShare(share.id, { status: 'success', settled_at: this.now(), error: null }, this.now());
          this.change(ev);
        } else if (p.status === 'Failed') {
          // A failed keysend definitely did not pay, so sending a new one is safe.
          this.retryLater(share, p.error ?? 'payment failed');
          this.change(ev);
        }
      } catch (e) {
        errors.push(`share ${share.id}: ${(e as Error).message}`);
      }
    }
    return errors;
  }

  private retryLater(share: ShareRow, error: string) {
    const attempts = this.store.shareById(share.id)!.attempts;
    if (attempts >= this.maxAttempts) {
      this.store.updateShare(share.id, { status: 'failed', error: `${error} (gave up after ${attempts} attempts)` }, this.now());
      return;
    }
    const backoff = Math.min(30_000, 500 * 2 ** attempts);
    this.store.updateShare(share.id, { status: 'pending', error, next_attempt_at: this.now() + backoff }, this.now());
  }
}
