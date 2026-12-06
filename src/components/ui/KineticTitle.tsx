"use client";

import { Fragment, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useTheme } from "@/components/providers/ThemeProvider";

export function KineticTitle() {
  const { projects, profile } = usePortfolio();
  const { theme } = useTheme();
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const direction = useCarouselStore((s) => s.direction);
  const introDone = useCarouselStore((s) => s.introDone);
  const openProject = useCarouselStore((s) => s.openProject);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();
  const [hoveredChar, setHoveredChar] = useState<number | null>(null);

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const shownProject = introDone ? projects[safeIndex] : null;
  const text = shownProject ? shownProject.title : profile.brand;
  const accent = shownProject ? shownProject.accent : "#E8173A";
  const settledInk = theme === "light" ? "#141418" : "#f5f5f7";

  const words = text.split(" ");
  let globalIndex = 0;

  return (
    <motion.div
      layout
      transition={{
        layout: {
          type: "spring",
          stiffness: 320,
          damping: 32,
          mass: 0.9,
        },
      }}
      className="relative my-1.5 sm:my-2 lg:my-2.5 max-w-full"
    >
      <h1
        onClick={() => {
          if (shownProject) openProject(shownProject.slug);
        }}
        onMouseEnter={() => {
          if (shownProject) setCursor("view");
        }}
        onMouseLeave={() => {
          setHoveredChar(null);
          setCursor("default");
        }}
        title={shownProject ? `Open ${shownProject.title}` : undefined}
        className={`font-display uppercase leading-[0.9] sm:leading-[0.86] tracking-tight text-[clamp(2.5rem,11vw,4.5rem)] sm:text-[clamp(3.25rem,8vw,8.75rem)] text-fg select-none ${
          shownProject ? "cursor-pointer" : ""
        }`}
      >
        <AnimatePresence mode="popLayout" initial={true} custom={direction}>
          <motion.span
            key={text}
            custom={direction}
            initial="initial"
            animate="animate"
            exit="exit"
            variants={{
              initial: {},
              animate: {},
              exit: {},
            }}
            className="inline-flex flex-wrap items-baseline gap-x-[0.22em]"
          >
            {words.map((word, wordIdx) => {
              const chars = Array.from(word);
              return (
                <Fragment key={`${word}-${wordIdx}`}>
                  <span className="inline-block whitespace-nowrap">
                    {chars.map((char, charIdx) => {
                      const idx = globalIndex++;
                      const isCharHovered = hoveredChar === idx;
                      const isNeighbor =
                        hoveredChar !== null && Math.abs(hoveredChar - idx) === 1;
                      const yDuration = prefersReducedMotion ? 0.01 : 0.48;
                      const colorDuration = prefersReducedMotion ? 0.01 : 1.05;
                      const exitDuration = prefersReducedMotion ? 0.01 : 0.24;
                      const enterDelay = prefersReducedMotion ? 0 : idx * 0.022;
                      const exitDelay = prefersReducedMotion ? 0 : idx * 0.01;

                      return (
                        <span
                          key={`${char}-${charIdx}`}
                          onMouseEnter={() => {
                            if (!prefersReducedMotion) setHoveredChar(idx);
                          }}
                          className="inline-block overflow-visible align-top py-[0.06em] -my-[0.06em]"
                        >
                          <motion.span
                            className="inline-block will-change-transform"
                            custom={direction}
                            variants={{
                              initial: (dir: 1 | -1) => ({
                                y: prefersReducedMotion
                                  ? 0
                                  : dir > 0
                                    ? "85%"
                                    : "-85%",
                                opacity: 0,
                                filter: prefersReducedMotion
                                  ? "blur(0px)"
                                  : "blur(5px)",
                                color: accent,
                              }),
                              animate: {
                                y: isCharHovered ? -6 : isNeighbor ? -2 : 0,
                                opacity: 1,
                                filter: "blur(0px)",
                                color: isCharHovered
                                  ? accent
                                  : [accent, accent, settledInk],
                                transition: {
                                  y: isCharHovered || isNeighbor
                                    ? {
                                        type: "spring",
                                        stiffness: 520,
                                        damping: 22,
                                      }
                                    : {
                                        duration: yDuration,
                                        ease: [0.22, 1, 0.36, 1],
                                        delay: enterDelay,
                                      },
                                  opacity: {
                                    duration: 0.26,
                                    delay: enterDelay,
                                  },
                                  filter: {
                                    duration: 0.32,
                                    delay: enterDelay,
                                  },
                                  color: isCharHovered
                                    ? { duration: 0.14 }
                                    : {
                                        duration: colorDuration,
                                        times: [0, 0.52, 1],
                                        delay: enterDelay,
                                      },
                                },
                              },
                              exit: (dir: 1 | -1) => ({
                                y: prefersReducedMotion
                                  ? 0
                                  : dir > 0
                                    ? "-75%"
                                    : "75%",
                                opacity: 0,
                                filter: prefersReducedMotion
                                  ? "blur(0px)"
                                  : "blur(4px)",
                                transition: {
                                  duration: exitDuration,
                                  ease: [0.4, 0, 1, 1],
                                  delay: exitDelay,
                                },
                              }),
                            }}
                          >
                            {char}
                          </motion.span>
                        </span>
                      );
                    })}
                  </span>
                  {wordIdx < words.length - 1 && (
                    <span className="sr-only"> </span>
                  )}
                </Fragment>
              );
            })}
          </motion.span>
        </AnimatePresence>
      </h1>
    </motion.div>
  );
}
