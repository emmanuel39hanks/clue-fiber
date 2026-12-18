"use client";

import Link from "next/link";
import { EXAMPLE_SPLIT, duration, fixed2, splitsFrom } from "@/lib/landing";
import { useDemoState } from "@/lib/useDemo";
import { Container, Heading, Lead } from "./ui";

/** Real recent payments at the public demo property, refreshed every few seconds. Falls back to a labelled example. */
export default function Live() {
  const { state, settled } = useDemoState(8000);
  const real = state ? splitsFrom(state.sales, 4) : [];
  const example = settled && real.length === 0;
  const rows = example ? [EXAMPLE_SPLIT] : real;
  const latest = rows[0]?.seconds ?? null;

  return (
    <section id="live" className="scroll-mt-24 py-20 md:py-28">
      <Container className="grid gap-10 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-16">
        <div>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-black/70">
            <span className={`h-2 w-2 rounded-full ${example || !settled ? "bg-black/25" : "bg-[#34c77b] shadow-[0_0_0_4px_rgba(52,199,123,0.18)]"}`} aria-hidden="true" />
            {example ? "Example" : "Live on testnet"}
          </p>
          <Heading className="mt-3">Running live, right now</Heading>
          <Lead className="mt-4">
            {example ? "The demo property is quiet or offline, so this is an example." : "The latest payments at our demo property, split between its owners as they arrive."}
          </Lead>
          <Link href="/app/b/demo" className="mt-6 inline-flex text-sm font-medium text-black underline decoration-accent decoration-2 underline-offset-[6px]">
            Try it yourself
          </Link>
        </div>

        <div>
          {latest !== null && (
            <div className="mb-6">
              <p className="font-display text-[64px] font-medium leading-none tracking-[-0.05em] md:text-[88px]">{duration(latest)}</p>
              <p className="mt-2 text-sm text-black/55">{example ? "an example of how fast everyone is paid" : "for every owner to be paid on the latest payment"}</p>
            </div>
          )}
          <ol className="flex flex-col gap-2" aria-live="polite">
            {!settled
              ? [0, 1, 2].map((i) => <li key={i} className="h-[72px] animate-pulse rounded-[18px] bg-black/[0.04]" />)
              : rows.map((r) => (
                  <li key={r.id} className="grid items-center gap-3 rounded-[18px] border border-black/[0.07] bg-white px-5 py-4 md:grid-cols-[150px_1fr_auto] md:gap-5">
                    <div>
                      <p className="font-display text-[26px] font-medium leading-none tracking-[-0.03em]">
                        {fixed2(r.amount)}
                        <span className="ml-1 text-sm font-normal tracking-normal text-black/45">CKB</span>
                      </p>
                      <p className="mt-1 truncate text-xs text-black/45">{r.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {r.owners.map((o) => (
                        <span key={o.name} className="rounded-full bg-[#eef3ff] px-3 py-1 text-sm">
                          <span className="text-black/55">{o.name}</span> <span className="font-medium">{fixed2(o.amount)}</span>
                        </span>
                      ))}
                    </div>
                    <p className="text-sm text-black/50 md:text-right">
                      {r.seconds !== null ? (
                        <>
                          paid in <span className="font-medium text-black">{duration(r.seconds)}</span>
                        </>
                      ) : (
                        "paid"
                      )}
                    </p>
                  </li>
                ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
