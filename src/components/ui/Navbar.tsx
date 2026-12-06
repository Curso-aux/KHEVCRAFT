"use client";

import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";

const DEFAULT_NAV_LINKS = [
  { label: "Work", href: "#work" },
  { label: "Resume", href: "#resume" },
  { label: "Reviews", href: "#reviews" },
  { label: "Contact", href: "#contact" },
];

export function Navbar() {
  const { profile, navigation } = usePortfolio();
  const setCursor = useCarouselStore((s) => s.setCursor);
  const navLinks = navigation && navigation.length > 0 ? navigation : DEFAULT_NAV_LINKS;

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-10 py-3.5 sm:py-5 pt-[max(0.875rem,env(safe-area-inset-top))] flex items-center justify-between gap-3 bg-bg/80 backdrop-blur-md border-b border-line/60 lg:bg-transparent lg:backdrop-blur-none lg:border-b-0 lg:mix-blend-difference lg:pointer-events-none">
      <a
        href="#work"
        onMouseEnter={() => setCursor("link")}
        onMouseLeave={() => setCursor("default")}
        className="pointer-events-auto font-display text-xl sm:text-2xl tracking-[0.06em] uppercase text-white shrink-0"
      >
        {profile.brand}
      </a>

      <nav
        aria-label="Primary"
        className="pointer-events-auto flex items-center gap-5 sm:gap-7 lg:gap-8"
      >
        {navLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onMouseEnter={() => setCursor("link")}
            onMouseLeave={() => setCursor("default")}
            className="py-1 text-[11px] sm:text-xs font-medium uppercase tracking-[0.16em] text-white/70 hover:text-white transition-colors whitespace-nowrap"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
