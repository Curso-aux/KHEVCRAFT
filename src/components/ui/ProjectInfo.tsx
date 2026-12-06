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
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();
  const [btnHovered, setBtnHovered] = useState(false);

  if (!introDone || projects.length === 0) {
    return <div className="min-h-[148px] sm:min-h-[164px]" aria-hidden="true" />;
  }

  const safeIndex = activeIndex % projects.length;
  const project = projects[safeIndex];
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");
  const baseDur = prefersReducedMotion ? 0.01 : 0.4;
  const stepDelay = prefersReducedMotion ? 0 : 0.07;

  return (
    <div className="min-h-[148px] sm:min-h-[164px]">
      <AnimatePresence mode="wait">
        <motion.div
          key={project.slug}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: prefersReducedMotion ? 0.01 : 0.16 },
          }}
          className="flex flex-col gap-3"
        >
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: 0 }}
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] font-normal tracking-[0.01em] text-muted"
          >
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-widest text-fg tabular-nums shadow-2xs"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: project.accent }}
              />
              {indexLabel}/{totalLabel}
            </span>
            <span className="tabular-nums font-medium text-fg/75">
              {project.year}
            </span>
            <span className="text-fg/25" aria-hidden="true">
              ·
            </span>
            <span>{project.role}</span>
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay }}
            className="text-[15px] sm:text-[17px] font-normal text-fg/80 max-w-md leading-[1.6] tracking-[-0.012em] text-pretty"
          >
            {project.tagline}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 2 }}
            className="flex flex-wrap gap-1.5 sm:gap-2"
          >
            {project.stack.map((tech) => (
              <span
                key={tech}
                className="border border-line bg-surface rounded-full px-3 py-1 text-[11px] sm:text-xs font-medium tracking-[-0.005em] text-fg/80 shadow-2xs"
              >
                {tech}
              </span>
            ))}
          </motion.div>

          {/* Primary CTA + Friendly Project Switcher */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 3 }}
            className="pt-1.5 flex flex-wrap items-center gap-2.5"
          >
            <button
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
              style={
                btnHovered
                  ? {
                      backgroundColor: project.accent,
                      borderColor: project.accent,
                      color: "#ffffff",
                    }
                  : undefined
              }
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2.5 rounded-full border border-fg bg-fg px-6 py-2.5 text-xs sm:text-[13px] font-medium tracking-[0.02em] text-bg shadow-sm transition-all duration-200 active:scale-[0.98]"
            >
              <span>View Case Study</span>
              <span aria-hidden="true" className="text-sm leading-none">
                ↗
              </span>
            </button>

            {projects.length > 1 && (
              <div className="inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={prev}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  aria-label="Previous project"
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
                >
                  <span aria-hidden="true">←</span>
                  <span>Prev</span>
                </button>
                <span className="h-3.5 w-px bg-line" aria-hidden="true" />
                <button
                  type="button"
                  onClick={next}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  aria-label="Next project"
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
                >
                  <span>Next</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
