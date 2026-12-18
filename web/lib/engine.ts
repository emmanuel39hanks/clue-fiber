// Typed client for the Clue engine API (engine/src/server.ts).

function engineUrl(): string {
  const configured = process.env.NEXT_PUBLIC_ENGINE_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_ENGINE_URL must be set for production builds: it is the URL of the Clue engine API.");
  }
  return "http://127.0.0.1:8787";
}

export const ENGINE_URL = engineUrl();

export type ShareStatus = "pending" | "sending" | "inflight" | "success" | "failed" | "unknown";
export type SaleStatus = "open" | "paid" | "expired" | "cancelled";

export type Owner = { id: string; name: string; pubkey: string; bps: number };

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
  business: { pubkey: string | null };
  table: { version: number; source: string; owners: Owner[] } | null;
  tableHistory: TableVersion[];
  totals: OwnerTotals[];
  channels: { peer: string; ready: boolean; canSend: string; canReceive: string }[] | null;
  sales: Sale[];
  engine: { lastError: string | null; tableError: string | null; demoCustomer: boolean };
  maxSale: string;
};

export type OnchainTable = {
  outPoint: string;
  txHash: string;
  version: number;
  owners: Owner[];
  business: string;
} | null;

export class EngineError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const ADMIN_TOKEN_KEY = "clue-admin-token";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string) {
  window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken() {
  window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function request<T>(path: string, init?: { method?: string; body?: unknown; admin?: boolean }): Promise<T> {
  const method = init?.method ?? "GET";
  const headers: Record<string, string> = {};
  // The engine only accepts JSON bodies on POST, so every POST says so, even without a body.
  if (method !== "GET") headers["content-type"] = "application/json";
  const token = init?.admin ? getAdminToken() : null;
  if (token) headers["x-admin-token"] = token;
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
  // A rejected admin token is forgotten, so the token field shows again.
  if (res.status === 401 && init?.admin) clearAdminToken();
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new EngineError(res.status, data?.error ?? `Request failed (HTTP ${res.status})`);
  return data as T;
}

export const engine = {
  state: () => request<EngineState>("/api/state"),
  sale: (id: number) => request<Sale>(`/api/sales/${id}`),
  createSale: (amount: string, description: string) =>
    request<Sale>("/api/sales", { method: "POST", body: { amount, description } }),
  payAsDemoCustomer: (id: number) =>
    request<{ paymentHash: string; status: string }>(`/api/demo/pay/${id}`, { method: "POST" }),
  retryShare: (id: number) => request<{ ok: true }>(`/api/shares/${id}/retry`, { method: "POST", admin: true }),
  onchainTable: () => request<OnchainTable>("/api/ownership/onchain"),
  publishTable: (owners: Owner[]) =>
    request<{ txHash: string; version: number; note: string }>("/api/ownership", {
      method: "POST",
      body: { owners },
      admin: true,
    }),
  eventsUrl: () => `${ENGINE_URL}/api/events`,
};

export const explorerTx = (txHash: string) => `https://testnet.explorer.nervos.org/transaction/${txHash}`;

export const percent = (bps: number) => `${(bps / 100).toLocaleString("en", { maximumFractionDigits: 2 })}%`;

/** Formats a CKB amount string from the API for display, keeping full precision. */
export function ckb(amount: string): string {
  const [whole, frac] = amount.split(".");
  const grouped = Number(whole).toLocaleString("en");
  return `${grouped}${frac ? `.${frac}` : ""} CKB`;
}
