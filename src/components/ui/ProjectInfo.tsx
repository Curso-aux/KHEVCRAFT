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
    return <div className="min-h-[176px]" aria-hidden="true" />;
  }

  const safeIndex = activeIndex % projects.length;
  const project = projects[safeIndex];
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");
  const baseDur = prefersReducedMotion ? 0.01 : 0.4;
  const stepDelay = prefersReducedMotion ? 0 : 0.08;

  return (
    <div className="min-h-[176px]">
      <AnimatePresence mode="wait">
        <motion.div
          key={project.slug}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: prefersReducedMotion ? 0.01 : 0.18 } }}
          className="flex flex-col gap-4"
        >
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: 0 }}
            className="font-mono text-xs sm:text-sm uppercase tracking-widest text-muted"
          >
            {indexLabel} / {totalLabel} · {project.year} · {project.role}
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay }}
            className="text-sm sm:text-base text-muted max-w-md leading-relaxed"
          >
            {project.tagline}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 2 }}
            className="flex flex-wrap gap-2"
          >
            {project.stack.map((tech) => (
              <span
                key={tech}
                className="border border-line rounded-full px-3 py-1 text-xs font-mono text-fg/80"
              >
                {tech}
              </span>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: baseDur, delay: stepDelay * 3 }}
            className="pt-1"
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
              style={{
                borderColor: project.accent,
                backgroundColor: btnHovered ? project.accent : "transparent",
                color: btnHovered ? "#ffffff" : "#f5f5f5",
              }}
              className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs sm:text-sm font-mono uppercase tracking-wider transition-colors duration-200"
            >
              <span>View project</span>
              <span aria-hidden="true">↗</span>
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
