"use client";

import Link from "next/link";
import { Card, PageHeader, buttonClass } from "@/components/app/ui";
import { useSession } from "@/components/app/WalletProvider";
import { DEMO_BUSINESS_ID } from "@/lib/engine";
import { initials, truncate } from "@/lib/format";

function DemoCard() {
  return (
    <Link
      href={`/app/b/${DEMO_BUSINESS_ID}`}
      className="flex items-center gap-4 rounded-[20px] border border-black/10 bg-white p-5 transition-colors hover:border-black/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:rounded-[24px]"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black text-sm font-semibold text-white">CC</span>
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-black">Maple Court</p>
        <p className="text-xs text-black/50">Public demo: a building with three owners. Make a test payment and watch the rent split.</p>
      </div>
      <span className="text-sm font-medium text-accent">Open</span>
    </Link>
  );
}

export default function ConsoleHome() {
  const { address, signedIn, me, connect, signIn, signingIn, signInError } = useSession();

  if (!address) {
    return (
      <div className="mx-auto flex max-w-[640px] flex-col gap-6 py-6 md:py-12">
        <div className="rounded-[24px] bg-gradient-to-br from-black to-black/90 p-8 text-white md:p-10">
          <p className="text-sm text-white/60">Clue console</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] md:text-4xl">Connect your wallet</h1>
          <p className="mt-3 max-w-[440px] text-sm text-white/60">
            Your CKB wallet is your login. Use it to set up a business, record who owns what on CKB, and take payments that split to every owner.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={connect} className="rounded-[10px] bg-white px-5 py-3 text-sm font-medium text-black hover:bg-white/90">
              Connect wallet
            </button>
            <Link href={`/app/b/${DEMO_BUSINESS_ID}`} className="rounded-[10px] border border-white/20 px-5 py-3 text-sm font-medium text-white hover:bg-white/10">
              Explore the demo business
            </Link>
          </div>
          <p className="mt-6 text-xs text-white/40">Works with JoyID, MetaMask, UniSat and other wallets that support CKB testnet.</p>
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="mx-auto flex max-w-[640px] flex-col gap-6 py-6 md:py-12">
        <Card>
          <div className="flex flex-col items-start gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-sm font-semibold text-accent">{initials("Sign in")}</span>
            <div>
              <h1 className="font-display text-2xl font-bold text-black">Sign in with your wallet</h1>
              <p className="mt-1 text-sm text-black/50">
                Sign a short message to prove you own <span className="font-mono">{truncate(address, 10, 6)}</span>. It doesn&apos;t send a transaction or cost anything.
              </p>
            </div>
            <button type="button" onClick={() => void signIn()} disabled={signingIn} className={buttonClass.primary}>
              {signingIn ? "Check your wallet…" : "Sign message"}
            </button>
            {signInError && (
              <p className="text-sm text-red-500" role="alert">
                {signInError}
              </p>
            )}
          </div>
        </Card>
        <DemoCard />
      </div>
    );
  }

  const businesses = me?.businesses ?? [];
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <PageHeader
        title="Your businesses"
        sub="Businesses where this wallet is the admin."
        action={
          <Link href="/app/new" className={buttonClass.primary}>
            + New business
          </Link>
        }
      />
      {businesses.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/5 text-xl text-black/40" aria-hidden="true">
              +
            </span>
            <p className="text-base font-semibold text-black">Set up your first business</p>
            <p className="max-w-[380px] text-sm text-black/50">Name it, add the owners and their shares, and publish the split to CKB from your wallet. It takes about two minutes.</p>
            <Link href="/app/new" className={`${buttonClass.primary} mt-2`}>
              Create a business
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {businesses.map((b) => (
            <Link
              key={b.id}
              href={b.status === "active" ? `/app/b/${encodeURIComponent(b.id)}` : `/app/new?resume=${encodeURIComponent(b.id)}`}
              className="flex items-center gap-4 rounded-[20px] border border-black/10 bg-white p-5 transition-colors hover:border-black/20 md:rounded-[24px]"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-sm font-semibold text-white">{initials(b.name)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-black">{b.name}</p>
                <p className="text-xs text-black/50">{b.status === "active" ? "Active · you're the admin" : "Waiting for CKB to confirm the split"}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
      <div>
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-black/40">Try it first</p>
        <DemoCard />
      </div>
    </div>
  );
}
