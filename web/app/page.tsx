import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SplitDemo from "@/components/SplitDemo";
import { ArrowUpRight, BagIcon, CupIcon, MusicIcon, VideoIcon } from "@/components/icons";

const steps = [
  {
    title: "Pay in",
    body: "The business makes a sale and shows a Fiber invoice as a QR code. The customer pays it from a Fiber wallet, and the payment lands on a Fiber node the business runs itself.",
  },
  {
    title: "Split",
    body: "The business's own node reads the ownership table and sends every owner their share over Fiber. One small payment per owner, within seconds of the sale.",
  },
  {
    title: "See it",
    body: "Each owner has a live view of every share as it lands. The business sees every sale, every share and anything that needs a second look.",
  },
];

const audiences = [
  { icon: <CupIcon />, title: "Cafés and shops owned by friends", body: "Three partners, one till. Everyone sees their cut of every coffee." },
  { icon: <MusicIcon />, title: "Bands", body: "Door money and merch split between members the moment it's paid." },
  { icon: <VideoIcon />, title: "Creator collectives", body: "A channel run by several people, paid out by agreed shares." },
  { icon: <BagIcon />, title: "Partners in an online store", body: "Each order pays the founders, the designer and the supplier who takes a cut." },
];

const options = [
  {
    name: "Bank transfer at month end",
    body: "Owners wait weeks for their money, someone does the maths in a spreadsheet, and trust wears thin when the numbers are late.",
    tone: "muted",
  },
  {
    name: "A blockchain payment per sale",
    body: "Every sale pays a network fee and waits for a block. Splitting a small coffee three ways costs more than it's worth.",
    tone: "muted",
  },
  {
    name: "Fiber, with Clue",
    body: "Each share moves through a payment channel in seconds for a near-zero fee, so even a small sale can be split to every owner straight away.",
    tone: "accent",
  },
];

const faqs = [
  {
    q: "Where does the money sit?",
    a: "With the business, for a few seconds. Payments arrive at a Fiber node the business runs itself, and each share is sent straight on to its owner. Clue never holds customer money.",
  },
  {
    q: "What if an owner's node is offline?",
    a: "Clue retries the share automatically a few times. If it still can't be delivered, the money stays with the business and the share shows under \"Needs attention\", where it can be sent again once the owner is back. Nothing goes missing without anyone noticing.",
  },
  {
    q: "What does it cost?",
    a: "Fiber's routing fees are tiny. Clue's own pricing isn't set yet while it runs on testnet.",
  },
  {
    q: "Can I use it with real money today?",
    a: "Not yet. Clue is running on CKB testnet while it's being built, and test payments use test tokens that have no value.",
  },
];

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        {/* Hero */}
        <section
          className="relative overflow-hidden bg-black"
          style={{
            backgroundImage: "url('/rings-illustration.svg')",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "right -120px bottom -60px",
            backgroundSize: "auto 70%",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-black" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-6 pb-20 pt-[132px] md:grid-cols-[1.05fr_1fr] md:px-[116px] md:pb-[120px] md:pt-[180px]">
            <div className="flex flex-col items-start gap-6">
              <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-white/70">
                Testnet preview on Fiber Network
              </span>
              <h1 className="font-display text-[40px] font-medium leading-[100%] tracking-[-0.03em] text-white md:text-[64px]">
                Every sale, split to every owner in seconds.
              </h1>
              <p className="max-w-[520px] text-base leading-[1.6] text-white/75 md:text-lg">
                Clue pays a business&apos;s co-owners their share of each sale the moment it happens. The customer pays one Fiber invoice, and Fiber Network does the split.
              </p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/app"
                  className="flex items-center justify-center gap-2 rounded-[10px] bg-white px-4 py-3 text-sm font-medium text-black hover:bg-white/90"
                >
                  Open the app
                  <ArrowUpRight color="#000" />
                </Link>
                <a
                  href="#how-it-works"
                  className="flex items-center justify-center rounded-[10px] border border-white/20 bg-white/[0.03] px-4 py-3 text-sm font-medium text-white backdrop-blur-[12px] hover:bg-white/10"
                >
                  How it works
                </a>
              </div>
            </div>
            <SplitDemo />
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-24 bg-mist py-[72px] md:py-[120px]">
          <div className="mx-auto max-w-[1280px] px-6 md:px-[116px]">
            <h2 className="max-w-[640px] font-display text-[32px] font-medium leading-[100%] tracking-[-0.04em] md:text-5xl">
              From the till to every owner&apos;s wallet
            </h2>
            <p className="mt-5 max-w-[560px] leading-6 text-black/65">
              Set the shares once. After that, every payment follows the same three steps without anyone touching it.
            </p>
            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-4 rounded-[20px] border border-black/10 bg-white p-6">
                  <span className="flex h-[56px] w-[56px] items-center justify-center rounded-[12px] bg-black/[0.03] font-display text-[28px] font-medium text-accent">
                    {i + 1}
                  </span>
                  <h3 className="font-display text-2xl font-medium tracking-[-0.02em]">{s.title}</h3>
                  <p className="text-[15px] leading-6 text-black/65">{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-w-[720px] rounded-[14px] bg-black/[0.03] px-5 py-4 text-[15px] leading-6 text-black/65">
              <span className="font-medium text-black">Next, not built yet:</span> paying in and cashing out through Bitcoin Lightning, using Fiber&apos;s Cross-Chain Hub, so customers and owners can use the Lightning wallets they already have.
            </p>
          </div>
        </section>

        {/* Who it's for */}
        <section id="who" className="scroll-mt-24 bg-white py-[72px] md:py-[120px]">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-10 px-6 md:flex-row md:gap-16 md:px-[116px]">
            <div className="flex flex-col gap-5 md:max-w-[420px]">
              <h2 className="font-display text-[32px] font-medium leading-[100%] tracking-[-0.04em] md:text-5xl">
                For anything owned by more than one person
              </h2>
              <p className="leading-6 text-black/65">
                If several people share a business and it takes payments every day, Clue pays each of them as it goes, instead of once a month from a spreadsheet.
              </p>
            </div>
            <ul className="grid flex-1 gap-4 sm:grid-cols-2">
              {audiences.map((a) => (
                <li key={a.title} className="flex flex-col gap-3 rounded-[16px] bg-card p-6">
                  {a.icon}
                  <p className="font-medium">
                    {a.title}. <span className="font-normal text-black/60">{a.body}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Why Fiber */}
        <section id="why-fiber" className="scroll-mt-24 bg-mist py-[72px] md:py-[120px]">
          <div className="mx-auto max-w-[1280px] px-6 md:px-[116px]">
            <h2 className="max-w-[720px] font-display text-[32px] font-medium leading-[100%] tracking-[-0.04em] md:text-5xl">
              Why this only works on Fiber
            </h2>
            <p className="mt-5 max-w-[600px] leading-6 text-black/65">
              Splitting every sale means many small payments, all day. Here is how the usual ways of paying owners cope with that.
            </p>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {options.map((o) => (
                <div
                  key={o.name}
                  className={
                    o.tone === "accent"
                      ? "flex flex-col gap-3 rounded-[20px] bg-black p-6 text-white"
                      : "flex flex-col gap-3 rounded-[20px] border border-black/10 bg-white p-6"
                  }
                >
                  <h3 className={`font-display text-xl font-medium tracking-[-0.02em] ${o.tone === "accent" ? "text-accent-soft" : ""}`}>
                    {o.name}
                  </h3>
                  <p className={`text-[15px] leading-6 ${o.tone === "accent" ? "text-white/75" : "text-black/65"}`}>
                    {o.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Ownership on CKB */}
        <section
          className="relative overflow-hidden border-t border-[#262626] bg-black py-16 md:py-24"
          style={{
            backgroundImage: "url('/rings-illustration.svg')",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "right center",
            backgroundSize: "auto 100%",
          }}
        >
          <div className="relative mx-auto max-w-[1280px] px-6 md:px-[116px]">
            <div className="max-w-[600px] rounded-[20px] bg-black/60 md:bg-transparent">
              <h2 className="font-display text-[32px] font-medium leading-[100%] tracking-[-0.04em] text-white md:text-5xl">
                The split lives on CKB, where every owner can check it
              </h2>
              <p className="mt-6 leading-6 text-white/70">
                Who owns what share is kept as a record on CKB, the chain Fiber settles to. Any owner can look it up. Change it, say when a partner sells part of their share, and the next sale follows the new split. No side agreements, no arguing over the spreadsheet.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 bg-white py-[72px] md:py-[120px]">
          <div className="mx-auto grid max-w-[1280px] gap-10 px-6 md:grid-cols-[380px_1fr] md:gap-16 md:px-[116px]">
            <h2 className="font-display text-[32px] font-medium leading-[100%] tracking-[-0.04em] md:text-5xl">
              Questions owners ask first
            </h2>
            <div className="flex flex-col gap-3">
              {faqs.map((f) => (
                <details key={f.q} className="group rounded-[16px] bg-card px-6 py-5">
                  <summary className="flex cursor-pointer items-center justify-between gap-6 font-medium">
                    {f.q}
                    <span className="faq-plus text-2xl leading-none text-accent transition-transform" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-[640px] leading-6 text-black/65">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
