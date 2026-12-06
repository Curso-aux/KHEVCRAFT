"use client";

import { Fragment } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useTheme } from "@/components/providers/ThemeProvider";

export function KineticTitle() {
  const { projects, profile } = usePortfolio();
  const { theme } = useTheme();
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const introDone = useCarouselStore((s) => s.introDone);
  const prefersReducedMotion = useReducedMotion();

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const shownProject = introDone ? projects[safeIndex] : null;
  const text = shownProject ? shownProject.title : profile.brand;
  const accent = shownProject ? shownProject.accent : "#E8173A";
  const settledInk = theme === "light" ? "#111115" : "#f5f5f7";

  const words = text.split(" ");
  let globalIndex = 0;

  return (
    <div className="relative my-1.5 sm:my-2 lg:my-3 max-w-full overflow-hidden">
      <h1 className="font-display uppercase leading-[0.88] sm:leading-[0.85] tracking-tight text-[clamp(2.4rem,11vw,4.5rem)] sm:text-[clamp(3.25rem,8.5vw,9.5rem)] text-fg">
        <AnimatePresence mode="popLayout" initial={true}>
          <motion.span
            key={text}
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
                      const yDuration = prefersReducedMotion ? 0.01 : 0.6;
                      const colorDuration = prefersReducedMotion ? 0.01 : 1.4;
                      const exitDuration = prefersReducedMotion ? 0.01 : 0.35;
                      const enterDelay = prefersReducedMotion ? 0 : idx * 0.03;
                      const exitDelay = prefersReducedMotion ? 0 : idx * 0.015;

                      return (
                        <span
                          key={`${char}-${charIdx}`}
                          className="inline-block overflow-hidden align-top py-[0.06em] -my-[0.06em]"
                        >
                          <motion.span
                            className="inline-block"
                            variants={{
                              initial: { y: "110%", color: accent },
                              animate: {
                                y: 0,
                                color: [accent, accent, settledInk],
                                transition: {
                                  y: {
                                    duration: yDuration,
                                    ease: [0.22, 1, 0.36, 1],
                                    delay: enterDelay,
                                  },
                                  color: {
                                    duration: colorDuration,
                                    times: [0, 0.6, 1],
                                    delay: enterDelay,
                                  },
                                },
                              },
                              exit: {
                                y: "-110%",
                                transition: {
                                  duration: exitDuration,
                                  ease: [0.65, 0, 0.35, 1],
                                  delay: exitDelay,
                                },
                              },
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
    </div>
  );
}
