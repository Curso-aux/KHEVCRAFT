"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";

type ContactKey = "email" | "facebook" | "phone";

export function ContactSection() {
  const { profile, projects, site } = usePortfolio();
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();

  const [copiedKey, setCopiedKey] = useState<ContactKey | null>(null);
  const [hoveredCard, setHoveredCard] = useState<ContactKey | null>(null);

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const activeAccent = projects[safeIndex]?.accent ?? "#E8173A";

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

  return (
    <section
      id="contact"
      className="relative border-t border-line pt-24 pb-12 lg:pt-32 lg:pb-16 px-6 lg:px-10 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-45"
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Header */}
        <motion.div
          {...reveal}
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-12 lg:mb-14"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <span
                className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
                style={{ backgroundColor: activeAccent }}
              />
              <span className="font-mono text-xs uppercase tracking-[0.22em] text-muted">
                Contact · {profile.address}
              </span>
            </div>
            <h2 className="font-display text-5xl sm:text-6xl uppercase leading-[0.92] tracking-tight text-fg">
              {site?.contactHeading ?? "Let's build something memorable."}
            </h2>
          </div>

          <p className="font-mono text-xs uppercase tracking-widest text-muted">
            {profile.name}
          </p>
        </motion.div>

        {/* Contact Cards Grid */}
        <motion.div
          {...reveal}
          className="grid gap-4 md:grid-cols-3"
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
                style={{
                  borderColor: isHovered ? activeAccent : undefined,
                }}
                className="group flex flex-col justify-between gap-6 rounded-2xl border border-line bg-[#111113]/95 p-6 backdrop-blur-sm transition-colors duration-200"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <span
                      style={{
                        color: isHovered ? activeAccent : undefined,
                        borderColor: isHovered ? `${activeAccent}66` : undefined,
                        backgroundColor: isHovered
                          ? `${activeAccent}14`
                          : undefined,
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-bg/80 text-fg/80 transition-colors duration-200"
                    >
                      {item.icon}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                      {item.label}
                    </span>
                  </div>

                  <p className="text-base sm:text-lg font-medium text-fg break-all">
                    {item.value}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/70">
                  {item.href && item.actionLabel && (
                    <a
                      href={item.href}
                      target={item.href.startsWith("http") ? "_blank" : undefined}
                      rel={
                        item.href.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      style={{
                        backgroundColor: isHovered ? activeAccent : undefined,
                        borderColor: isHovered ? activeAccent : undefined,
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg/80 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-fg transition-colors duration-200 hover:text-white"
                    >
                      <span>{item.actionLabel}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => copyValue(item.key, item.value)}
                    style={{
                      borderColor: isCopied ? activeAccent : undefined,
                      color: isCopied ? activeAccent : undefined,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-transparent px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted transition-colors hover:border-fg/60 hover:text-fg"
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
        <footer className="mt-16 pt-6 border-t border-line/70 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-widest text-muted">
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
