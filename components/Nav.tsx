"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Lobby" },
  { href: "/saved", label: "Saved rooms" },
  { href: "/how-it-works", label: "How it works" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <header>
      <div className="marquee" aria-hidden />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="font-display text-3xl font-black tracking-tight text-[#f5ead6]">
            Reel<span className="text-[#e8c766]">Room</span>
          </span>
          <span className="label hidden text-[#d8c9a8] sm:inline">Watch together, anywhere</span>
        </Link>
        <nav className="flex flex-wrap gap-1">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={
                "rounded-full px-4 py-2 text-sm font-medium transition " +
                (pathname === l.href
                  ? "bg-[#c9a227] text-[#2a1a05]"
                  : "text-[#f5ead6] hover:bg-white/10")
              }
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="marquee marquee-dim" aria-hidden />
    </header>
  );
}
