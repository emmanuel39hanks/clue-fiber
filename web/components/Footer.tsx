export default function Footer() {
  return (
    <footer className="bg-black">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-start justify-between gap-8 px-6 py-10 md:flex-row md:px-[116px]">
        <div className="flex max-w-[280px] flex-col gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/white-logo.svg" alt="Clue" className="h-6 w-auto self-start" />
          <p className="font-display text-lg font-medium leading-tight tracking-[-0.02em] text-white">
            Every sale, split to every owner in seconds.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-3 text-[13px] text-white">
          <a href="#how-it-works" className="hover:opacity-70">How it works</a>
          <a href="#why-fiber" className="hover:opacity-70">Why Fiber</a>
          <a href="#faq" className="hover:opacity-70">FAQ</a>
        </nav>
      </div>

      <div className="flex w-full justify-center px-6 py-10 md:px-[116px] md:py-16">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/footer-logo.svg" alt="" className="h-[60px] w-auto md:h-[100px]" />
      </div>

      <div className="mx-auto w-full max-w-[1280px] px-6 pb-10 md:px-[116px]">
        <div className="flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-white/50 md:flex-row md:text-sm">
          <p>&copy; 2026 Clue</p>
          <p>Built on Fiber Network and CKB. Running on testnet.</p>
        </div>
      </div>
    </footer>
  );
}
