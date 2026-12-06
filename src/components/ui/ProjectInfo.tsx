"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";

export function ProjectInfo() {
  const { projects } = usePortfolio();
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const introDone = useCarouselStore((s) => s.introDone);
  const openProject = useCarouselStore((s) => s.openProject);
  const prev = useCarouselStore((s) => s.prev);
  const next = useCarouselStore((s) => s.next);
  const goTo = useCarouselStore((s) => s.goTo);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();

  const [btnHovered, setBtnHovered] = useState(false);
  const [hoveredTech, setHoveredTech] = useState<string | null>(null);

  if (!introDone || projects.length === 0) {
    return <div className="min-h-[168px] sm:min-h-[184px]" aria-hidden="true" />;
  }

  const safeIndex = activeIndex % projects.length;
  const project = projects[safeIndex];
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");
  const baseDur = prefersReducedMotion ? 0.01 : 0.36;
  const stepDelay = prefersReducedMotion ? 0 : 0.06;
  const hasRealLiveUrl = Boolean(project.liveUrl && project.liveUrl !== "#");

  return (
    <div className="min-h-[168px] sm:min-h-[184px]">
      <AnimatePresence mode="wait">
        <motion.div
          key={project.slug}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: prefersReducedMotion ? 0.01 : 0.14 },
          }}
          className="flex flex-col gap-3"
        >
          {/* Metadata Badge Row */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: 0 }}
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-[13px] font-normal tracking-[0.01em] text-muted"
          >
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-widest text-fg tabular-nums shadow-2xs"
            >
              <span className="relative flex h-2 w-2">
                {!prefersReducedMotion && (
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-55"
                    style={{ backgroundColor: project.accent }}
                  />
                )}
                <span
                  className="relative inline-flex h-2 w-2 rounded-full"
                  style={{ backgroundColor: project.accent }}
                />
              </span>
              {indexLabel}/{totalLabel}
            </span>
            <span className="tabular-nums font-medium text-fg/80">
              {project.year}
            </span>
            <span className="text-fg/25" aria-hidden="true">
              ·
            </span>
            <span className="font-medium text-fg/75">{project.role}</span>
          </motion.div>

          {/* Tagline */}
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay }}
            className="text-[15px] sm:text-[17px] font-normal text-fg/80 max-w-md leading-[1.6] tracking-[-0.012em] text-pretty"
          >
            {project.tagline}
          </motion.p>

          {/* Interactive Tech Stack Chips */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 2 }}
            className="flex flex-wrap gap-1.5 sm:gap-2"
          >
            {project.stack.map((tech, i) => {
              const isTechHovered = hoveredTech === tech;
              return (
                <motion.span
                  key={tech}
                  initial={
                    prefersReducedMotion ? undefined : { opacity: 0, scale: 0.92 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.03 }}
                  transition={{
                    duration: 0.22,
                    delay: prefersReducedMotion ? 0 : stepDelay * 2 + i * 0.03,
                  }}
                  onMouseEnter={() => {
                    setHoveredTech(tech);
                    setCursor("link");
                  }}
                  onMouseLeave={() => {
                    setHoveredTech(null);
                    setCursor("default");
                  }}
                  style={
                    isTechHovered
                      ? {
                          borderColor: `${project.accent}80`,
                          boxShadow: `0 6px 16px -8px ${project.accent}70`,
                        }
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11px] sm:text-xs font-medium tracking-[-0.005em] text-fg/85 shadow-2xs transition-colors select-none"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full transition-transform duration-200"
                    style={{
                      backgroundColor: isTechHovered
                        ? project.accent
                        : "var(--color-muted)",
                      opacity: isTechHovered ? 1 : 0.45,
                      transform: isTechHovered ? "scale(1.25)" : "scale(1)",
                    }}
                  />
                  {tech}
                </motion.span>
              );
            })}
          </motion.div>

          {/* Primary CTA + Live Link + Friendly Prev/Next Controls */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 3 }}
            className="pt-1.5 flex flex-wrap items-center gap-2.5"
          >
            <motion.button
              type="button"
              onClick={() => openProject(project.slug)}
              onMouseEnter={() => {
                setBtnHovered(true);
                setCursor("link");
              }}
              onMouseLeave={() => {
                setBtnHovered(false);
                setCursor("default");
              }}
              whileHover={prefersReducedMotion ? undefined : { y: -1.5 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              style={
                btnHovered
                  ? {
                      backgroundColor: project.accent,
                      borderColor: project.accent,
                      color: "#ffffff",
                      boxShadow: `0 12px 28px -10px ${project.accent}99`,
                    }
                  : undefined
              }
              className="group relative inline-flex flex-1 sm:flex-initial items-center justify-center gap-2.5 overflow-hidden rounded-full border border-fg bg-fg px-6 py-2.5 text-xs sm:text-[13px] font-semibold tracking-[0.02em] text-bg shadow-sm transition-colors duration-200"
            >
              <span>View Case Study</span>
              <span
                aria-hidden="true"
                className="inline-block text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              >
                ↗
              </span>
            </motion.button>

            {hasRealLiveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-medium text-fg shadow-2xs transition-all hover:border-line-strong hover:bg-surface-2 active:scale-95"
              >
                <span>Live</span>
                <span aria-hidden="true">↗</span>
              </a>
            )}

            {projects.length > 1 && (
              <div className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={prev}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  aria-label="Previous project"
                  className="group inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
                >
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-150 group-hover:-translate-x-0.5"
                  >
                    ←
                  </span>
                  <span>Prev</span>
                </button>
                <span className="h-3.5 w-px bg-line" aria-hidden="true" />
                <button
                  type="button"
                  onClick={next}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  aria-label="Next project"
                  className="group inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
                >
                  <span>Next</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-150 group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Interactive Direct Project Picker Strip (persistent so active pill glides smoothly) */}
      {projects.length > 1 && (
        <div
          className="mt-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-lg py-0.5"
          role="tablist"
          aria-label="Jump to project"
        >
          {projects.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <button
                key={item.slug}
                type="button"
                role="tab"
                aria-selected={isSelected}
                title={item.title}
                onClick={() => goTo(idx)}
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap active:scale-95 ${
                  isSelected
                    ? "text-white font-semibold"
                    : "text-muted hover:text-fg bg-surface border border-line hover:border-line-strong"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="hero-project-pill"
                    transition={{
                      type: "spring",
                      stiffness: 460,
                      damping: 32,
                    }}
                    style={{ backgroundColor: item.accent }}
                    className="absolute inset-0 rounded-full shadow-xs"
                  />
                )}
                <span className="relative z-10 tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                {isSelected && (
                  <span className="relative z-10 max-w-[120px] truncate">
                    {item.title}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
