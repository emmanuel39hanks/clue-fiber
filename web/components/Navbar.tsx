"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "./icons";

const links = [
  { name: "How it works", href: "#how-it-works" },
  { name: "Who it's for", href: "#who" },
  { name: "Why Fiber", href: "#why-fiber" },
  { name: "FAQ", href: "#faq" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="absolute inset-x-0 top-0 z-50 flex justify-center px-4 pt-4 md:px-6 md:pt-6">
      <nav
        aria-label="Main"
        className="relative flex w-full max-w-[1280px] items-center justify-between rounded-[16px] bg-white/[0.06] py-2.5 pl-4 pr-2.5 backdrop-blur-[15px]"
      >
        <Link href="/" aria-label="Clue home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/white-logo.svg" alt="Clue" className="h-6 w-auto" />
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-white transition-opacity hover:opacity-75"
            >
              {l.name}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/app"
            className="hidden items-center gap-1.5 rounded-[10px] bg-white px-4 py-2.5 text-sm font-medium text-black transition-colors hover:bg-white/90 md:flex"
          >
            Open the app
            <ArrowUpRight color="#000" />
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
            className="flex items-center rounded-lg border border-white/20 p-2 md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>

        {open && (
          <div
            id="mobile-menu"
            className="absolute inset-x-2 top-full mt-2 flex flex-col gap-1 rounded-[14px] bg-black/85 p-4 backdrop-blur-xl md:hidden"
          >
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="py-2 text-sm font-medium text-white"
              >
                {l.name}
              </a>
            ))}
            <Link
              href="/app"
              onClick={() => setOpen(false)}
              className="mt-2 flex items-center justify-center gap-1.5 rounded-[10px] bg-white px-4 py-3 text-sm font-medium text-black"
            >
              Open the app
              <ArrowUpRight color="#000" />
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
