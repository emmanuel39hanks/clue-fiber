// Figures the console shows, derived from the engine's state. Everything here is computed from real
// sales and payouts the engine reports; nothing is simulated.
import type { EngineState, Sale, Share } from "./engine";
import { ckbNumber } from "./format";

export type Payout = { share: Share; sale: Sale; at: number };

/** Every owner payout, newest first. */
export function payouts(state: EngineState): Payout[] {
  return state.sales
    .flatMap((sale) => sale.shares.map((share) => ({ share, sale, at: share.settledAt ?? sale.paidAt ?? sale.createdAt })))
    .sort((a, b) => b.at - a.at);
}

export const paidSales = (state: EngineState) => state.sales.filter((s) => s.status === "paid");

/** Time from a sale being paid to its last owner being paid, for fully paid sales. */
export function splitDuration(sale: Sale): number | null {
  if (sale.status !== "paid" || !sale.paidAt || sale.shares.length === 0) return null;
  if (!sale.shares.every((s) => s.status === "success" && s.settledAt)) return null;
  return Math.max(...sale.shares.map((s) => s.settledAt!)) - sale.paidAt;
}

export function medianSplitTime(state: EngineState): number | null {
  const d = state.sales.map(splitDuration).filter((x): x is number => x !== null).sort((a, b) => a - b);
  if (d.length === 0) return null;
  const mid = Math.floor(d.length / 2);
  return d.length % 2 ? d[mid]! : (d[mid - 1]! + d[mid]!) / 2;
}

export function totals(state: EngineState) {
  const volume = paidSales(state).reduce((sum, s) => sum + ckbNumber(s.amount), 0);
  const paidOut = state.totals.reduce((sum, t) => sum + ckbNumber(t.paid), 0);
  const waiting = state.sales.filter((s) => s.status === "open").length;
  return { volume, paidOut, waiting, count: state.sales.length };
}

/** Cumulative CKB paid to owners over time, one point per settled payout, oldest first. */
export function paidSeries(state: EngineState): { at: number; value: number }[] {
  const settled = state.sales
    .flatMap((s) => s.shares)
    .filter((s) => s.status === "success" && s.settledAt)
    .sort((a, b) => a.settledAt! - b.settledAt!);
  let running = 0;
  return settled.map((s) => ({ at: s.settledAt!, value: (running += ckbNumber(s.amount)) }));
}

/** An owner's recent payout amounts, oldest first, for a sparkline. */
export function ownerAmounts(state: EngineState, ownerId: string, n = 12): number[] {
  return payouts(state)
    .filter((p) => p.share.ownerId === ownerId && p.share.status === "success")
    .slice(0, n)
    .map((p) => ckbNumber(p.share.amount))
    .reverse();
}

export type PayoutTone = "paid" | "moving" | "held" | "attention";
export function payoutTone(share: Share): PayoutTone {
  if (share.status === "success") return "paid";
  if (share.status === "held") return "held";
  if (share.status === "failed" || share.status === "unknown") return "attention";
  return "moving";
}
