import { Container, Heading } from "./ui";

export const faqs = [
  { q: "Is this real money?", a: "Not yet. Clue is a testnet preview, so everything runs on test coins that have no value. It’s free to try." },
  { q: "What do I need to start?", a: "A free browser wallet. JoyID works with a passkey, so there is nothing to install. You’ll also need a few test coins, which a free faucet gives you." },
  { q: "Does the person paying need anything special?", a: "Today they pay a payment request from a compatible wallet. Paying from everyday wallets is on our roadmap." },
  { q: "What if an owner isn’t set up yet?", a: "Their share is held and sent as soon as they add their payout details. Nobody loses out." },
  { q: "Can we change who owns what?", a: "Yes. Publish a new split and it applies from the next payment. Every version is kept, so you can always see what changed and when." },
  { q: "Who runs the payment system?", a: "During the beta, Clue does. Businesses running their own is planned." },
];

export default function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 py-20 md:py-28">
      <Container className="grid gap-10 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-16">
        <Heading>Questions, answered</Heading>
        <div className="flex flex-col gap-2">
          {faqs.map((f) => (
            <details key={f.q} className="group rounded-[18px] bg-[#f5f6f8] px-5 py-4">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-[15px] font-medium md:text-base">
                {f.q}
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="faq-plus shrink-0 text-black/50 transition-transform">
                  <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </summary>
              <p className="mt-3 max-w-[560px] text-[15px] leading-6 text-black/60">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
