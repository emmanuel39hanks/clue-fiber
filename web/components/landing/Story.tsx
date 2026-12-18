import VideoBand from "./VideoBand";
import { Check, Container, Heading, Lead } from "./ui";

const without = ["One owner collects all the rent", "Someone works out the shares by hand", "Everyone waits, and sometimes argues"];
const withClue = ["Each owner is paid the moment rent arrives", "The shares are written down once, and everyone can check them", "No spreadsheets, no chasing"];

function Cross() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="m3.5 3.5 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function Story() {
  return (
    <section className="py-8 md:py-12">
      <Container>
        <div className="rounded-[32px] bg-[#f5f6f8] p-6 md:p-12">
          <Heading className="max-w-[640px]">Co-owning shouldn’t mean chasing your share.</Heading>
          <Lead className="mt-4 max-w-[560px]">When money comes in once but belongs to several people, someone always ends up holding it.</Lead>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="rounded-[24px] border border-black/[0.06] bg-white/60 p-6">
              <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-black/55">Without Clue</h3>
              <ul className="mt-4 flex flex-col gap-3.5">
                {without.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-[15px] leading-6 text-black/60">
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-black/45">
                      <Cross />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[24px] bg-white p-6 shadow-[0_20px_50px_-30px_rgba(40,50,140,0.35)]">
              <h3 className="font-display text-xl font-medium tracking-[-0.02em]">With Clue</h3>
              <ul className="mt-4 flex flex-col gap-3.5">
                {withClue.map((t) => (
                  <li key={t} className="flex items-start gap-3 text-[15px] leading-6">
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8efff] text-accent">
                      <Check />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Container>
      <Container className="mt-6 md:mt-10">
        <VideoBand caption="One building. Three owners. No month-end maths." />
      </Container>
    </section>
  );
}
