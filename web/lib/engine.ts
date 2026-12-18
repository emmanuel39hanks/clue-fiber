// Typed client for the Clue engine API. Read endpoints are public; changes need the wallet session token.

function engineUrl(): string {
  const configured = process.env.NEXT_PUBLIC_ENGINE_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_ENGINE_URL must be set for production builds: it is the URL of the Clue engine API.");
  }
  return "http://127.0.0.1:8787";
}

export const ENGINE_URL = engineUrl();
export const DEMO_BUSINESS_ID = "demo";

export type ShareStatus = "pending" | "sending" | "inflight" | "success" | "failed" | "unknown" | "held";
export type SaleStatus = "open" | "paid" | "expired" | "cancelled";

/** An owner in a split. `pubkey` is the owner's Fiber node; without one, their shares are held until they add it. */
export type Owner = { id: string; name: string; address?: string | null; pubkey: string | null; bps: number };

export type Share = {
  id: number;
  ownerId: string;
  ownerName: string;
  bps: number;
  amount: string;
  status: ShareStatus;
  paymentHash: string | null;
  attempts: number;
  error: string | null;
  settledAt: number | null;
};

export type Sale = {
  id: number;
  amount: string;
  description: string;
  status: SaleStatus;
  invoice: string;
  paymentHash: string;
  tableVersion: number | null;
  createdAt: number;
  expiresAt: number;
  paidAt: number | null;
  shares: Share[];
};

export type OwnerTotals = {
  ownerId: string;
  ownerName: string;
  paid: string;
  onTheWay: string;
  needsAttention: string;
  shares: number;
};

export type TableVersion = { version: number; owners: Owner[]; source: string; created_at: number };

export type EngineState = {
  business?: { pubkey: string | null };
  table: { version: number; source: string; owners: Owner[] } | null;
  tableHistory: TableVersion[];
  totals: OwnerTotals[];
  channels?: { peer: string; ready: boolean; canSend: string; canReceive: string }[] | null;
  sales: Sale[];
  engine: { lastError: string | null; tableError: string | null; demoCustomer: boolean };
  maxSale: string;
};

export type BusinessStatus = "draft" | "pending" | "active";
export type Business = {
  id: string;
  name: string;
  status: BusinessStatus;
  adminAddress: string | null;
  typeArgs: string | null;
  registryTxHash: string | null;
};

export type Registry = {
  typeArgs: string;
  outPoint: { txHash: string; index: number | string };
  version: number;
  owners: Owner[];
};

export type Me = { address: string; businesses: { id: string; name: string; status: BusinessStatus; role: "admin" }[] };

export class EngineError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// --- wallet session ---

const SESSION_KEY = "clue-session";
export type Session = { token: string; address: string };

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const s = JSON.parse(window.localStorage.getItem(SESSION_KEY) ?? "null") as Session | null;
    return s?.token && s.address ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
}

async function request<T>(path: string, init?: { method?: string; body?: unknown; auth?: boolean }): Promise<T> {
  const method = init?.method ?? "GET";
  const headers: Record<string, string> = {};
  // The engine only accepts JSON bodies on POST, so every POST says so, even without a body.
  if (method !== "GET") headers["content-type"] = "application/json";
  const session = init?.auth ? getSession() : null;
  if (session) headers.authorization = `Bearer ${session.token}`;
  let res: Response;
  try {
    res = await fetch(`${ENGINE_URL}${path}`, {
      method,
      headers,
      body: method === "GET" ? undefined : JSON.stringify(init?.body ?? {}),
      cache: "no-store",
    });
  } catch {
    throw new EngineError(0, "The payment engine isn't reachable right now. Try again in a minute.");
  }
  // An expired or rejected session is forgotten, so the app asks the wallet to sign in again.
  if (res.status === 401 && init?.auth) clearSession();
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new EngineError(res.status, data?.error ?? `Request failed (HTTP ${res.status})`);
  return data as T;
}

const b = (id: string) => `/api/businesses/${encodeURIComponent(id)}`;

export const engine = {
  challenge: (address: string) => request<{ message: string }>("/api/auth/challenge", { method: "POST", body: { address } }),
  verify: (address: string, message: string, signature: { signature: string; identity: string; signType: string }) =>
    request<Session>("/api/auth/verify", { method: "POST", body: { address, message, signature } }),
  me: () => request<Me>("/api/me", { auth: true }),

  createBusiness: (name: string) => request<{ id: string }>("/api/businesses", { method: "POST", body: { name }, auth: true }),
  business: (id: string) => request<Business>(b(id)),
  state: (id: string) => request<EngineState>(`${b(id)}/state`),
  registry: (id: string) => request<Registry | null>(`${b(id)}/registry`),
  registerRegistry: (id: string, typeArgs: string, txHash: string) =>
    request<{ status: BusinessStatus }>(`${b(id)}/registry`, { method: "POST", body: { typeArgs, txHash }, auth: true }),

  createSale: (id: string, amount: string, description: string) =>
    request<Sale>(`${b(id)}/sales`, { method: "POST", body: { amount, description }, auth: true }),
  demoPay: (id: string, saleId: number) => request<{ paymentHash: string; status: string }>(`${b(id)}/sales/${saleId}/demo-pay`, { method: "POST" }),
  retryShare: (id: string, shareId: number) => request<{ ok: true }>(`${b(id)}/shares/${shareId}/retry`, { method: "POST", auth: true }),
  eventsUrl: (id: string) => `${ENGINE_URL}${b(id)}/events`,
};

export const explorerTx = (txHash: string) => `https://testnet.explorer.nervos.org/transaction/${txHash}`;
export const explorerAddress = (address: string) => `https://testnet.explorer.nervos.org/address/${address}`;
export const FAUCET_URL = "https://faucet.nervos.org";

export const percent = (bps: number) => `${(bps / 100).toLocaleString("en", { maximumFractionDigits: 2 })}%`;
