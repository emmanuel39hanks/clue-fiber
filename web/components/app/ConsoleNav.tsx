"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DEMO_BUSINESS_ID } from "@/lib/engine";
import { initials, truncate } from "@/lib/format";
import { useBusinessOptional } from "./BusinessProvider";
import { useSession } from "./WalletProvider";

const icon = (children: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const ICONS = {
  dashboard: icon(
    <>
      <rect x="2" y="2" width="7" height="7" rx="2" />
      <rect x="11" y="2" width="7" height="7" rx="2" />
      <rect x="2" y="11" width="7" height="7" rx="2" />
      <rect x="11" y="11" width="7" height="7" rx="2" />
    </>,
  ),
  sales: icon(
    <>
      <rect x="2.5" y="4" width="15" height="12" rx="2.5" />
      <path d="M2.5 8h15M6 12.5h3" />
    </>,
  ),
  owners: icon(
    <>
      <circle cx="7.5" cy="7" r="3" />
      <path d="M2.5 16.5c.6-2.6 2.6-4 5-4s4.4 1.4 5 4" />
      <circle cx="14" cy="6.5" r="2.25" />
      <path d="M14.5 11.5c1.6.3 2.7 1.5 3 3.3" />
    </>,
  ),
  split: icon(
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 2.5V10l5.3 5.3M10 10l-6.6 3.4" />
    </>,
  ),
  activity: icon(<path d="M2 10h3.5l2-5 3 10 2-5H18" />),
  home: icon(<path d="M3 9l7-6 7 6v8a1 1 0 01-1 1h-4v-5H8v5H4a1 1 0 01-1-1z" />),
  plus: icon(
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6.5v7M6.5 10h7" />
    </>,
  ),
};

export type NavItem = { label: string; href: string; icon: ReactNode; exact?: boolean };

export function useNavItems(): NavItem[] {
  const params = useParams<{ businessId?: string }>();
  const id = params.businessId;
  if (!id) {
    return [
      { label: "Overview", href: "/app", icon: ICONS.home, exact: true },
      { label: "New business", href: "/app/new", icon: ICONS.plus },
    ];
  }
  const base = `/app/b/${encodeURIComponent(id)}`;
  return [
    { label: "Dashboard", href: base, icon: ICONS.dashboard, exact: true },
    { label: "Payments", href: `${base}/sales`, icon: ICONS.sales },
    { label: "Owners", href: `${base}/owners`, icon: ICONS.owners },
    { label: "Split", href: `${base}/split`, icon: ICONS.split },
    { label: "Activity", href: `${base}/activity`, icon: ICONS.activity },
  ];
}

export function useActivePage() {
  const pathname = usePathname();
  const items = useNavItems();
  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));
  const current = items.find(isActive) ?? items[0]!;
  return { items, isActive, current };
}

/** Business switcher: the signed-in wallet's businesses, the public demo, and "create". */
function BusinessSwitcher() {
  const biz = useBusinessOptional();
  const { me } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  const name = biz ? (biz.business?.name ?? (biz.isDemo ? "Maple Court" : "Loading…")) : "Choose a business";
  const options = [
    ...(me?.businesses ?? []).map((b) => ({ id: b.id, name: b.name, note: b.status === "active" ? "Admin" : "Setting up" })),
    { id: DEMO_BUSINESS_ID, name: "Maple Court", note: "Public demo" },
  ];

  return (
    <div className="relative px-3 pt-4" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full items-center gap-3 rounded-xl bg-white/[0.06] px-3 py-2.5 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-[11px] font-semibold text-white" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-white">{name}</span>
          <span className="block text-[10px] text-white/40">{biz ? (biz.isDemo ? "Public demo" : biz.isAdmin ? "You're the admin" : "Viewing") : "No business open"}</span>
        </span>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={`shrink-0 text-white/40 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-3 right-3 top-full z-50 mt-2 overflow-hidden rounded-xl border border-black/10 bg-white" role="listbox">
          {options.map((o) => (
            <Link
              key={o.id}
              href={`/app/b/${encodeURIComponent(o.id)}`}
              onClick={() => setOpen(false)}
              role="option"
              aria-selected={biz?.businessId === o.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm text-black transition-colors hover:bg-[#F8F9FA]"
            >
              <span className="truncate">{o.name}</span>
              <span className="shrink-0 text-[10px] text-black/40">{o.note}</span>
            </Link>
          ))}
          <div className="my-1 border-t border-black/10" />
          <Link href="/app/new" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-[#F8F9FA]">
            + Create a business
          </Link>
        </div>
      )}
    </div>
  );
}

export function ConsoleNav({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  const { items, isActive } = useActivePage();
  const { address, walletName, connect, signedIn } = useSession();

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        id="console-nav"
        className={`fixed left-0 top-0 z-50 flex h-full w-[260px] flex-col bg-black transition-transform duration-300 md:static md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Console"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-6">
          <Link href="/" className="rounded font-display text-[26px] font-semibold leading-none tracking-[-0.03em] text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            Clue
          </Link>
          <button type="button" onClick={onClose} className="text-white/60 transition-colors hover:text-white md:hidden" aria-label="Close menu">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        <BusinessSwitcher />

        <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
          <p className="px-3 pb-2 text-[10px] uppercase tracking-widest text-white/30">Main</p>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              aria-current={isActive(item) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                isActive(item) ? "bg-white/15 font-medium text-white" : "text-white/50 hover:bg-white/5 hover:text-white/80"
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-4">
          {address ? (
            <div className="flex items-center gap-3 px-2 py-1">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-medium text-white" aria-hidden="true">
                {(walletName ?? "W").slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{walletName ?? "Wallet"}</p>
                <p className="truncate font-mono text-[10px] text-white/40" title={address}>
                  {truncate(address, 10, 6)}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${signedIn ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
                {signedIn ? "Signed in" : "Testnet"}
              </span>
            </div>
          ) : (
            <button type="button" onClick={connect} className="w-full rounded-xl bg-white px-3 py-2.5 text-sm font-medium text-black transition-colors hover:bg-white/90">
              Connect wallet
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
