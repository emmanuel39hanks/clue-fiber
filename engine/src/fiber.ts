// Minimal JSON-RPC client for a Fiber node (fnn v0.10.1).

export type InvoiceStatus = 'Open' | 'Cancelled' | 'Expired' | 'Received' | 'Paid';
export type PaymentStatus = 'Created' | 'Inflight' | 'Success' | 'Failed';

export class FiberRpcError extends Error {
  readonly method: string;
  /** True when the request may or may not have reached the node (timeout, dropped connection). */
  readonly uncertain: boolean;

  constructor(message: string, method: string, uncertain: boolean) {
    super(message);
    this.method = method;
    this.uncertain = uncertain;
  }
}

const hex = (n: bigint) => `0x${n.toString(16)}`;

export class FiberNode {
  private id = 0;
  readonly url: string;
  private readonly timeoutMs: number;

  constructor(url: string, timeoutMs = 20_000) {
    this.url = url;
    this.timeoutMs = timeoutMs;
  }

  async call<T>(method: string, params: unknown[] = []): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++this.id, method, params }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (e) {
      // A refused or unresolvable connection never reached the node; anything else (timeout, reset) might have.
      const code = ((e as Error & { cause?: { code?: string } }).cause?.code) ?? '';
      const definitelyNotSent = code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'EAI_AGAIN';
      throw new FiberRpcError(`${method}: node unreachable (${code || (e as Error).message})`, method, !definitelyNotSent);
    }
    const body = (await res.json().catch(() => null)) as { result?: T; error?: { message: string } } | null;
    if (!body) throw new FiberRpcError(`${method}: unreadable response (HTTP ${res.status})`, method, true);
    if (body.error) throw new FiberRpcError(`${method}: ${body.error.message}`, method, false);
    return body.result as T;
  }

  async pubkey(): Promise<string> {
    return (await this.call<{ pubkey: string }>('node_info')).pubkey;
  }

  async newInvoice(amount: bigint, description: string, preimage: string, expirySeconds: number) {
    const r = await this.call<{ invoice_address: string; invoice: { data: { payment_hash: string } } }>('new_invoice', [
      { amount: hex(amount), currency: 'Fibt', description, payment_preimage: preimage, expiry: hex(BigInt(expirySeconds)) },
    ]);
    return { invoice: r.invoice_address, paymentHash: r.invoice.data.payment_hash };
  }

  async invoiceStatus(paymentHash: string): Promise<InvoiceStatus> {
    return (await this.call<{ status: InvoiceStatus }>('get_invoice', [{ payment_hash: paymentHash }])).status;
  }

  async payInvoice(invoice: string) {
    const r = await this.call<{ payment_hash: string; status: PaymentStatus }>('send_payment', [{ invoice }]);
    return { paymentHash: r.payment_hash, status: r.status };
  }

  /** Keysend: pays a node directly by public key, no invoice needed. */
  async keysend(targetPubkey: string, amount: bigint) {
    const r = await this.call<{ payment_hash: string; status: PaymentStatus }>('send_payment', [
      { target_pubkey: targetPubkey, amount: hex(amount), keysend: true, timeout: hex(60n) },
    ]);
    return { paymentHash: r.payment_hash, status: r.status };
  }

  async payment(paymentHash: string) {
    const r = await this.call<{ status: PaymentStatus; failed_error?: string | null }>('get_payment', [{ payment_hash: paymentHash }]);
    return { status: r.status, error: r.failed_error ?? null };
  }

  async channels() {
    const r = await this.call<{
      channels: { pubkey: string; local_balance: string; remote_balance: string; state: { state_name: string } }[];
    }>('list_channels', [{}]);
    return r.channels.map((c) => ({
      peer: c.pubkey,
      local: BigInt(c.local_balance),
      remote: BigInt(c.remote_balance),
      ready: c.state.state_name === 'ChannelReady',
    }));
  }
}
