"use client";

import { useEffect, useState, type FormEvent } from "react";
import { engine, EngineError, type Sale } from "@/lib/engine";
import { ckb, seconds } from "@/lib/format";
import { splitDuration } from "@/lib/derive";
import { AdminHint } from "./business";
import { useBusiness } from "./BusinessProvider";
import { InvoiceQR } from "./InvoiceQR";
import { Avatar, Card, SalePill, SharePill, buttonClass, inputClass } from "./ui";
import { useSession } from "./WalletProvider";

function SaleProgress({ sale }: { sale: Sale }) {
  const { businessId, state } = useBusiness();
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payStartedAt, setPayStartedAt] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);
  const took = splitDuration(sale);

  const pay = async () => {
    setPaying(true);
    setPayError(null);
    setSlow(false);
    try {
      const r = await engine.demoPay(businessId, sale.id);
      if (r.status === "Failed") setPayError("The test payment failed. Try again in a moment.");
      else setPayStartedAt(Date.now());
    } catch (e) {
      if (e instanceof EngineError && e.status === 429) setPayError("Too many test payments. Wait a minute and try again.");
      else setPayError(e instanceof Error ? e.message : String(e));
    } finally {
      setPaying(false);
    }
  };

  useEffect(() => {
    if (payStartedAt === null || sale.status !== "open") return;
    const t = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(t);
  }, [payStartedAt, sale.status]);

  const owners = state?.table?.owners ?? [];

  return (
    <div className="grid gap-6 md:grid-cols-[240px_1fr]">
      <div className={sale.status === "open" ? "" : "opacity-40"}>
        <InvoiceQR invoice={sale.invoice} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-3xl font-bold text-black tabular-nums">{ckb(sale.amount)}</p>
          <SalePill status={sale.status} />
        </div>
        <p className="-mt-2 text-sm text-black/50">
          {sale.description} · payment #{sale.id}
        </p>

        {sale.status === "open" && (
          <div className="flex flex-col gap-3 rounded-[16px] border border-accent/20 bg-accent/[0.06] p-4">
            <p className="text-sm text-black/70">The payer scans this request with a Fiber wallet. The moment it&apos;s paid, every owner&apos;s share goes out.</p>
            {state?.engine.demoCustomer && (
              <div className="flex flex-col gap-2">
                <button type="button" onClick={() => void pay()} disabled={paying} className={`${buttonClass.primary} self-start`}>
                  {paying ? "Paying…" : "Pay as test customer"}
                </button>
                <p className="text-xs text-black/45">A test tenant we run pays this request, so you can try the whole flow from here. Testnet only.</p>
                {payError && (
                  <p className="text-sm text-red-500" role="alert">
                    {payError}
                  </p>
                )}
                {slow && !payError && <p className="text-sm text-amber-600">The payment hasn&apos;t arrived yet. Testnet can be slow; if nothing changes, pay again.</p>}
              </div>
            )}
          </div>
        )}

        {sale.shares.length > 0 && (
          <div className="rounded-[16px] border border-black/10">
            <p className="border-b border-black/10 px-4 py-3 text-sm font-semibold text-black">{took !== null ? `Every owner paid ${seconds(took)} after the payment arrived` : "Paying each owner"}</p>
            {sale.shares.map((sh) => (
              <div key={sh.id} className="flex items-center gap-3 border-b border-black/10 px-4 py-2.5 last:border-0">
                <Avatar name={sh.ownerName} index={Math.max(0, owners.findIndex((o) => o.id === sh.ownerId))} size="sm" />
                <p className="min-w-0 flex-1 truncate text-sm text-black">{sh.ownerName}</p>
                <p className="text-sm font-medium text-black tabular-nums">{ckb(sh.amount)}</p>
                <SharePill status={sh.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function NewSale() {
  const { businessId, state, canSell } = useBusiness();
  const { signIn } = useSession();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Sale | null>(null);
  const current = created ? (state?.sales.find((s) => s.id === created.id) ?? created) : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setCreated(await engine.createSale(businessId, amount.trim(), description.trim() || "Payment"));
      setAmount("");
      setDescription("");
    } catch (err) {
      if (err instanceof EngineError && err.status === 401) {
        setError("Sign in with your wallet to take payments.");
        void signIn();
      } else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="New payment" sub="Create a payment request. When the payer pays, it's split to every owner.">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1.5 text-xs font-medium text-black/60">
          Amount
          <span className="relative">
            <input
              required
              inputMode="decimal"
              pattern="^\d+(\.\d{1,2})?$"
              placeholder="12.50"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputClass} pr-14 tabular-nums`}
              aria-describedby="amount-hint"
              disabled={!canSell}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-black/40">CKB</span>
          </span>
        </label>
        <label className="flex flex-[1.4] flex-col gap-1.5 text-xs font-medium text-black/60">
          What is it for
          <input maxLength={120} placeholder="Unit 2A, December rent" value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} disabled={!canSell} />
        </label>
        <button type="submit" disabled={busy || !state?.table || !canSell} className={buttonClass.primary}>
          {busy ? "Creating…" : "Create payment request"}
        </button>
      </form>
      <p id="amount-hint" className="mt-2 text-xs text-black/40">
        Testnet CKB, up to {state?.maxSale ?? "—"} CKB per payment.
      </p>
      {!canSell && (
        <div className="mt-2">
          <AdminHint action="take payments" />
        </div>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-500" role="alert">
          {error}
        </p>
      )}
      {current && (
        <div className="mt-6 border-t border-black/10 pt-6" aria-live="polite">
          <SaleProgress sale={current} />
        </div>
      )}
    </Card>
  );
}
