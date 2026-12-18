import Link from "next/link";
import { Wordmark } from "./Wordmark";

export default function Footer() {
  return (
    <footer className="bg-black text-white">
      <div className="mx-auto w-full max-w-[1280px] px-6 pt-16 md:px-12">
        <p className="font-display text-[22vw] font-semibold leading-[0.8] tracking-[-0.06em] text-white md:text-[220px]" aria-hidden="true">
          Clue
        </p>
      </div>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 border-t border-white/10 px-6 py-8 text-sm text-white/55 md:flex-row md:items-center md:justify-between md:px-12">
        <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-4">
          <span className="sr-only">
            <Wordmark />
          </span>
          <p>Testnet. Built on Fiber Network and CKB.</p>
          <p className="text-white/35">Hero video: Pexels</p>
        </div>
        <nav aria-label="Footer" className="flex gap-6">
          <Link href="/#how" className="hover:text-white">How it works</Link>
          <Link href="/app/b/demo" className="hover:text-white">Demo</Link>
          <Link href="/app" className="hover:text-white">Get started</Link>
        </nav>
      </div>
    </footer>
  );
}
