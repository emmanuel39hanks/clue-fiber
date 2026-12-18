"use client";

// Building blocks shared by the business pages: page gate, sales table, owners card, needs-attention list.
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ownerAmounts, payoutTone } from "@/lib/derive";
import { engine, EngineError, percent, type EngineState, type Sale } from "@/lib/engine";
import { ckb, timeAgo, useNow } from "@/lib/format";
import { useBusiness } from "./BusinessProvider";
import { EngineNotices } from "./EngineNotices";
import { Avatar, Card, EmptyState, IconTile, MiniSparkline, SalePill, SharePill, SkeletonCard, SkeletonStatCard, buttonClass } from "./ui";
import { useSession } from "./WalletProvider";

export const bizPath = (businessId: string, sub = "") => `/app/b/${encodeURIComponent(businessId)}${sub}`;

/** Loads the business, then renders the page with its live state; handles loading, not found and offline. */
export function BusinessGate({ children }: { children: (state: EngineState) => ReactNode }) {
  const { state, error, loading } = useBusiness();
  if (loading && !state) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonStatCard key={i} />
          ))}
        </div>
        <SkeletonCard rows={4} />
      </div>
    );
  }
  if (!state) {
    const notFound = error?.status === 404;
    return (
      <Card>
        <EmptyState title={notFound ? "There's no business at this address." : (error?.message ?? "The payment engine isn't reachable right now.")}>
          <Link href="/app" className={buttonClass.secondary}>
            Back to the console
          </Link>
        </EmptyState>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <EngineNotices state={state} />
      {children(state)}
    </div>
  );
}

/** For changes that need the admin: asks to connect or sign in with the admin wallet. */
export function AdminHint({ action }: { action: string }) {
  const { address, signedIn, connect, signIn, signingIn } = useSession();
  const { business, isDemo } = useBusiness();
  if (isDemo) return <p className="text-xs text-black/50">This is the public demo business, so {action} is turned off here. Create your own business to do it.</p>;
  if (!address)
    return (
      <p className="text-xs text-black/50">
        <button type="button" onClick={connect} className="font-medium text-accent hover:underline">
          Connect the admin wallet
        </button>{" "}
        to {action}.
      </p>
    );
  if (!signedIn)
    return (
      <p className="text-xs text-black/50">
        <button type="button" onClick={() => void signIn()} disabled={signingIn} className="font-medium text-accent hover:underline disabled:opacity-50">
          {signingIn ? "Check your wallet…" : "Sign in with your wallet"}
        </button>{" "}
        to {action}.
      </p>
    );
  return <p className="text-xs text-black/50">Only the business admin ({business?.adminAddress ? `${business.adminAddress.slice(0, 10)}…` : "another wallet"}) can {action}.</p>;
}

export function SalesTable({ sales, limit }: { sales: Sale[]; limit?: number }) {
  const now = useNow();
  const rows = limit ? sales.slice(0, limit) : sales;
  if (rows.length === 0) return null;
  return (
    <div>
      <div className="hidden grid-cols-[2fr_1fr_0.7fr_2fr_0.9fr] gap-3 border-b border-black/10 px-3 pb-3 md:grid">
        {["Payment", "Amount", "Split", "Owners", "Status"].map((h, i) => (
          <p key={h} className={`text-[10px] uppercase tracking-wider text-black/40 ${i === 1 || i === 4 ? "text-right" : ""}`}>
            {h}
          </p>
        ))}
      </div>
      {rows.map((s) => (
        <div key={s.id} className="grid grid-cols-1 gap-2 border-b border-black/10 px-3 py-3 transition-colors last:border-0 hover:bg-black/[0.02] md:grid-cols-[2fr_1fr_0.7fr_2fr_0.9fr] md:items-center md:gap-3 md:py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <IconTile tone={s.status === "paid" ? "paid" : s.status === "open" ? "moving" : "sale"} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-black">{s.description}</p>
              <p className="text-[10px] text-black/40">
                #{s.id}
                {now ? ` · ${timeAgo(s.paidAt ?? s.createdAt, now)}` : ""}
              </p>
            </div>
          </div>
          <p className="text-sm font-medium text-black tabular-nums md:text-right">{ckb(s.amount)}</p>
          <p className="hidden text-xs text-black/50 md:block">{s.tableVersion ? `v${s.tableVersion}` : "—"}</p>
          <div className="flex flex-wrap gap-1.5">
            {s.shares.length === 0 ? (
              <span className="text-xs text-black/30">{s.status === "open" ? "Waiting for payment" : "—"}</span>
            ) : (
              s.shares.map((sh) => {
                const tone = payoutTone(sh);
                const cls = tone === "paid" ? "bg-emerald-50 text-emerald-700" : tone === "attention" ? "bg-red-50 text-red-600" : tone === "held" ? "bg-black/5 text-black/60" : "bg-blue-50 text-blue-700";
                return (
                  <span key={sh.id} className={`rounded-lg px-2 py-0.5 text-[11px] font-medium tabular-nums ${cls}`} title={`${sh.ownerName}: ${sh.status}`}>
                    {sh.ownerName} {ckb(sh.amount)}
                  </span>
                );
              })
            )}
          </div>
          <div className="md:text-right">
            <SalePill status={s.status} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OwnersCard({ state, businessId }: { state: EngineState; businessId: string }) {
  const owners = state.table?.owners ?? [];
  return (
    <Card title="Owners" action={<Link href={bizPath(businessId, "/owners")} className="text-xs font-medium text-accent hover:underline">View all</Link>}>
      {owners.length === 0 ? (
        <EmptyState title="No split published yet" />
      ) : (
        <div className="flex flex-col gap-1">
          {owners.map((o, i) => {
            const t = state.totals.find((x) => x.ownerId === o.id);
            return (
              <Link key={o.id} href={bizPath(businessId, `/owners/${encodeURIComponent(o.id)}`)} className="flex items-center gap-3 rounded-xl border-b border-black/10 px-1 py-2.5 transition-colors last:border-0 hover:bg-black/[0.02]">
                <Avatar name={o.name} index={i} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-black">{o.name}</p>
                  <p className="text-[10px] text-black/40">{percent(o.bps)} of every payment</p>
                </div>
                <MiniSparkline data={ownerAmounts(state, o.id)} width={56} height={18} />
                <p className="w-[84px] text-right text-xs font-semibold text-emerald-600 tabular-nums">{ckb(t?.paid ?? "0")}</p>
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function NeedsAttention({ state }: { state: EngineState }) {
  const { businessId, isAdmin } = useBusiness();
  const { signIn } = useSession();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const items = state.sales.flatMap((s) => s.shares.filter((x) => x.status === "failed" || x.status === "unknown").map((x) => ({ sale: s, share: x })));

  const retry = async (id: number) => {
    setBusy(id);
    setError(null);
    try {
      await engine.retryShare(businessId, id);
    } catch (e) {
      if (e instanceof EngineError && e.status === 401) {
        setError("Your session expired. Sign in with your wallet again.");
        void signIn();
      } else setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title="Needs attention">
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600" aria-hidden="true">
            ✓
          </span>
          <p className="text-xs text-black/40">Every payout went through.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-black/50">A payout marked &ldquo;Needs a check&rdquo; may have reached its owner, so Clue won&apos;t resend it on its own. Check the owner&apos;s node, then retry.</p>
          {items.map(({ sale, share }) => (
            <div key={share.id} className="flex items-center gap-3 border-b border-black/10 py-2.5 last:border-0">
              <IconTile tone="attention" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-black">
                  {share.ownerName} · {ckb(share.amount)} from {sale.description}
                </p>
                {share.error && (
                  <p className="truncate text-[10px] text-black/40" title={share.error}>
                    {share.error}
                  </p>
                )}
              </div>
              {isAdmin ? (
                <button type="button" onClick={() => void retry(share.id)} disabled={busy === share.id} className="rounded-lg border border-black/10 px-2.5 py-1 text-xs font-medium hover:bg-black/[0.03] disabled:opacity-50">
                  {busy === share.id ? "Retrying…" : "Retry"}
                </button>
              ) : (
                <SharePill status={share.status} />
              )}
            </div>
          ))}
          {!isAdmin && <AdminHint action="retry payouts" />}
          {error && (
            <p className="text-xs text-red-500" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
