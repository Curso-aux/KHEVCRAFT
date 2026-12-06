"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { TechIcon } from "@/components/ui/TechIcon";

const LAYOUT_SPRING = {
  type: "spring" as const,
  stiffness: 340,
  damping: 32,
  mass: 0.85,
};

export function ProjectInfo() {
  const { projects } = usePortfolio();
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const direction = useCarouselStore((s) => s.direction);
  const introDone = useCarouselStore((s) => s.introDone);
  const openProject = useCarouselStore((s) => s.openProject);
  const prev = useCarouselStore((s) => s.prev);
  const next = useCarouselStore((s) => s.next);
  const goTo = useCarouselStore((s) => s.goTo);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();

  const [btnHovered, setBtnHovered] = useState(false);

  if (!introDone || projects.length === 0) {
    return <div className="min-h-[210px] sm:min-h-[224px]" aria-hidden="true" />;
  }

  const safeIndex = activeIndex % projects.length;
  const project = projects[safeIndex];
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");
  const baseDur = prefersReducedMotion ? 0.01 : 0.4;
  const hasRealLiveUrl = Boolean(
    project.liveUrl &&
      project.liveUrl.trim() !== "" &&
      project.liveUrl.trim() !== "#"
  );

  return (
    <motion.div
      layout
      transition={{ layout: LAYOUT_SPRING }}
      className="flex flex-col"
    >
      {/* Smooth Directional Blur-Slide Stage (Metadata + Tagline + Staggered Tech Stack) */}
      <motion.div
        layout
        transition={{ layout: LAYOUT_SPRING }}
        className="relative min-h-[126px] sm:min-h-[132px]"
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={project.slug}
            custom={direction}
            initial="initial"
            animate="animate"
            exit="exit"
            variants={{
              initial: (dir: 1 | -1) => ({
                opacity: 0,
                x: prefersReducedMotion ? 0 : dir * 24,
                filter: prefersReducedMotion ? "blur(0px)" : "blur(6px)",
              }),
              animate: {
                opacity: 1,
                x: 0,
                filter: "blur(0px)",
                transition: {
                  duration: baseDur,
                  ease: [0.22, 1, 0.36, 1],
                },
              },
              exit: (dir: 1 | -1) => ({
                opacity: 0,
                x: prefersReducedMotion ? 0 : dir * -20,
                filter: prefersReducedMotion ? "blur(0px)" : "blur(5px)",
                transition: {
                  duration: prefersReducedMotion ? 0.01 : 0.22,
                  ease: [0.4, 0, 1, 1],
                },
              }),
            }}
            className="flex flex-col gap-3 will-change-transform"
          >
            {/* Metadata Badge Row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-[13px] font-normal tracking-[0.01em] text-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-widest text-fg tabular-nums shadow-2xs">
                <span className="relative flex h-2 w-2">
                  {!prefersReducedMotion && (
                    <span
                      className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-55"
                      style={{ backgroundColor: project.accent }}
                    />
                  )}
                  <span
                    className="relative inline-flex h-2 w-2 rounded-full transition-colors duration-300"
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
            </div>

            {/* Tagline */}
            <p className="text-[15px] sm:text-[17px] font-normal text-fg/80 max-w-md leading-[1.58] tracking-[-0.012em] text-pretty">
              {project.tagline}
            </p>

            {/* Staggered Tech Stack Pills (static metadata) */}
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {project.stack.map((tech, idx) => (
                <motion.span
                  key={tech}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 6, scale: 0.94 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: prefersReducedMotion ? 0.01 : 0.3,
                    delay: prefersReducedMotion ? 0 : 0.04 + idx * 0.022,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11px] sm:text-xs font-medium tracking-[-0.005em] text-fg/80 shadow-2xs"
                >
                  <TechIcon name={tech} className="h-3.5 w-3.5 shrink-0" />
                  <span>{tech}</span>
                </motion.span>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Persistent Action Controls (never flicker or unmount on project change; glide smoothly via spring layout) */}
      <motion.div
        layout="position"
        transition={{ layout: LAYOUT_SPRING }}
        className="pt-4 flex flex-wrap items-center gap-2.5"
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
          <span>View Projects</span>
          <span
            aria-hidden="true"
            className="inline-block text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          >
            ↗
          </span>
        </motion.button>

        <AnimatePresence mode="popLayout" initial={false}>
          {hasRealLiveUrl && (
            <motion.a
              key="live-link-btn"
              layout="position"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.2 }}
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={() => setCursor("link")}
              onMouseLeave={() => setCursor("default")}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-medium text-fg shadow-2xs transition-colors hover:border-line-strong hover:bg-surface-2 active:scale-95"
            >
              <span>Live</span>
              <span aria-hidden="true">↗</span>
            </motion.a>
          )}
        </AnimatePresence>

        {projects.length > 1 && (
          <motion.div
            layout="position"
            transition={{ layout: LAYOUT_SPRING }}
            className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-2xs"
          >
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
          </motion.div>
        )}
      </motion.div>

      {/* Interactive Direct Project Picker Strip (persistent so active pill glides smoothly) */}
      {projects.length > 1 && (
        <motion.div
          layout="position"
          transition={{ layout: LAYOUT_SPRING }}
          className="mt-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-lg py-0.5"
          role="tablist"
          aria-label="Jump to project"
        >
          {projects.map((item, idx) => {
            const isSelected = idx === safeIndex;
            return (
              <motion.button
                key={item.slug}
                layout
                transition={{ layout: LAYOUT_SPRING }}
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
                      stiffness: 420,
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
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0.01 : 0.24 }}
                    className="relative z-10 max-w-[120px] truncate overflow-hidden"
                  >
                    {item.title}
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </motion.div>
      )}
    </motion.div>
  );
}
