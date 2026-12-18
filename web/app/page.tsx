import Link from "next/link";
import Footer from "@/components/Footer";
import HeroVideo from "@/components/HeroVideo";
import LiveSplits from "@/components/LiveSplits";
import Navbar from "@/components/Navbar";
import SplitDemo from "@/components/SplitDemo";
import { ArrowUpRight, BagIcon, CupIcon, MusicIcon, VideoIcon } from "@/components/icons";

const steps = [
  {
    title: "Set up your business",
    body: "Connect your wallet, add the owners and their shares. The split is saved on CKB, where every owner can check it.",
  },
  {
    title: "Take payments",
    body: "Create a sale and show the customer a QR code. They pay with Fiber.",
  },
  {
    title: "Everyone gets paid",
    body: "Each owner receives their share in under a second. No spreadsheets, no month-end transfers.",
  },
];

const audiences = [
  { icon: <CupIcon />, title: "Cafés and restaurants" },
  { icon: <MusicIcon />, title: "Bands and venues" },
  { icon: <VideoIcon />, title: "Creator teams" },
  { icon: <BagIcon />, title: "Shops with partners" },
];

const primaryButton =
  "inline-flex items-center gap-2 rounded-[12px] bg-white px-5 py-3.5 text-sm font-medium text-black transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const ghostButton =
  "inline-flex items-center rounded-[12px] border border-white/25 bg-white/[0.06] px-5 py-3.5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        {/* Hero */}
        <section className="relative flex h-[100svh] max-h-[900px] min-h-[600px] items-end overflow-hidden bg-[radial-gradient(120%_80%_at_80%_10%,#0b3085_0%,#000_60%)]">
          <HeroVideo />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/20" aria-hidden="true" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/40" aria-hidden="true" />
          <div className="relative mx-auto w-full max-w-[1200px] px-6 pb-16 pt-40 md:px-12 md:pb-24">
            <h1 className="max-w-[820px] font-display text-[52px] font-medium leading-[0.95] tracking-[-0.045em] text-white md:text-[96px]">
              Pay every owner, every sale.
            </h1>
            <p className="mt-6 max-w-[540px] text-lg leading-7 text-white/80 md:text-xl">
              Clue splits each payment your business takes between its owners, and pays them in seconds.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/app" className={primaryButton}>
                Get started
                <ArrowUpRight color="#000" />
              </Link>
              <Link href="/app/b/demo" className={ghostButton}>
                Try the demo
              </Link>
            </div>
            <p className="mt-6 text-xs text-white/55">Live on Fiber Network and CKB testnet. No real money moves yet.</p>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="bg-white py-20 md:py-28">
          <div className="mx-auto max-w-[1200px] px-6 md:px-12">
            <h2 className="font-display text-[40px] font-medium leading-[1] tracking-[-0.04em] md:text-[56px]">How it works</h2>
            <div className="mt-12 grid items-start gap-12 lg:grid-cols-[1fr_minmax(0,520px)]">
              <ol className="flex flex-col gap-3">
                {steps.map((s, i) => (
                  <li key={s.title} className="flex gap-5 rounded-[20px] border border-black/[0.08] bg-[#fafafa] p-6">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black font-display text-base text-white">{i + 1}</span>
                    <div>
                      <p className="font-display text-xl font-medium tracking-[-0.02em] md:text-2xl">{s.title}</p>
                      <p className="mt-1.5 max-w-[460px] text-[15px] leading-6 text-black/60">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="rounded-[24px] bg-black p-3">
                <SplitDemo />
              </div>
            </div>
          </div>
        </section>

        {/* Live on testnet */}
        <section id="live" className="bg-[#f5f6f8] py-20 md:py-24">
          <div className="mx-auto max-w-[1200px] px-6 md:px-12">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="font-display text-[40px] font-medium leading-[1] tracking-[-0.04em] md:text-[56px]">Running live</h2>
                <p className="mt-3 max-w-[480px] text-black/60">The latest sales at our demo café, paid and split on Fiber testnet right now.</p>
              </div>
              <Link href="/app/b/demo" className="inline-flex items-center gap-2 text-sm font-medium text-black underline decoration-accent decoration-2 underline-offset-[6px]">
                Make a sale yourself
                <ArrowUpRight color="#000" />
              </Link>
            </div>
            <div className="mt-10">
              <LiveSplits />
            </div>
          </div>
        </section>

        {/* Who it's for */}
        <section id="who" className="bg-white py-20 md:py-24">
          <div className="mx-auto max-w-[1200px] px-6 md:px-12">
            <h2 className="font-display text-[40px] font-medium leading-[1] tracking-[-0.04em] md:text-[56px]">Made for businesses with more than one owner</h2>
            <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
              {audiences.map((a) => (
                <li key={a.title} className="flex items-center gap-3 rounded-[16px] border border-black/[0.08] px-5 py-4">
                  {a.icon}
                  <p className="text-[15px] font-medium">{a.title}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Get started */}
        <section className="bg-black py-20 text-white md:py-28">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-8 px-6 md:flex-row md:items-center md:justify-between md:px-12">
            <div>
              <h2 className="font-display text-[40px] font-medium leading-[1] tracking-[-0.04em] md:text-[56px]">Set up your business in minutes</h2>
              <p className="mt-3 text-white/60">All you need is a CKB wallet. JoyID works in your browser.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/app" className={primaryButton}>
                Get started
                <ArrowUpRight color="#000" />
              </Link>
              <Link href="/app/b/demo" className={ghostButton}>
                Try the demo
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
