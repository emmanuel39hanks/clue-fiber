// Data helpers for the landing page: real recent splits from the public demo business, with a labelled example.
import type { Sale } from "./engine";

export type SplitOwner = { name: string; bps: number; amount: string };
export type Split = { id: number; description: string; amount: string; owners: SplitOwner[]; seconds: number | null };

/** Shown only when the demo has no finished sale yet or cannot be reached. Always labelled as an example. */
export const EXAMPLE_SPLIT: Split = {
  id: -1,
  description: "Unit 2A · December rent",
  amount: "12",
  owners: [
    { name: "Ama", bps: 5000, amount: "6" },
    { name: "Tomas", bps: 3000, amount: "3.6" },
    { name: "Lin", bps: 2000, amount: "2.4" },
  ],
  seconds: 0.4,
};

/** Paid sales whose every share has arrived, newest first, with how long the split took. */
export function splitsFrom(sales: Sale[], limit: number): Split[] {
  return sales
    .filter((s) => s.status === "paid" && s.shares.length > 0 && s.shares.every((sh) => sh.status === "success"))
    .slice(0, limit)
    .map((s) => {
      const last = Math.max(...s.shares.map((sh) => sh.settledAt ?? 0));
      const seconds = s.paidAt && last >= s.paidAt ? (last - s.paidAt) / 1000 : null;
      return {
        id: s.id,
        description: s.description,
        amount: s.amount,
        owners: s.shares.map((sh) => ({ name: sh.ownerName, bps: sh.bps, amount: sh.amount })),
        seconds,
      };
    });
}

/** 0.44 s becomes "0.4 s"; under 100 ms is shown in milliseconds. */
export function duration(seconds: number): string {
  return seconds < 0.1 ? `${Math.max(1, Math.round(seconds * 1000))} ms` : `${seconds.toFixed(1)} s`;
}

export const fixed2 = (amount: string | number) => Number(amount).toFixed(2);
