// Display helpers for the console.
import { useSyncExternalStore } from "react";

/** CKB amount string from the API ("12.5") as a number, for sums and charts. */
export const ckbNumber = (amount: string) => Number(amount) || 0;

/** A CKB number for display, with at most two decimals and grouping: 1,234.5 CKB. */
export function formatCkb(value: number, unit = true): string {
  const s = value.toLocaleString("en", { maximumFractionDigits: 2 });
  return unit ? `${s} CKB` : s;
}

/** A CKB amount string from the API for display. */
export const ckb = (amount: string) => formatCkb(ckbNumber(amount));

export const truncate = (s: string, head = 6, tail = 4) => (s.length <= head + tail + 1 ? s : `${s.slice(0, head)}…${s.slice(-tail)}`);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

export function timeAgo(ms: number, now: number): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(ms).toLocaleDateString("en", { month: "short", day: "numeric" });
}

export function seconds(ms: number): string {
  const s = ms / 1000;
  return s < 10 ? `${s.toFixed(2)}s` : `${Math.round(s)}s`;
}

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
const snapshot = () => Math.floor(Date.now() / 1000) * 1000;

/** The current time, updated every second on the client; 0 while prerendering. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}
