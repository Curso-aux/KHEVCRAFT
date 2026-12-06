"use client";

import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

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
    <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-10 py-2.5 sm:py-3.5 pt-[max(0.625rem,env(safe-area-inset-top))] flex items-center justify-between gap-2 sm:gap-4 bg-bg/85 backdrop-blur-md border-b border-line/70 transition-colors">
      <a
        href="#work"
        onMouseEnter={() => setCursor("link")}
        onMouseLeave={() => setCursor("default")}
        className="font-display text-xl sm:text-2xl tracking-[0.06em] uppercase text-fg shrink-0"
      >
        {profile.brand}
      </a>

      <div className="flex items-center gap-3 sm:gap-6 lg:gap-7">
        <nav
          aria-label="Primary"
          className="flex items-center gap-3.5 sm:gap-6 lg:gap-7"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onMouseEnter={() => setCursor("link")}
              onMouseLeave={() => setCursor("default")}
              className="py-1 text-[11px] sm:text-xs font-medium uppercase tracking-[0.14em] sm:tracking-[0.16em] text-muted hover:text-fg transition-colors whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div
          onMouseEnter={() => setCursor("link")}
          onMouseLeave={() => setCursor("default")}
          className="shrink-0"
        >
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
