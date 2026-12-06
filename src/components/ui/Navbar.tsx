"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const prefersReducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const isLaptopZoomed = selectedSlug !== null;

  const navLinks =
    navigation && navigation.length > 0 ? navigation : DEFAULT_NAV_LINKS;

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 640) setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 pt-[env(safe-area-inset-top)] bg-bg/92 backdrop-blur-xl border-b border-line transition-all duration-300 ease-out ${
        isLaptopZoomed
          ? "-translate-y-full opacity-0 pointer-events-none"
          : "translate-y-0 opacity-100"
      }`}
    >
      <div className="h-14 sm:h-[60px] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
        {/* Brand */}
        <a
          href="#work"
          onClick={() => setMenuOpen(false)}
          onMouseEnter={() => setCursor("link")}
          onMouseLeave={() => setCursor("default")}
          className="font-display text-xl sm:text-2xl tracking-[0.06em] uppercase text-fg shrink-0"
        >
          {profile.brand}
        </a>

        {/* Desktop & Tablet Navigation (>= 640px) */}
        <div className="hidden sm:flex items-center gap-4 lg:gap-6 min-w-0">
          <nav
            aria-label="Primary"
            className="flex items-center gap-1 lg:gap-1.5"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="rounded-full px-3 py-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted hover:text-fg hover:bg-surface-2/80 transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
            <Link
              href="/reserve"
              prefetch={true}
              onMouseEnter={() => setCursor("link")}
              onMouseLeave={() => setCursor("default")}
              className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-fg px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-bg transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <span>Inquire</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </nav>

          <div
            onMouseEnter={() => setCursor("link")}
            onMouseLeave={() => setCursor("default")}
            className="shrink-0 pl-2 border-l border-line"
          >
            <ThemeToggle showLabel />
          </div>
        </div>

        {/* Mobile Controls (< 640px): Theme Toggle + Hamburger Menu */}
        <div className="flex sm:hidden items-center gap-2 shrink-0">
          <ThemeToggle />

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-xs transition-colors hover:border-line-strong hover:bg-surface-2 active:scale-95"
          >
            {menuOpen ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M4 7h16" />
                <path d="M4 12h16" />
                <path d="M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <>
            {/* Tap-outside subtle backdrop */}
            <motion.div
              key="mobile-nav-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.16 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-x-0 bottom-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-30 bg-black/45 backdrop-blur-xs sm:hidden"
              aria-hidden="true"
            />

            <motion.nav
              key="mobile-nav-panel"
              id="mobile-nav-menu"
              aria-label="Mobile navigation"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -8 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -8 }
              }
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.18 }}
              className="relative z-40 sm:hidden border-t border-line bg-bg/98 backdrop-blur-xl px-4 py-3 shadow-2xl"
            >
              <div className="flex flex-col gap-1">
                {navLinks.map((link, idx) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium uppercase tracking-[0.16em] text-fg/90 transition-colors hover:bg-surface-2 active:bg-surface-2"
                  >
                    <span>{link.label}</span>
                    <span className="font-mono text-[10px] text-muted tabular-nums">
                      0{idx + 1}
                    </span>
                  </a>
                ))}
                <Link
                  href="/reserve"
                  prefetch={true}
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex items-center justify-between rounded-xl bg-fg px-3.5 py-3 text-sm font-semibold uppercase tracking-[0.16em] text-bg transition-opacity hover:opacity-90"
                >
                  <span>Inquire &amp; Client Queue</span>
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
