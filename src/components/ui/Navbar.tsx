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
    <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-10 h-14 sm:h-15 pt-[env(safe-area-inset-top)] flex items-center justify-between gap-2 sm:gap-4 bg-bg/92 backdrop-blur-xl border-b border-line transition-colors">
      <a
        href="#work"
        onMouseEnter={() => setCursor("link")}
        onMouseLeave={() => setCursor("default")}
        className="font-display text-xl sm:text-2xl tracking-[0.06em] uppercase text-fg shrink-0"
      >
        {profile.brand}
      </a>

      <div className="flex items-center gap-2.5 sm:gap-5 lg:gap-6">
        <nav
          aria-label="Primary"
          className="flex items-center gap-1 sm:gap-1.5"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onMouseEnter={() => setCursor("link")}
              onMouseLeave={() => setCursor("default")}
              className="rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-muted hover:text-fg hover:bg-surface-2/80 transition-colors whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div
          onMouseEnter={() => setCursor("link")}
          onMouseLeave={() => setCursor("default")}
          className="shrink-0 pl-1 border-l border-line"
        >
          <ThemeToggle showLabel />
        </div>
      </div>
    </header>
  );
}
