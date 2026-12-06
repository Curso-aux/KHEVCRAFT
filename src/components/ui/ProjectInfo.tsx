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
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();
  const [btnHovered, setBtnHovered] = useState(false);

  if (!introDone || projects.length === 0) {
    return <div className="min-h-[156px] sm:min-h-[176px]" aria-hidden="true" />;
  }

  const safeIndex = activeIndex % projects.length;
  const project = projects[safeIndex];
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");
  const baseDur = prefersReducedMotion ? 0.01 : 0.4;
  const stepDelay = prefersReducedMotion ? 0 : 0.08;

  return (
    <div className="min-h-[156px] sm:min-h-[176px]">
      <AnimatePresence mode="wait">
        <motion.div
          key={project.slug}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: prefersReducedMotion ? 0.01 : 0.18 } }}
          className="flex flex-col gap-3 sm:gap-4"
        >
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: 0 }}
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] font-light tracking-[0.01em] text-fg/50"
          >
            <span className="font-mono text-[11px] tracking-widest text-fg/75 tabular-nums">
              {indexLabel}/{totalLabel}
            </span>
            <span className="text-fg/25" aria-hidden="true">
              —
            </span>
            <span className="tabular-nums">{project.year}</span>
            <span className="text-fg/25" aria-hidden="true">
              ·
            </span>
            <span>{project.role}</span>
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay }}
            className="text-[15px] sm:text-[17px] font-light text-fg/75 max-w-md leading-[1.6] tracking-[-0.012em] text-pretty"
          >
            {project.tagline}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 2 }}
            className="flex flex-wrap gap-1.5 sm:gap-2"
          >
            {project.stack.map((tech) => (
              <span
                key={tech}
                className="border border-white/[0.09] bg-white/[0.025] rounded-full px-3 py-1 text-[11px] sm:text-xs font-normal tracking-[-0.005em] text-fg/70"
              >
                {tech}
              </span>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 3 }}
            className="pt-1.5"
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
              className={`inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-full border px-6 py-3 sm:py-2.5 text-xs sm:text-[13px] font-medium tracking-[0.02em] transition-all duration-200 active:scale-[0.98] ${
                btnHovered
                  ? "border-fg bg-fg text-bg"
                  : "border-white/20 bg-white/[0.04] text-fg"
              }`}
            >
              <span>View Case Study</span>
              <span aria-hidden="true" className="text-sm leading-none">
                ↗
              </span>
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
