import Link from "next/link";
import { preload } from "react-dom";
import { media } from "@/lib/assets";
import PaymentCard from "./PaymentCard";
import { buttonPrimary, buttonSecondary, Container } from "./ui";

export default function Hero() {
  preload(media.textureWebp, { as: "image", fetchPriority: "high" });
  return (
    <section className="relative isolate flex items-center overflow-hidden pb-24 pt-32 md:pb-28 md:pt-36 lg:min-h-[92svh]">
      <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: `url(${media.textureWebp})`, backgroundColor: "#e9e6ff" }} />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-72 bg-gradient-to-b from-transparent to-white" />
      <Container className="grid items-center gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/70 px-3 py-1.5 text-xs font-medium text-black/70 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-[#34c77b]" aria-hidden="true" />
            Testnet preview
          </p>
          <h1 className="mt-6 font-display text-[38px] font-medium leading-[0.98] tracking-[-0.045em] text-black min-[400px]:text-[44px] sm:text-[58px] md:text-[72px]">
            Own it together.
            <span className="block">Get paid together.</span>
          </h1>
          <p className="mt-6 max-w-[520px] text-lg leading-7 text-black/70">
            Clue keeps a clear record of who owns what, and sends every owner their share the moment the money comes in. Rent, sales or bookings.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/app" className={buttonPrimary}>
              Get started
            </Link>
            <Link href="/app/b/demo" className={buttonSecondary}>
              Try the demo
            </Link>
          </div>
          <p className="mt-5 text-sm text-black/55">No real money yet. Free to try.</p>
        </div>
        <PaymentCard />
      </Container>
    </section>
  );
}
