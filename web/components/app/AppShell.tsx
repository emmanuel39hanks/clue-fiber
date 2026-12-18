"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ENGINE_URL } from "@/lib/engine";
import { useEngine } from "./EngineProvider";

function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname();
  const active = href === "/app" ? path === "/app" : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors ${
        active ? "bg-white text-black" : "text-white/75 hover:text-white"
      }`}
    >
      {children}
    </Link>
  );
}

function LiveDot() {
  const { live, error } = useEngine();
  const label = error ? "Engine offline" : live ? "Live" : "Connecting";
  return (
    <span className="flex items-center gap-2 text-xs text-white/70" role="status">
      <span
        className={`h-2 w-2 rounded-full ${error ? "bg-[#f28b82]" : live ? "bg-[#81c995]" : "bg-white/40"}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

function OfflineNotice() {
  const { error, refresh } = useEngine();
  if (!error || error.status !== 0) return null;
  return (
    <div className="mx-auto mt-6 max-w-[1180px] px-4 md:px-8">
      <div className="flex flex-col gap-3 rounded-[16px] border border-[#f3c5c0] bg-[#fdf3f2] p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-medium">The payment engine isn&apos;t reachable right now.</p>
          <p className="mt-1 text-sm text-black/65">Try again in a minute. This page reconnects by itself.</p>
          {process.env.NODE_ENV === "development" && (
            <p className="mt-2 text-xs text-black/50">
              Development: expected the engine at <code className="rounded bg-black/5 px-1">{ENGINE_URL}</code>. Start it from{" "}
              <code className="rounded bg-black/5 px-1">engine/</code> with <code className="rounded bg-black/5 px-1">npm start</code>.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="shrink-0 rounded-[10px] bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/85"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state } = useEngine();
  const owners = state?.table?.owners ?? [];
  return (
    <div className="min-h-screen bg-mist">
      <header className="bg-black">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-5">
            <Link href="/" aria-label="Clue home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/white-logo.svg" alt="Clue" className="h-6 w-auto" />
            </Link>
            <span className="hidden rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-white/60 sm:inline">Testnet</span>
          </div>
          <LiveDot />
        </div>
        <nav aria-label="App" className="mx-auto flex max-w-[1180px] gap-1 overflow-x-auto px-3 pb-3 md:px-7">
          {/* The active link depends on the URL, which is only known at request time. */}
          <Suspense fallback={null}>
            <NavLink href="/app">Sales</NavLink>
            <NavLink href="/app/split">Split</NavLink>
            {owners.map((o) => (
              <NavLink key={o.id} href={`/app/owner/${o.id}`}>
                {o.name}
              </NavLink>
            ))}
          </Suspense>
        </nav>
      </header>
      <OfflineNotice />
      <main className="mx-auto max-w-[1180px] px-4 pb-20 pt-8 md:px-8 md:pt-10">{children}</main>
    </div>
  );
}

/** Card used across the app: white, soft border, 20px radius like the landing page. */
export function Panel({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] border border-black/10 bg-white p-5 md:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-display text-xl font-medium tracking-[-0.02em]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="font-display text-[32px] font-medium leading-[100%] tracking-[-0.03em] md:text-[44px]">{title}</h1>
      {sub && <p className="mt-3 max-w-[640px] leading-6 text-black/60">{sub}</p>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <p className="py-10 text-center text-sm text-black/50" role="status">
      {label}…
    </p>
  );
}
