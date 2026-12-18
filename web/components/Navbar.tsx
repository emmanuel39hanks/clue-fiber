"use client";

import Link from "next/link";
import { useState } from "react";
import { Wordmark } from "./Wordmark";

const links = [
  { name: "How it works", href: "/#how" },
  { name: "Live", href: "/#live" },
  { name: "FAQ", href: "/#faq" },
];

/** A narrow floating pill. Links collapse into a menu on small screens. */
export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <nav
        aria-label="Main"
        className="relative w-full max-w-[620px] rounded-full border border-black/[0.08] bg-white/70 py-2 pl-5 pr-2 shadow-[0_10px_30px_-14px_rgba(30,30,90,0.3)] backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Clue home">
            <Wordmark tone="dark" className="text-[22px]" />
          </Link>
          <ul className="hidden items-center gap-6 md:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-sm font-medium text-black/70 transition-colors hover:text-black">
                  {l.name}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1.5">
            <Link href="/app" className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-black/80">
              Get started
            </Link>
            <button
              type="button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-black md:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
        </div>
        {open && (
          <ul id="mobile-menu" className="absolute inset-x-0 top-full mt-2 flex flex-col rounded-3xl border border-black/[0.08] bg-white p-3 shadow-[0_20px_40px_-20px_rgba(30,30,90,0.3)] md:hidden">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-sm font-medium text-black/80 hover:bg-[#f5f6f8]">
                  {l.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/app/b/demo" onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-sm font-medium text-black/80 hover:bg-[#f5f6f8]">
                Try the demo
              </Link>
            </li>
          </ul>
        )}
      </nav>
    </header>
  );
}
