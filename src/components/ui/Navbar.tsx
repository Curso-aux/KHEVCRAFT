"use client";

import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";

const DEFAULT_NAV_LINKS = [
  { label: "Work", href: "#work" },
  { label: "Resume", href: "#resume" },
  { label: "Contact", href: "#contact" },
];

export function Navbar() {
  const { profile, navigation } = usePortfolio();
  const setCursor = useCarouselStore((s) => s.setCursor);
  const navLinks = navigation && navigation.length > 0 ? navigation : DEFAULT_NAV_LINKS;

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-6 lg:px-10 py-5 flex items-center justify-between mix-blend-difference pointer-events-none">
      <a
        href="#work"
        onMouseEnter={() => setCursor("link")}
        onMouseLeave={() => setCursor("default")}
        className="pointer-events-auto font-display text-2xl tracking-wide uppercase text-white"
      >
        {profile.brand}
      </a>

      <nav aria-label="Primary" className="pointer-events-auto flex items-center gap-6 sm:gap-8">
        {navLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onMouseEnter={() => setCursor("link")}
            onMouseLeave={() => setCursor("default")}
            className="text-xs sm:text-sm font-mono uppercase tracking-widest text-white/80 hover:text-white transition-colors"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
