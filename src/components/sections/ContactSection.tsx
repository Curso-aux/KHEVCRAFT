"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";

type ContactKey = "email" | "facebook" | "phone";

export function ContactSection() {
  const { profile, site } = usePortfolio();
  const setCursor = useCarouselStore((s) => s.setCursor);
  const activeAccent = useCarouselStore((s) => s.activeAccent);
  const prefersReducedMotion = useReducedMotion();

  const [copiedKey, setCopiedKey] = useState<ContactKey | null>(null);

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

  const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    profile.contact.email
  )}&su=${encodeURIComponent(`Project Inquiry — ${profile.brand}`)}`;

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
      href: gmailComposeUrl,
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

  return (
    <section
      id="contact"
      className="relative border-t border-line pt-10 pb-14 sm:pt-14 sm:pb-10 lg:pt-16 lg:pb-12 px-4 sm:px-6 lg:px-10 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-0 h-[380px] w-[380px] rounded-full blur-3xl opacity-[0.11] transition-colors duration-700"
        style={{ backgroundColor: activeAccent }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Header */}
        <motion.div
          {...reveal}
          className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6 sm:mb-8 border-b border-line pb-4 sm:pb-6"
        >
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-muted mb-2.5">
              <span
                aria-hidden="true"
                className="h-[2px] w-4 rounded-full transition-colors duration-500"
                style={{ backgroundColor: activeAccent }}
              />
              Contact · {profile.address}
            </p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase leading-[0.94] sm:leading-[0.92] tracking-tight text-metallic max-w-2xl">
              {contactHeading}
            </h2>
          </div>

          <p className="text-xs sm:text-sm font-light tracking-[-0.01em] text-muted">
            {profile.name}
          </p>
        </motion.div>

        {/* Contact Cards Grid */}
        <motion.div
          {...reveal}
          className="grid gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((item) => {
            const isCopied = copiedKey === item.key;

            return (
              <div
                key={item.key}
                className="studio-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 backdrop-blur-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface-2/60 text-fg/80">
                      {item.icon}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                      {item.label}
                    </span>
                  </div>

                  <p className="text-[15px] sm:text-base font-normal tracking-[-0.015em] text-fg break-all">
                    {item.value}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-line">
                  {item.href && item.actionLabel && (
                    <a
                      href={item.href}
                      target={item.href.startsWith("http") ? "_blank" : undefined}
                      rel={
                        item.href.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      onMouseEnter={() => setCursor("link")}
                      onMouseLeave={() => setCursor("default")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-fg bg-fg px-3.5 py-1.5 text-xs font-medium tracking-[0.01em] text-bg transition-opacity duration-200 hover:opacity-90 active:scale-95"
                    >
                      <span>{item.actionLabel}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => copyValue(item.key, item.value)}
                    onMouseEnter={() => setCursor("link")}
                    onMouseLeave={() => setCursor("default")}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-[0.01em] transition-colors active:scale-95 ${
                      isCopied
                        ? "border-line-strong bg-surface-2 text-fg"
                        : "border-line bg-transparent text-muted hover:border-line-strong hover:text-fg"
                    }`}
                  >
                    {isCopied ? "Copied ✓" : "Copy"}
                  </button>
                </div>
              </div>
            );
          })}
        </motion.div>

        {/* Client Inquiry & Live Queue CTA Banner */}
        <motion.div
          {...reveal}
          className="studio-card mt-4 sm:mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl p-4 sm:p-5"
        >
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-muted mb-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Project Inquiry &amp; Client Queue
            </p>
            <p className="text-sm sm:text-base font-medium text-fg">
              Want me to build your website or system?
            </p>
            <p className="text-xs text-muted mt-0.5">
              Check my free dates to talk, view the live client queue, and send
              your private project inquiry.
            </p>
          </div>
          <Link
            href="/reserve"
            prefetch={true}
            onMouseEnter={() => setCursor("link")}
            onMouseLeave={() => setCursor("default")}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-fg px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-bg transition-opacity hover:opacity-90 active:scale-95"
          >
            <span>Inquire Now</span>
            <span aria-hidden="true">↗</span>
          </Link>
        </motion.div>

        {/* Optional Social Links (GitHub / LinkedIn) */}
        {(profile.contact.githubUrl || profile.contact.linkedinUrl) && (
          <motion.div
            {...reveal}
            className="mt-4 flex flex-wrap items-center gap-2.5"
          >
            {profile.contact.githubUrl && (
              <a
                href={profile.contact.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-fg transition-colors hover:border-fg"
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
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 font-mono text-xs uppercase tracking-wider text-fg transition-colors hover:border-fg"
              >
                <span>LinkedIn</span>
                <span aria-hidden="true">↗</span>
              </a>
            )}
          </motion.div>
        )}

        {/* Minimal Footer */}
        <footer className="mt-8 sm:mt-10 pt-5 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 text-center sm:text-left font-mono text-[11px] uppercase tracking-widest text-muted">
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
