// HTTP API for the Clue app: wallet sign-in, businesses, sales, live state and change streams.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { formatCkb, parseCkb } from './amount.ts';
import type { Auth, Session } from './auth.ts';
import type { CkbRegistry } from './ckb.ts';
import type { ChangeEvent, Engine } from './engine.ts';
import { FiberRpcError, type FiberNode } from './fiber.ts';
import { RateLimiter } from './ratelimit.ts';
import { ADDRESS_RE } from './split.ts';
import type { BusinessRow, SaleRow, ShareRow } from './store.ts';

export type ServerOptions = {
  port: number;
  /** Interface to listen on. Use 0.0.0.0 behind a hosting proxy. */
  host?: string;
  allowedOrigins: string[];
  /** Largest sale the API accepts, in shannons. Protects channel liquidity on the testnet service. */
  maxSale: bigint;
  auth: Auth;
  /** Operator token for admin actions on public demo businesses (x-admin-token). Off when unset. */
  adminToken?: string;
  /** A node that plays the customer's wallet so sales can be paid from the app. Off unless configured. */
  demoCustomer?: FiberNode;
  /** Behind a proxy, take the client address the proxy appended to X-Forwarded-For. */
  trustProxy?: boolean;
  /** The CKB registry of a business, or null if it has none yet. */
  registryFor: (b: BusinessRow) => Promise<CkbRegistry | null>;
};

const MAX_STREAMS = 300;
const MAX_STREAMS_PER_CLIENT = 6;

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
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
    updatedAt: s.updated_at,
    settledAt: s.settled_at,
  };
}

function businessView(b: BusinessRow) {
  return {
    id: b.id,
    name: b.name,
    status: b.status,
    isPublic: Boolean(b.is_public),
    adminAddress: b.admin_address,
    typeArgs: b.registry_type_args,
    registryTxHash: b.registry_tx_hash,
    createdAt: b.created_at,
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
  const store = engine.store;
  const streams = new Map<ServerResponse, { client: string; businessId: string }>();
  // Anything that moves testnet funds or writes is rate limited.
  const saleLimit = new RateLimiter(60_000, 6, 120);
  const payLimit = new RateLimiter(60_000, 4, 60);
  const authLimit = new RateLimiter(60_000, 10, 300);
  const createLimit = new RateLimiter(3_600_000, 5, 200);
  const nodePubkey = cached(60_000, () => engine.node.pubkey().catch(() => null));

  const clientOf = (req: IncomingMessage) => {
    if (opts.trustProxy) {
      // Proxies append the address they saw, so the right-most entry is the one the client can't forge.
      const hops = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      if (hops.length) return hops[hops.length - 1];
    }
    return req.socket.remoteAddress ?? 'unknown';
  };

  const sessionOf = (req: IncomingMessage): Session | null => opts.auth.session(req.headers.authorization);
  const requireSession = (req: IncomingMessage): Session => {
    const s = sessionOf(req);
    if (!s) throw new HttpError(401, 'connect your wallet and sign in first');
    return s;
  };
  const businessOr404 = (id: string) => {
    const b = store.business(id);
    if (!b) throw new HttpError(404, 'no such business');
    return b;
  };
  const isAdmin = (req: IncomingMessage, b: BusinessRow) => {
    const s = sessionOf(req);
    if (s && s.identity === b.admin_identity) return true;
    return Boolean(b.is_public && opts.adminToken && tokenMatches(req.headers['x-admin-token'], opts.adminToken));
  };
  const requireAdmin = (req: IncomingMessage, b: BusinessRow) => {
    if (!isAdmin(req, b)) throw new HttpError(sessionOf(req) ? 403 : 401, 'only the wallet that created this business can do that');
  };

  const saleView = (s: SaleRow) => ({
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
    shares: store.sharesForSale(s.id).map(shareView),
  });

  engine.on('change', (ev: ChangeEvent) => {
    const data = `event: change\ndata: ${JSON.stringify(ev)}\n\n`;
    for (const [res, s] of streams) if (!ev.businessId || ev.businessId === s.businessId) res.write(data);
  });

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && opts.allowedOrigins.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'origin');
      res.setHeader('access-control-allow-headers', 'content-type, authorization, x-admin-token');
      res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    }
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();

    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };

    try {
      if (req.method === 'GET' && path === '/api/health') {
        return send(200, { ok: !engine.lastError, lastError: engine.lastError, node: await nodePubkey() });
      }

      // --- wallet sign-in ---

      if (req.method === 'POST' && path === '/api/auth/challenge') {
        if (!authLimit.take(clientOf(req))) throw new HttpError(429, 'too many sign-in attempts; wait a minute');
        const body = await readJson(req);
        if (typeof body.address !== 'string' || !ADDRESS_RE.test(body.address)) throw new HttpError(400, 'a CKB address is required');
        return send(200, { message: opts.auth.challenge(body.address) });
      }

      if (req.method === 'POST' && path === '/api/auth/verify') {
        if (!authLimit.take(clientOf(req))) throw new HttpError(429, 'too many sign-in attempts; wait a minute');
        const body = await readJson(req, 16_384);
        if (typeof body.address !== 'string' || typeof body.message !== 'string' || typeof body.signature !== 'object' || !body.signature) {
          throw new HttpError(400, 'address, message and signature are required');
        }
        try {
          const { token, session } = await opts.auth.verify(body.address, body.message, body.signature);
          return send(200, { token, address: session.address, expiresAt: session.exp });
        } catch (e) {
          throw new HttpError(401, (e as Error).message);
        }
      }

      if (req.method === 'GET' && path === '/api/me') {
        const s = requireSession(req);
        return send(200, { address: s.address, businesses: store.businessesFor(s.identity).map((b) => ({ ...businessView(b), role: 'admin' })) });
      }

      // --- businesses ---

      if (req.method === 'POST' && path === '/api/businesses') {
        const s = requireSession(req);
        if (!createLimit.take(s.identity)) throw new HttpError(429, 'too many new businesses; try again later');
        const body = await readJson(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name || name.length > 60) throw new HttpError(400, 'a business name of 1-60 characters is required');
        const b = store.createBusiness({ id: randomBytes(8).toString('hex'), name, adminAddress: s.address, adminIdentity: s.identity, now: Date.now() });
        return send(201, businessView(b));
      }

      const bm = /^\/api\/businesses\/([0-9a-z-]{1,40})(\/.*)?$/.exec(path);
      if (bm) {
        const b = businessOr404(bm[1]);
        const sub = bm[2] ?? '';

        if (req.method === 'GET' && sub === '') {
          return send(200, { ...businessView(b), canManage: isAdmin(req, b) });
        }

        if (req.method === 'GET' && sub === '/registry') {
          const reg = await opts.registryFor(b);
          const cur = reg && (await reg.current().catch(() => null));
          if (!cur) return send(200, null);
          return send(200, { typeArgs: b.registry_type_args, outPoint: { txHash: cur.txHash, index: Number(cur.cell.outPoint.index) }, version: cur.record.version, owners: cur.record.owners });
        }

        if (req.method === 'POST' && sub === '/registry') {
          requireAdmin(req, b);
          const body = await readJson(req);
          if (typeof body.typeArgs !== 'string' || !/^0x[0-9a-f]{64}$/.test(body.typeArgs)) throw new HttpError(400, 'typeArgs must be 32 bytes of hex');
          if (typeof body.txHash !== 'string' || !/^0x[0-9a-f]{64}$/.test(body.txHash)) throw new HttpError(400, 'txHash must be 32 bytes of hex');
          if (b.registry_type_args && b.registry_type_args !== body.typeArgs) throw new HttpError(409, 'this business already has a registry; publish a new version of it instead');
          store.setRegistry(b.id, body.typeArgs, body.txHash);
          void engine.refreshBusiness(b.id);
          return send(202, { status: store.business(b.id)!.status, note: 'the split applies once the transaction is committed on CKB' });
        }

        if (req.method === 'GET' && sub === '/state') {
          const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 30));
          const table = store.latestTable(b.id);
          return send(200, {
            business: { ...businessView(b), canManage: isAdmin(req, b), node: await nodePubkey() },
            table: table && { version: table.version, source: table.source, owners: table.owners },
            tableHistory: store.tableHistory(b.id).slice(0, 20),
            totals: store.totalsByOwner(b.id).map((t) => ({
              ownerId: t.owner_id,
              ownerName: t.owner_name,
              paid: formatCkb(t.paid),
              onTheWay: formatCkb(t.on_the_way),
              held: formatCkb(t.held),
              needsAttention: formatCkb(t.needs_attention),
              shares: Number(t.shares),
            })),
            sales: store.recentSales(b.id, limit).map(saleView),
            engine: { lastError: engine.lastError, tableError: engine.tableErrors.get(b.id) ?? null, demoCustomer: Boolean(opts.demoCustomer) },
            maxSale: formatCkb(opts.maxSale),
          });
        }

        if (req.method === 'GET' && sub === '/events') {
          const client = clientOf(req);
          const fromClient = [...streams.values()].filter((s) => s.client === client).length;
          if (streams.size >= MAX_STREAMS || fromClient >= MAX_STREAMS_PER_CLIENT) throw new HttpError(503, 'too many live connections; try again later');
          res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
          res.write('event: hello\ndata: {}\n\n');
          streams.set(res, { client, businessId: b.id });
          const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
          req.on('close', () => {
            clearInterval(ping);
            streams.delete(res);
          });
          return;
        }

        if (req.method === 'POST' && sub === '/sales') {
          if (!b.is_public) requireAdmin(req, b);
          if (!saleLimit.take(clientOf(req))) throw new HttpError(429, 'too many new payment requests; wait a minute and try again');
          const body = await readJson(req);
          if (typeof body.amount !== 'string') throw new HttpError(400, 'amount must be a string such as "12.5"');
          let amount: bigint;
          try {
            amount = parseCkb(body.amount);
          } catch (e) {
            throw new HttpError(400, (e as Error).message);
          }
          if (amount <= 0n) throw new HttpError(400, 'amount must be more than zero');
          if (amount > opts.maxSale) throw new HttpError(400, `payments are capped at ${formatCkb(opts.maxSale)} CKB on testnet`);
          if (!store.latestTable(b.id)) throw new HttpError(409, 'the split has not been confirmed on CKB yet');
          const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 120) : 'Payment';
          return send(201, saleView(await engine.createSale(b.id, amount, description)));
        }

        const sm = /^\/sales\/(\d+)(\/demo-pay)?$/.exec(sub);
        if (sm) {
          const sale = store.sale(Number(sm[1]));
          if (!sale || sale.business_id !== b.id) throw new HttpError(404, 'no such sale');
          if (req.method === 'GET' && !sm[2]) return send(200, saleView(sale));
          if (req.method === 'POST' && sm[2]) {
            if (!opts.demoCustomer) throw new HttpError(404, 'the test customer wallet is not enabled');
            await readJson(req);
            if (!payLimit.take(clientOf(req))) throw new HttpError(429, 'too many test payments; wait a minute and try again');
            if (sale.status !== 'open') throw new HttpError(409, `this payment request is already ${sale.status}`);
            const r = await opts.demoCustomer.payInvoice(sale.invoice);
            return send(202, { paymentHash: r.paymentHash, status: r.status });
          }
        }

        const rm = /^\/shares\/(\d+)\/retry$/.exec(sub);
        if (req.method === 'POST' && rm) {
          requireAdmin(req, b);
          await readJson(req);
          const share = store.shareById(Number(rm[1]));
          if (!share || share.business_id !== b.id) throw new HttpError(404, 'no such share');
          try {
            engine.requeueShare(share.id);
          } catch (e) {
            throw new HttpError(409, (e as Error).message);
          }
          return send(202, { ok: true });
        }
      }

      throw new HttpError(404, 'not found');
    } catch (e) {
      if (res.headersSent) return void res.end();
      if (e instanceof HttpError) return send(e.status, { error: e.message });
      console.error(`[api] ${req.method} ${path}: ${(e as Error).stack ?? e}`);
      if (e instanceof FiberRpcError) return send(503, { error: 'the payment node did not respond; try again shortly' });
      return send(500, { error: 'something went wrong on the server' });
    }
  });

  server.listen(opts.port, opts.host ?? '127.0.0.1');
  return server;
}
