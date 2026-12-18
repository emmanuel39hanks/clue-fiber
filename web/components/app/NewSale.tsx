"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ckb, engine, EngineError, type Sale } from "@/lib/engine";
import { useEngine } from "./EngineProvider";
import { InvoiceQR } from "./InvoiceQR";
import { Panel } from "./AppShell";
import { ShareList } from "./ShareList";
import { SaleChip } from "./StatusChip";

function elapsed(from: number, to: number) {
  const s = (to - from) / 1000;
  return s < 10 ? `${s.toFixed(2)} s` : `${Math.round(s)} s`;
}

function SaleProgress({ sale }: { sale: Sale }) {
  const { state } = useEngine();
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payStartedAt, setPayStartedAt] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);
  const allPaid = sale.shares.length > 0 && sale.shares.every((s) => s.status === "success");
  const lastSettled = Math.max(...sale.shares.map((s) => s.settledAt ?? 0));

  const payAsCustomer = async () => {
    setPaying(true);
    setPayError(null);
    setSlow(false);
    try {
      const r = await engine.payAsDemoCustomer(sale.id);
      if (r.status === "Failed") setPayError("The demo customer's payment failed. Try again in a moment.");
      else setPayStartedAt(Date.now());
    } catch (e) {
      if (e instanceof EngineError && e.status === 429) setPayError("Too many demo payments. Wait a minute and try again.");
      else setPayError(e instanceof Error ? e.message : String(e));
    } finally {
      setPaying(false);
    }
  };

  // If the invoice is still unpaid well after the demo payment was sent, say so instead of waiting silently.
  useEffect(() => {
    if (payStartedAt === null || sale.status !== "open") return;
    const t = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(t);
  }, [payStartedAt, sale.status]);

  return (
    <div className="grid gap-6 md:grid-cols-[260px_1fr]">
      <div className={sale.status === "open" ? "" : "opacity-40"}>
        <InvoiceQR invoice={sale.invoice} />
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-display text-3xl font-medium tracking-[-0.02em] tabular-nums">{ckb(sale.amount)}</p>
          <SaleChip status={sale.status} />
        </div>
        <p className="text-sm text-black/55">{sale.description}</p>

        {sale.status === "open" && (
          <div className="flex flex-col gap-3 rounded-[14px] bg-mist p-4">
            <p className="text-sm text-black/70">
              The customer scans this invoice with a Fiber wallet. When it&apos;s paid, each owner&apos;s share goes out straight away.
            </p>
            {state?.engine.demoCustomer && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void payAsCustomer()}
                  disabled={paying}
                  className="self-start rounded-[10px] bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/85 disabled:opacity-50"
                >
                  {paying ? "Paying…" : "Pay as demo customer (testnet node)"}
                </button>
                <p className="text-xs text-black/50">
                  Demo only: a customer node we run on testnet pays the invoice, so the whole flow can be tried from one screen.
                </p>
                {payError && <p className="text-sm text-[#a1271b]" role="alert">{payError}</p>}
                {slow && !payError && (
                  <p className="text-sm text-[#7a5300]" role="status">
                    The payment hasn&apos;t arrived yet. Testnet can be slow; if nothing changes, try paying again.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {sale.shares.length > 0 && (
          <div>
            <p className="mb-1 text-sm font-medium text-black/70">
              {allPaid && sale.paidAt
                ? `Every owner paid ${elapsed(sale.paidAt, lastSettled)} after the sale`
                : "Sending each owner their share"}
            </p>
            <ShareList shares={sale.shares} />
          </div>
        )}
      </div>
    </div>
  );
}

export function NewSale() {
  const { state } = useEngine();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Sale | null>(null);

  // Show the live version of the sale once it appears in the engine's state.
  const current = created ? (state?.sales.find((s) => s.id === created.id) ?? created) : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setCreated(await engine.createSale(amount.trim(), description.trim() || "Sale"));
      setAmount("");
      setDescription("");
    } catch (err) {
      setError(err instanceof EngineError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="New sale">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1.5 text-sm">
          <span className="text-black/60">Amount</span>
          <span className="flex items-center rounded-[10px] border border-black/15 bg-white focus-within:border-accent">
            <input
              required
              inputMode="decimal"
              pattern="^\d+(\.\d{1,8})?$"
              placeholder="4.50"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-[10px] bg-transparent px-3 py-2.5 tabular-nums outline-none"
              aria-describedby="amount-hint"
            />
            <span className="pr-3 text-black/45">CKB</span>
          </span>
        </label>
        <label className="flex flex-[1.4] flex-col gap-1.5 text-sm">
          <span className="text-black/60">What was sold</span>
          <input
            maxLength={120}
            placeholder="Flat white"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-[10px] border border-black/15 bg-white px-3 py-2.5 outline-none focus:border-accent"
          />
        </label>
        <button
          type="submit"
          disabled={busy || !state?.table}
          className="rounded-[10px] bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-black/85 disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create invoice"}
        </button>
      </form>
      <p id="amount-hint" className="mt-2 text-xs text-black/45">
        Testnet CKB, up to {state?.maxSale ?? "—"} CKB per sale on this demo.
      </p>
      {error && (
        <p className="mt-3 text-sm text-[#a1271b]" role="alert">
          {error}
        </p>
      )}
      {current && (
        <div className="mt-6 border-t border-black/[0.06] pt-6" aria-live="polite">
          <SaleProgress sale={current} />
        </div>
      )}
    </Panel>
  );
}
