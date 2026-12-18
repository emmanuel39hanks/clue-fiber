import Link from "next/link";
import { Wordmark } from "./Wordmark";

const columns = [
  {
    title: "Product",
    links: [
      { name: "How it works", href: "/#how" },
      { name: "Live", href: "/#live" },
      { name: "Demo", href: "/app/b/demo" },
      { name: "Get started", href: "/app" },
    ],
  },
  {
    title: "Learn",
    links: [
      { name: "FAQ", href: "/#faq" },
      { name: "Explorer (testnet)", href: "https://testnet.explorer.nervos.org", external: true },
      { name: "Fiber Network", href: "https://www.fiber.world", external: true },
    ],
  },
] as const;

const linkClass = "text-sm text-black/60 transition-colors hover:text-black";

export default function Footer() {
  return (
    <footer className="rounded-t-[32px] bg-[#f5f6f8]">
      <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-5 pb-8 pt-14 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-8">
        <div>
          <Link href="/" aria-label="Clue home">
            <Wordmark tone="dark" className="text-3xl" />
          </Link>
          <p className="mt-3 max-w-[260px] text-sm leading-6 text-black/60">Own it together. Get paid together.</p>
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-sm font-semibold">{c.title}</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {c.links.map((l) => (
                <li key={l.name}>
                  {"external" in l ? (
                    <a href={l.href} target="_blank" rel="noreferrer" className={linkClass}>
                      {l.name}
                    </a>
                  ) : (
                    <Link href={l.href} className={linkClass}>
                      {l.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="text-sm font-semibold">Company</h2>
          <p className="mt-4 text-sm leading-6 text-black/60">Testnet preview. Test coins only, no real money.</p>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 border-t border-black/[0.08] px-5 py-6 text-xs text-black/50 md:flex-row md:justify-between md:px-8">
        <p>© 2026 Clue</p>
        <p>Video: Pexels · Built on Fiber Network and CKB</p>
      </div>
    </footer>
  );
}
