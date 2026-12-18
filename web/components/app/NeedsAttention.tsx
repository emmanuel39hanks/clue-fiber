"use client";

import { useState, type FormEvent } from "react";
import { ckb, engine, EngineError, setAdminToken, type Sale } from "@/lib/engine";
import { ShareChip } from "./StatusChip";

function AdminTokenForm({ rejected, onSaved }: { rejected: boolean; onSaved: () => void }) {
  const [token, setToken] = useState("");
  const save = (e: FormEvent) => {
    e.preventDefault();
    setAdminToken(token.trim());
    onSaved();
  };
  return (
    <form onSubmit={save} className="mt-3 flex flex-col gap-2 rounded-[12px] bg-mist p-3 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1 text-xs">
        <span className={rejected ? "text-[#a1271b]" : "text-black/60"}>
          {rejected ? "That token was not accepted. Enter the admin token again." : "Retrying a payout needs this engine's admin token."}
        </span>
        <input
          type="password"
          required
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="rounded-[8px] border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </label>
      <button type="submit" className="rounded-[8px] bg-black px-3 py-2 text-xs font-medium text-white">
        Save for this session
      </button>
    </form>
  );
}

/** Shares that failed, or whose outcome is unknown, with a manual retry. */
export function NeedsAttention({ sales }: { sales: Sale[] }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needToken, setNeedToken] = useState(false);
  const [tokenRejected, setTokenRejected] = useState(false);
  const [usedToken, setUsedToken] = useState(false);
  const items = sales.flatMap((s) => s.shares.filter((x) => x.status === "failed" || x.status === "unknown").map((x) => ({ sale: s, share: x })));

  if (items.length === 0) {
    return <p className="text-sm text-black/50">Nothing needs attention. Every share has been paid or is on its way.</p>;
  }

  const retry = async (id: number) => {
    setBusy(id);
    setError(null);
    try {
      await engine.retryShare(id);
      setTokenRejected(false);
    } catch (e) {
      if (e instanceof EngineError && e.status === 401) {
        // The client forgets a rejected token, so ask again.
        setTokenRejected(usedToken);
        setNeedToken(true);
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <p className="mb-3 text-sm text-black/60">
        A share marked &ldquo;needs a check&rdquo; may or may not have reached its owner, so Clue won&apos;t resend it on its own. Check the owner&apos;s node first, then retry.
      </p>
      <ul className="flex flex-col gap-2">
        {items.map(({ sale, share }) => (
          <li key={share.id} className="flex flex-col gap-2 rounded-[12px] border border-black/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm">
                <span className="font-medium">{share.ownerName}</span> · {ckb(share.amount)} from sale #{sale.id}
              </p>
              {share.error && <p className="truncate text-xs text-black/50" title={share.error}>{share.error}</p>}
            </div>
            <div className="flex items-center gap-2">
              <ShareChip status={share.status} />
              <button
                type="button"
                onClick={() => void retry(share.id)}
                disabled={busy === share.id}
                className="rounded-[8px] border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/[0.03] disabled:opacity-50"
              >
                {busy === share.id ? "Retrying…" : "Retry"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-sm text-[#a1271b]" role="alert">{error}</p>}
      {needToken && (
        <AdminTokenForm
          rejected={tokenRejected}
          onSaved={() => {
            setNeedToken(false);
            setUsedToken(true);
          }}
        />
      )}
    </div>
  );
}
