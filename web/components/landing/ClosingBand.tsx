import Link from "next/link";
import { media } from "@/lib/assets";
import { buttonPrimary, buttonSecondary, Container } from "./ui";

export default function ClosingBand() {
  return (
    <section className="pb-20 pt-8 md:pb-28">
      <Container>
        <div
          className="relative overflow-hidden rounded-[32px] bg-[#e9e6ff] bg-cover bg-center px-6 py-16 text-center md:py-24"
          style={{ backgroundImage: `url(${media.textureWebp})` }}
        >
          <h2 className="mx-auto max-w-[620px] font-display text-[38px] font-medium leading-[1.02] tracking-[-0.04em] md:text-[56px]">Set up your shared ownership in minutes.</h2>
          <p className="mx-auto mt-4 max-w-[440px] text-base text-black/65">Free to try on testnet. All you need is a browser wallet.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/app" className={buttonPrimary}>
              Get started
            </Link>
            <Link href="/app/b/demo" className={buttonSecondary}>
              Try the demo
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
