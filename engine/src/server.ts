// HTTP API for the Clue app: create sales, read live state, stream changes.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { formatCkb, parseCkb } from './amount.ts';
import type { RegistryCell } from './ckb.ts';
import type { Engine } from './engine.ts';
import { FiberRpcError, type FiberNode } from './fiber.ts';
import { RateLimiter } from './ratelimit.ts';
import { validateTable, type Owner, type OwnershipTable } from './split.ts';
import type { SaleRow, ShareRow } from './store.ts';

/** Read access to the on-chain split, and publishing when the server holds the admin key. */
export type RegistryAccess = {
  current(): Promise<RegistryCell | null>;
  publish?: (table: OwnershipTable) => Promise<string>;
};

export type ServerOptions = {
  port: number;
  /** Interface to listen on. Use 0.0.0.0 behind a hosting proxy. */
  host?: string;
  allowedOrigins: string[];
  /** Largest sale the API accepts, in shannons. Protects channel liquidity on the demo. */
  maxSale: bigint;
  /** Required in x-admin-token to publish a split or retry a share. Without it those endpoints are off. */
  adminToken?: string;
  /** A node that plays the customer's wallet in the demo. Off unless configured. */
  demoCustomer?: FiberNode;
  /** Behind a proxy, take the client address the proxy appended to X-Forwarded-For. */
  trustProxy?: boolean;
  registry?: RegistryAccess;
};

const MAX_STREAMS = 200;
const MAX_STREAMS_PER_CLIENT = 5;

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function parseOwners(v: unknown): Owner[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 20) throw new HttpError(400, 'owners must be a list of 1 to 20 owners');
  return v.map((o, i) => {
    const x = (o ?? {}) as Record<string, unknown>;
    if (typeof x.id !== 'string') throw new HttpError(400, `owner ${i + 1}: id is required`);
    if (typeof x.name !== 'string') throw new HttpError(400, `owner ${i + 1}: name is required`);
    if (typeof x.pubkey !== 'string') throw new HttpError(400, `owner ${i + 1}: pubkey is required`);
    if (typeof x.bps !== 'number') throw new HttpError(400, `owner ${i + 1}: bps must be a number`);
    return { id: x.id, name: x.name.trim(), pubkey: x.pubkey.toLowerCase(), bps: x.bps };
  });
}

function shareView(s: ShareRow) {
  return {
    id: s.id,
    ownerId: s.owner_id,
    ownerName: s.owner_name,
    bps: s.bps,
    amount: formatCkb(BigInt(s.amount)),
    status: s.status,
    paymentHash: s.payment_hash,
    attempts: s.attempts,
    error: s.error,
    settledAt: s.settled_at,
  };
}

function saleView(engine: Engine, s: SaleRow) {
  return {
    id: s.id,
    amount: formatCkb(BigInt(s.amount)),
    description: s.description,
    status: s.status,
    invoice: s.invoice,
    paymentHash: s.payment_hash,
    tableVersion: s.table_version,
    createdAt: s.created_at,
    expiresAt: s.expires_at,
    paidAt: s.paid_at,
    shares: engine.store.sharesForSale(s.id).map(shareView),
  };
}

/** Reads a JSON object body. Requires a JSON content type, so plain cross-site form posts are refused. */
async function readJson(req: IncomingMessage, limit = 4096): Promise<Record<string, unknown>> {
  if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'send the body as application/json');
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) throw new HttpError(413, 'request body too large');
  }
  try {
    const v = JSON.parse(body || '{}');
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'body must be a JSON object');
  }
}

function tokenMatches(given: unknown, expected: string): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Caches a value for a short time, so frequent state requests don't each hit the node. */
function cached<T>(ttlMs: number, load: () => Promise<T>) {
  let value: { at: number; v: Promise<T> } | null = null;
  return () => {
    if (!value || Date.now() - value.at > ttlMs) value = { at: Date.now(), v: load() };
    return value.v;
  };
}

export function startServer(engine: Engine, opts: ServerOptions) {
  const streams = new Map<ServerResponse, string>();
  // New sales and demo payments move testnet funds, so both are rate limited.
  const saleLimit = new RateLimiter(60_000, 6, 60);
  const payLimit = new RateLimiter(60_000, 4, 30);
  const businessPubkey = cached(60_000, () => engine.business.pubkey().catch(() => null));
  const channels = cached(2_000, () => engine.business.channels().catch(() => null));

  const clientOf = (req: IncomingMessage) => {
    if (opts.trustProxy) {
      // Proxies append the address they saw, so the right-most entry is the one the client can't forge.
      const hops = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      if (hops.length) return hops[hops.length - 1];
    }
    return req.socket.remoteAddress ?? 'unknown';
  };

  const requireAdmin = (req: IncomingMessage) => {
    if (!opts.adminToken) throw new HttpError(403, 'this server does not accept admin actions');
    if (!tokenMatches(req.headers['x-admin-token'], opts.adminToken)) throw new HttpError(401, 'admin token required');
  };

  engine.on('change', (ev) => {
    const data = `event: change\ndata: ${JSON.stringify(ev)}\n\n`;
    for (const res of streams.keys()) res.write(data);
  });

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && opts.allowedOrigins.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'origin');
      res.setHeader('access-control-allow-headers', 'content-type, x-admin-token');
      res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    }
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();

    const url = new URL(req.url ?? '/', 'http://localhost');
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };

    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        const ok = !engine.lastError && !engine.tableError && Boolean(engine.store.latestTable());
        return send(200, { ok, lastError: engine.lastError, tableError: engine.tableError });
      }

      if (req.method === 'GET' && url.pathname === '/api/state') {
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
        const table = engine.store.latestTable();
        const chans = await channels();
        return send(200, {
          business: { pubkey: await businessPubkey() },
          table: table && { version: table.version, source: table.source, owners: table.owners },
          tableHistory: engine.store.tableHistory().slice(0, 10),
          totals: engine.store.totalsByOwner().map((t) => ({
            ownerId: t.owner_id,
            ownerName: t.owner_name,
            paid: formatCkb(t.paid),
            onTheWay: formatCkb(t.on_the_way),
            needsAttention: formatCkb(t.needs_attention),
            shares: Number(t.shares),
          })),
          channels: chans?.map((c) => ({ peer: c.peer, ready: c.ready, canSend: formatCkb(c.local), canReceive: formatCkb(c.remote) })) ?? null,
          sales: engine.store.recentSales(limit).map((s) => saleView(engine, s)),
          engine: { lastError: engine.lastError, tableError: engine.tableError, demoCustomer: Boolean(opts.demoCustomer) },
          maxSale: formatCkb(opts.maxSale),
        });
      }

      if (req.method === 'GET' && url.pathname === '/api/events') {
        const client = clientOf(req);
        const fromClient = [...streams.values()].filter((c) => c === client).length;
        if (streams.size >= MAX_STREAMS || fromClient >= MAX_STREAMS_PER_CLIENT) throw new HttpError(503, 'too many live connections; try again later');
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
        res.write('event: hello\ndata: {}\n\n');
        streams.set(res, client);
        const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
        req.on('close', () => {
          clearInterval(ping);
          streams.delete(res);
        });
        return;
      }

      const saleMatch = /^\/api\/sales\/(\d+)$/.exec(url.pathname);
      if (req.method === 'GET' && saleMatch) {
        const sale = engine.store.sale(Number(saleMatch[1]));
        if (!sale) throw new HttpError(404, 'no such sale');
        return send(200, saleView(engine, sale));
      }

      if (req.method === 'POST' && url.pathname === '/api/sales') {
        if (!saleLimit.take(clientOf(req))) throw new HttpError(429, 'too many new sales; wait a minute and try again');
        const body = await readJson(req);
        if (typeof body.amount !== 'string') throw new HttpError(400, 'amount must be a string such as "12.5"');
        let amount: bigint;
        try {
          amount = parseCkb(body.amount);
        } catch (e) {
          throw new HttpError(400, (e as Error).message);
        }
        if (amount <= 0n) throw new HttpError(400, 'amount must be more than zero');
        if (amount > opts.maxSale) throw new HttpError(400, `sales on this demo are capped at ${formatCkb(opts.maxSale)} CKB`);
        if (!engine.store.latestTable()) throw new HttpError(409, 'the ownership split has not been published on CKB yet');
        const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 120) : 'Sale';
        const sale = await engine.createSale(amount, description);
        return send(201, saleView(engine, sale));
      }

      const payMatch = /^\/api\/demo\/pay\/(\d+)$/.exec(url.pathname);
      if (req.method === 'POST' && payMatch) {
        if (!opts.demoCustomer) throw new HttpError(404, 'the demo customer wallet is not enabled');
        await readJson(req); // content-type check
        if (!payLimit.take(clientOf(req))) throw new HttpError(429, 'too many demo payments; wait a minute and try again');
        const sale = engine.store.sale(Number(payMatch[1]));
        if (!sale) throw new HttpError(404, 'no such sale');
        if (sale.status !== 'open') throw new HttpError(409, `the sale is already ${sale.status}`);
        const r = await opts.demoCustomer.payInvoice(sale.invoice);
        return send(202, { paymentHash: r.paymentHash, status: r.status });
      }

      if (req.method === 'GET' && url.pathname === '/api/ownership/onchain') {
        if (!opts.registry) throw new HttpError(404, 'this server does not read the split from CKB');
        const cur = await opts.registry.current();
        return send(200, cur && { outPoint: cur.outPoint, txHash: cur.txHash, version: cur.record.version, owners: cur.record.owners, business: cur.record.business });
      }

      if (req.method === 'POST' && url.pathname === '/api/ownership') {
        requireAdmin(req);
        const publish = opts.registry?.publish;
        if (!publish) throw new HttpError(404, 'publishing is not enabled on this server');
        const body = await readJson(req, 16_384);
        const owners = parseOwners(body.owners);
        const current = await opts.registry!.current();
        const table = { version: (current?.record.version ?? 0) + 1, owners };
        const errors = validateTable(table);
        if (errors.length) throw new HttpError(400, errors.join('; '));
        const txHash = await publish(table);
        return send(202, { txHash, version: table.version, note: 'the new split applies to sales paid after this transaction is committed' });
      }

      const retryMatch = /^\/api\/shares\/(\d+)\/retry$/.exec(url.pathname);
      if (req.method === 'POST' && retryMatch) {
        requireAdmin(req);
        await readJson(req);
        try {
          engine.requeueShare(Number(retryMatch[1]));
        } catch (e) {
          throw new HttpError(409, (e as Error).message);
        }
        return send(202, { ok: true });
      }

      throw new HttpError(404, 'not found');
    } catch (e) {
      if (res.headersSent) return void res.end();
      if (e instanceof HttpError) return send(e.status, { error: e.message });
      console.error(`[api] ${req.method} ${url.pathname}: ${(e as Error).stack ?? e}`);
      if (e instanceof FiberRpcError) return send(503, { error: 'the payment node did not respond; try again shortly' });
      return send(500, { error: 'something went wrong on the server' });
    }
  });

  server.listen(opts.port, opts.host ?? '127.0.0.1');
  return server;
}
