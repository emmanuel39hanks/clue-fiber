// The split engine: watches the business's Fiber node for paid sales and pays every owner their share.
import { EventEmitter } from 'node:events';
import { randomBytes } from 'node:crypto';
import { FiberNode, FiberRpcError } from './fiber.ts';
import { splitAmount, validateTable, type OwnershipTable } from './split.ts';
import type { Store, ShareRow } from './store.ts';

export interface OwnershipSource {
  /** Where the table comes from, shown to users (for example a CKB cell's out point). */
  describe(): string;
  load(): Promise<OwnershipTable>;
}

export type EngineOptions = {
  pollMs?: number;
  tableRefreshMs?: number;
  maxAttempts?: number;
  invoiceExpirySeconds?: number;
  now?: () => number;
};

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
  /** Why the ownership table could not be refreshed, or null when the last refresh worked. */
  tableError: string | null = null;

  readonly store: Store;
  readonly business: FiberNode;
  readonly ownership: OwnershipSource;

  constructor(store: Store, business: FiberNode, ownership: OwnershipSource, opts: EngineOptions = {}) {
    super();
    this.store = store;
    this.business = business;
    this.ownership = ownership;
    this.pollMs = opts.pollMs ?? 400;
    this.tableRefreshMs = opts.tableRefreshMs ?? 5_000;
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.invoiceExpirySeconds = opts.invoiceExpirySeconds ?? 15 * 60;
    this.now = opts.now ?? Date.now;
  }

  async start() {
    const n = this.store.quarantineInterruptedSends(this.now());
    if (n) this.emit('change', { kind: 'quarantined', count: n });
    // A missing table is not fatal: the API stays up and reports it, and the next refresh picks it up.
    await this.refreshTable();
    this.timer = setInterval(() => void this.tick(), this.pollMs);
  }

  /** Stops polling and waits for the poll in progress, so no send is left half-recorded. */
  async stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.current;
  }

  /** Creates an invoice on the business's node for a new sale. */
  async createSale(amount: bigint, description: string) {
    if (amount <= 0n) throw new Error('amount must be positive');
    if (!this.store.latestTable()) throw new Error('no ownership table loaded yet');
    const preimage = `0x${randomBytes(32).toString('hex')}`;
    const inv = await this.business.newInvoice(amount, description, preimage, this.invoiceExpirySeconds);
    const now = this.now();
    const sale = this.store.insertSale({ paymentHash: inv.paymentHash, invoice: inv.invoice, amount, description, now, expiresAt: now + this.invoiceExpirySeconds * 1000 });
    this.emit('change', { kind: 'sale_created', saleId: sale.id });
    return sale;
  }

  /** Operator says an 'unknown' or 'failed' share was not paid out: queue it again. */
  requeueShare(shareId: number) {
    const share = this.store.shareById(shareId);
    if (!share) throw new Error('no such share');
    if (share.status !== 'unknown' && share.status !== 'failed') throw new Error(`share is ${share.status}, only unknown or failed shares can be retried`);
    this.store.requeueShare(shareId, this.now());
    this.emit('change', { kind: 'share_requeued', shareId });
  }

  /** One poll. Overlapping calls share the poll already running. */
  tick(): Promise<void> {
    this.current ??= this.poll().finally(() => {
      this.current = null;
    });
    return this.current;
  }

  private async poll() {
    // Each step handles its own items, so one bad sale or share cannot stop the others.
    const errors: string[] = [];
    if (this.now() - this.lastTableCheck >= this.tableRefreshMs) await this.refreshTable();
    errors.push(...(await this.checkOpenSales()));
    await this.sendDueShares();
    errors.push(...(await this.checkInflight()));
    this.lastError = errors.length ? errors.join('; ') : null;
    if (this.lastError) this.emit('error_state', this.lastError);
  }

  /** Loads the current table. Keeps the last good one if the source is unreachable or invalid. */
  private async refreshTable() {
    this.lastTableCheck = this.now();
    let table: OwnershipTable;
    try {
      table = await this.ownership.load();
    } catch (e) {
      this.tableError = `could not read the ownership table: ${(e as Error).message}`;
      this.emit('error_state', this.tableError);
      return;
    }
    const errors = validateTable(table);
    if (errors.length) {
      this.tableError = `ownership table rejected: ${errors.join('; ')}`;
      this.emit('error_state', this.tableError);
      return;
    }
    const before = this.store.latestTable()?.version;
    try {
      this.store.saveTable(table, this.ownership.describe(), this.now());
    } catch (e) {
      this.tableError = (e as Error).message;
      this.emit('error_state', this.tableError);
      return;
    }
    this.tableError = null;
    if (before !== table.version) this.emit('change', { kind: 'table_changed', version: table.version });
  }

  private async checkOpenSales(): Promise<string[]> {
    const errors: string[] = [];
    for (const sale of this.store.openSales()) {
      try {
        const status = await this.business.invoiceStatus(sale.payment_hash);
        if (status === 'Paid') {
          const table = this.store.latestTable();
          if (!table) throw new Error('no ownership table loaded');
          const shares = splitAmount(BigInt(sale.amount), table);
          this.store.markPaidAndSplit(sale, table.version, table.owners, shares, this.now());
          this.emit('change', { kind: 'sale_paid', saleId: sale.id });
        } else if (status === 'Expired' || status === 'Cancelled') {
          this.store.setSaleStatus(sale.id, status === 'Expired' ? 'expired' : 'cancelled');
          this.emit('change', { kind: 'sale_closed', saleId: sale.id });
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
    if (!this.store.claimShare(share.id, this.now())) return;
    let paymentHash: string;
    try {
      paymentHash = (await this.business.keysend(share.owner_pubkey, BigInt(share.amount))).paymentHash;
    } catch (e) {
      const err = e as Error;
      if (err instanceof FiberRpcError && err.uncertain) {
        // The request may have reached the node. Do not resend automatically: that could pay twice.
        this.store.updateShare(share.id, { status: 'unknown', error: err.message }, this.now());
      } else {
        // The node refused the payment, so nothing was sent and a retry is safe.
        this.retryLater(share, err.message);
      }
      this.emit('change', { kind: 'share_updated', shareId: share.id, saleId: share.sale_id });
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
    this.emit('change', { kind: 'share_updated', shareId: share.id, saleId: share.sale_id });
  }

  private async checkInflight(): Promise<string[]> {
    const errors: string[] = [];
    for (const share of this.store.inflightShares()) {
      try {
        if (!share.payment_hash) throw new Error('in flight without a payment hash');
        const p = await this.business.payment(share.payment_hash);
        if (p.status === 'Success') {
          this.store.updateShare(share.id, { status: 'success', settled_at: this.now(), error: null }, this.now());
          this.emit('change', { kind: 'share_updated', shareId: share.id, saleId: share.sale_id });
        } else if (p.status === 'Failed') {
          // A failed keysend definitely did not pay, so sending a new one is safe.
          this.retryLater(share, p.error ?? 'payment failed');
          this.emit('change', { kind: 'share_updated', shareId: share.id, saleId: share.sale_id });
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
