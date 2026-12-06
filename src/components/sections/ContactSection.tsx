"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";

type ContactKey = "email" | "facebook" | "phone";

export function ContactSection() {
  const { profile, site } = usePortfolio();
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();

  const [copiedKey, setCopiedKey] = useState<ContactKey | null>(null);
  const [hoveredCard, setHoveredCard] = useState<ContactKey | null>(null);

  const copyValue = async (key: ContactKey, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const reveal = {
    initial: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: {
      duration: prefersReducedMotion ? 0.01 : 0.55,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };

  const items: {
    key: ContactKey;
    label: string;
    value: string;
    href?: string;
    actionLabel?: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: "email",
      label: "Email",
      value: profile.contact.email,
      href: `mailto:${profile.contact.email}`,
      actionLabel: "Send Email",
      icon: (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="4" width="20" height="16" rx="3" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      ),
    },
    {
      key: "facebook",
      label: "Facebook",
      value: profile.contact.facebook,
      href: profile.contact.facebookUrl || undefined,
      actionLabel: profile.contact.facebookUrl ? "Open Profile" : undefined,
      icon: (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      ),
    },
    {
      key: "phone",
      label: "Phone Number",
      value: profile.contact.phone,
      href: `tel:${profile.contact.phone}`,
      actionLabel: "Call Now",
      icon: (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      ),
    },
  ];

  const contactHeading =
    site?.contactHeading ?? "Let's build something memorable.";
  const headingParts = contactHeading.trim().split(/\s+/);
  const headingTail = headingParts.length > 1 ? headingParts.pop() : "";
  const headingLead = headingParts.join(" ");

  return (
    <section
      id="contact"
      className="relative border-t border-white/[0.07] pt-16 pb-20 sm:pt-24 sm:pb-14 lg:pt-32 lg:pb-16 px-4 sm:px-6 lg:px-10 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-30"
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Header */}
        <motion.div
          {...reveal}
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-10 sm:mb-14 lg:mb-16 border-b border-white/[0.07] pb-7 sm:pb-9"
        >
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-fg/45 mb-4">
              Contact · {profile.address}
            </p>
            <h2 className="font-serif font-normal text-4xl sm:text-6xl lg:text-[4.5rem] leading-[0.98] tracking-[-0.02em] text-metallic max-w-2xl">
              {headingLead}
              {headingTail ? (
                <>
                  {" "}
                  <span className="italic text-fg/90">{headingTail}</span>
                </>
              ) : null}
            </h2>
          </div>

          <p className="text-xs sm:text-sm font-light tracking-[-0.01em] text-fg/50">
            {profile.name}
          </p>
        </motion.div>

        {/* Contact Cards Grid */}
        <motion.div
          {...reveal}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((item) => {
            const isHovered = hoveredCard === item.key;
            const isCopied = copiedKey === item.key;

            return (
              <div
                key={item.key}
                onMouseEnter={() => {
                  setHoveredCard(item.key);
                  setCursor("link");
                }}
                onMouseLeave={() => {
                  setHoveredCard(null);
                  setCursor("default");
                }}
                className="studio-card group flex flex-col justify-between gap-6 rounded-2xl p-5 sm:p-6 backdrop-blur-sm transition-all duration-200 hover:border-white/20"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors duration-200 ${
                        isHovered
                          ? "border-white/25 bg-white/[0.08] text-white"
                          : "border-white/[0.08] bg-white/[0.03] text-fg/75"
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-fg/45">
                      {item.label}
                    </span>
                  </div>

                  <p className="text-base sm:text-[17px] font-normal tracking-[-0.015em] text-fg/95 break-all">
                    {item.value}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06]">
                  {item.href && item.actionLabel && (
                    <a
                      href={item.href}
                      target={item.href.startsWith("http") ? "_blank" : undefined}
                      rel={
                        item.href.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 sm:px-3.5 sm:py-1.5 text-xs font-medium tracking-[0.01em] transition-colors duration-200 active:scale-95 ${
                        isHovered
                          ? "border-fg bg-fg text-bg"
                          : "border-white/15 bg-white/[0.04] text-fg hover:border-fg hover:bg-fg hover:text-bg"
                      }`}
                    >
                      <span>{item.actionLabel}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => copyValue(item.key, item.value)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 sm:px-3.5 sm:py-1.5 text-xs font-medium tracking-[0.01em] transition-colors active:scale-95 ${
                      isCopied
                        ? "border-white/30 bg-white/[0.08] text-white"
                        : "border-white/10 bg-transparent text-fg/55 hover:border-white/25 hover:text-fg"
                    }`}
                  >
                    {isCopied ? "Copied ✓" : "Copy"}
                  </button>
                </div>
              </div>
            );
          })}
        </motion.div>

        {/* Optional Social Links (GitHub / LinkedIn) */}
        {(profile.contact.githubUrl || profile.contact.linkedinUrl) && (
          <motion.div
            {...reveal}
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            {profile.contact.githubUrl && (
              <a
                href={profile.contact.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-[#111113]/90 px-4 py-2 font-mono text-xs uppercase tracking-wider text-fg/90 transition-colors hover:border-fg hover:text-white"
              >
                <span>GitHub</span>
                <span aria-hidden="true">↗</span>
              </a>
            )}
            {profile.contact.linkedinUrl && (
              <a
                href={profile.contact.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-[#111113]/90 px-4 py-2 font-mono text-xs uppercase tracking-wider text-fg/90 transition-colors hover:border-fg hover:text-white"
              >
                <span>LinkedIn</span>
                <span aria-hidden="true">↗</span>
              </a>
            )}
          </motion.div>
        )}

        {/* Minimal Footer */}
        <footer className="mt-12 sm:mt-16 pt-6 border-t border-line/70 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-center sm:text-left font-mono text-[11px] uppercase tracking-widest text-muted">
          <p>
            © {site?.copyrightYear ?? 2026} {profile.brand} · {profile.name}
          </p>
          <a
            href="#work"
            onMouseEnter={() => setCursor("link")}
            onMouseLeave={() => setCursor("default")}
            className="transition-colors hover:text-fg"
          >
            Back to top ↑
          </a>
        </footer>
      </div>
    </section>
  );
}
