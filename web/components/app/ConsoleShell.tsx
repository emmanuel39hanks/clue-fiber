"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { payouts } from "@/lib/derive";
import { ckb, timeAgo, truncate, useNow } from "@/lib/format";
import { BusinessProvider, useBusinessOptional } from "./BusinessProvider";
import { ConsoleNav, useActivePage } from "./ConsoleNav";
import { useSession } from "./WalletProvider";

/** Closes a popover on outside click or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function LiveIndicator() {
  const biz = useBusinessOptional();
  if (!biz) return null;
  const { live, error, state } = biz;
  const [label, dot] = live ? ["Live", "bg-emerald-500"] : error && !state ? ["Offline", "bg-red-500"] : ["Reconnecting", "bg-amber-500"];
  return (
    <span className="hidden items-center gap-2 rounded-xl bg-black/5 px-3 py-1.5 text-xs font-medium text-black/70 lg:flex" role="status">
      <span className={`h-2 w-2 rounded-full ${dot} ${live ? "animate-pulse" : ""}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function Notifications() {
  const biz = useBusinessOptional();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  const ref = useDismiss(open, () => setOpen(false));
  if (!biz) return null;
  const items = biz.state ? payouts(biz.state).slice(0, 6) : [];
  const unseen = items.some((p) => p.at > seenAt);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          if (!open) setSeenAt(Date.now());
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-label={`Payout notifications${unseen ? ", new payouts" : ""}`}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-black/5 text-black/60 transition-colors hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M13.5 6.75a4.5 4.5 0 10-9 0C4.5 12 2.25 13.5 2.25 13.5h13.5S13.5 12 13.5 6.75z" />
          <path d="M10.3 15.75a1.5 1.5 0 01-2.6 0" />
        </svg>
        {unseen && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-black/10 bg-white">
          <div className="border-b border-black/10 px-4 py-3">
            <p className="text-sm font-semibold text-black">Payouts</p>
          </div>
          <div className="max-h-[320px] overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-black/30">No payouts yet</p>
            ) : (
              items.map((p) => (
                <div key={p.share.id} className="border-b border-black/10 px-4 py-3 last:border-0">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        p.share.status === "success" ? "bg-emerald-500" : p.share.status === "failed" || p.share.status === "unknown" ? "bg-red-500" : p.share.status === "held" ? "bg-black/30" : "bg-blue-500"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-black">
                        {p.share.ownerName} {p.share.status === "success" ? "received" : "is owed"} {ckb(p.share.amount)}
                      </p>
                      <p className="mt-1 text-xs text-black/40">
                        {p.sale.description}
                        {now ? ` · ${timeAgo(p.at, now)}` : ""}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="border-t border-black/10 px-4 py-2.5">
            <Link href={`/app/b/${encodeURIComponent(biz.businessId)}/activity`} onClick={() => setOpen(false)} className="block w-full text-center text-xs font-medium text-black/60 transition-colors hover:text-black">
              View all activity
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function WalletButton() {
  const { address, signedIn, connect, disconnect, signIn, signingIn, walletName } = useSession();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  if (!address) {
    return (
      <button type="button" onClick={connect} className="rounded-xl bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-black/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Connect wallet
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-xl bg-black/5 px-3 py-1.5 transition-colors hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        title={address}
      >
        <span className={`h-2 w-2 rounded-full ${signedIn ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden="true" />
        <span className="font-mono text-xs font-medium text-black">{truncate(address, 7, 4)}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[260px] overflow-hidden rounded-xl border border-black/10 bg-white">
          <div className="border-b border-black/10 px-4 py-3">
            <p className="text-xs text-black/40">{walletName ?? "Wallet"} · CKB testnet</p>
            <p className="mt-1 break-all font-mono text-[11px] text-black">{address}</p>
          </div>
          <div className="py-1">
            {!signedIn && (
              <button type="button" onClick={() => void signIn().then(() => setOpen(false))} disabled={signingIn} className="w-full px-4 py-2.5 text-left text-sm text-black hover:bg-[#F8F9FA] disabled:opacity-50">
                {signingIn ? "Check your wallet…" : "Sign in with this wallet"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(address);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="w-full px-4 py-2.5 text-left text-sm text-black hover:bg-[#F8F9FA]"
            >
              {copied ? "Copied" : "Copy address"}
            </button>
            <div className="my-1 border-t border-black/10" />
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                disconnect();
              }}
              className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50"
            >
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { current } = useActivePage();

  return (
    <div className="fixed inset-0 z-50 flex min-h-screen overflow-hidden bg-[#F8F9FA] font-body">
      <a href="#console-main" className="sr-only z-[60] rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:absolute focus:left-3 focus:top-3">
        Skip to content
      </a>
      <ConsoleNav mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-black/10 bg-white px-4 md:h-[68px] md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-controls="console-nav"
              aria-expanded={mobileOpen}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-black/5 text-black md:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <path d="M2 4.5h14M2 9h14M2 13.5h14" />
              </svg>
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
              <span className="hidden text-black/30 sm:inline">Console</span>
              <span className="hidden text-black/20 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-black">{current.label}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <LiveIndicator />
            <Notifications />
            <WalletButton />
          </div>
        </header>
        <main id="console-main" className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-8 md:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** The console frame; inside /app/b/[businessId] it also opens that business's live connection. */
export function ConsoleShell({ children }: { children: ReactNode }) {
  const params = useParams<{ businessId?: string }>();
  const id = params.businessId ? decodeURIComponent(params.businessId) : null;
  if (!id) return <Frame>{children}</Frame>;
  return (
    <BusinessProvider key={id} businessId={id}>
      <Frame>{children}</Frame>
    </BusinessProvider>
  );
}

/** Shown while the console's URL-dependent parts load. */
export function ConsoleFallback() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F8F9FA]">
      <span className="text-sm text-black/40">Loading…</span>
    </div>
  );
}
