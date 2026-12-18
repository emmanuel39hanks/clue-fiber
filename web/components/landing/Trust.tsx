"use client";

import { explorerTx } from "@/lib/engine";
import { useDemoBusiness } from "@/lib/useDemo";
import { Container, Heading, Lead } from "./ui";

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eef3ff] text-accent">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </span>
  );
}

/** The one section that names the technology, so the rest of the page can stay in plain words. */
export default function Trust() {
  const business = useDemoBusiness();
  const tx = business?.registryTxHash;

  return (
    <section className="py-8 md:py-12">
      <Container>
        <div className="rounded-[32px] bg-[#f5f6f8] p-6 md:p-12">
          <p className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-medium text-black/60">Under the hood</p>
          <Heading className="mt-4 max-w-[600px]">You can check the numbers</Heading>
          <Lead className="mt-4 max-w-[600px]">Clue doesn’t ask you to take its word for it. Payments travel over Fiber Network, and the split is kept somewhere everyone can look.</Lead>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <article className="rounded-[24px] bg-white p-6">
              <Icon>
                <path d="M4 6h16M4 12h16M4 18h10" />
              </Icon>
              <h3 className="mt-5 font-display text-xl font-medium tracking-[-0.02em]">The split is written on a public ledger</h3>
              <p className="mt-2 text-[15px] leading-6 text-black/60">Who owns what is recorded on CKB, a public blockchain. Every owner can read it, and nobody can quietly rewrite it.</p>
              <a
                href={tx ? explorerTx(tx) : "https://testnet.explorer.nervos.org"}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex text-sm font-medium text-black underline decoration-accent decoration-2 underline-offset-[6px]"
              >
                See it on the explorer
              </a>
            </article>
            <article className="rounded-[24px] bg-white p-6">
              <Icon>
                <rect x="4" y="10" width="16" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </Icon>
              <h3 className="mt-5 font-display text-xl font-medium tracking-[-0.02em]">Only you can change it</h3>
              <p className="mt-2 text-[15px] leading-6 text-black/60">Changes to the split are signed with your own wallet. Every version is kept, so there is always a history.</p>
            </article>
            <article className="rounded-[24px] bg-white p-6">
              <Icon>
                <path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z" />
                <path d="m9 12 2 2 4-4" />
              </Icon>
              <h3 className="mt-5 font-display text-xl font-medium tracking-[-0.02em]">Owners not set up yet? We hold their share</h3>
              <p className="mt-2 text-[15px] leading-6 text-black/60">If someone hasn’t added their payout details, their share waits and is sent as soon as they do.</p>
            </article>
          </div>
        </div>
      </Container>
    </section>
  );
}
