"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function CarouselHints() {
  const { projects } = usePortfolio();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const prefersReducedMotion = useReducedMotion();

  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const prev = useCarouselStore((s) => s.prev);
  const next = useCarouselStore((s) => s.next);
  const goTo = useCarouselStore((s) => s.goTo);
  const setCursor = useCarouselStore((s) => s.setCursor);

  if (selectedSlug !== null || projects.length === 0) return null;

  const safeIndex = activeIndex % projects.length;
  const activeAccent = projects[safeIndex]?.accent ?? "#E8173A";
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");

  const enterButton = () => setCursor("link");
  const leaveButton = () => setCursor(isDesktop ? "scroll" : "default");

  return (
    <>
      {/* Top Interactive Badge */}
      <div className="pointer-events-none absolute top-2.5 sm:top-3 lg:top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-full border border-line bg-surface/85 px-3 sm:px-3.5 py-1 sm:py-1.5 backdrop-blur-md shadow-sm whitespace-nowrap max-w-[calc(100%-2rem)]">
        <span className="relative flex h-2 w-2 shrink-0">
          {!prefersReducedMotion && (
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
              style={{ backgroundColor: activeAccent }}
            />
          )}
          <span
            className="relative inline-flex h-2 w-2 rounded-full"
            style={{ backgroundColor: activeAccent }}
          />
        </span>
        <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] sm:tracking-[0.16em] text-fg/85 truncate">
          {isDesktop ? (
            "Interactive 3D · Click laptop to preview"
          ) : (
            <>
              <span className="hidden sm:inline">Interactive 3D · </span>
              Tap laptop to preview
            </>
          )}
        </span>
      </div>

      {/* Desktop Left Vertical Navigation Rail */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="hidden lg:flex absolute left-6 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-3"
      >
        <button
          type="button"
          aria-label="Previous project"
          onClick={prev}
          onMouseEnter={enterButton}
          onMouseLeave={leaveButton}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/85 text-sm text-fg/80 backdrop-blur-md shadow-sm transition-colors hover:border-fg hover:text-fg focus-visible:outline-2 focus-visible:outline-fg"
        >
          ↑
        </button>

        <div
          role="tablist"
          aria-label="Project carousel"
          className="flex flex-col items-center gap-2 py-1"
        >
          {projects.map((project, i) => {
            const isActive = i === activeIndex;
            return (
              <button
                key={project.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Go to ${project.title}`}
                title={project.title}
                onClick={() => goTo(i)}
                onMouseEnter={enterButton}
                onMouseLeave={leaveButton}
                className="group flex items-center justify-center p-1 focus-visible:outline-2 focus-visible:outline-fg rounded-full"
              >
                <span
                  style={{
                    backgroundColor: isActive ? project.accent : undefined,
                  }}
                  className={`block rounded-full transition-all duration-300 ${
                    isActive
                      ? "h-6 w-1.5"
                      : "h-1.5 w-1.5 bg-fg/25 group-hover:bg-fg/65"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Next project"
          onClick={next}
          onMouseEnter={enterButton}
          onMouseLeave={leaveButton}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/85 text-sm text-fg/80 backdrop-blur-md shadow-sm transition-colors hover:border-fg hover:text-fg focus-visible:outline-2 focus-visible:outline-fg"
        >
          ↓
        </button>

        <span className="font-mono text-[10px] tracking-widest text-muted tabular-nums">
          {indexLabel}/{totalLabel}
        </span>
      </div>

      {/* Mobile Left / Right Prev & Next Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="flex lg:hidden pointer-events-none absolute inset-x-3 sm:inset-x-4 top-1/2 -translate-y-1/2 z-20 items-center justify-between"
      >
        <button
          type="button"
          aria-label="Previous project"
          onClick={prev}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/85 text-sm text-fg/90 backdrop-blur-md shadow-sm active:scale-95"
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Next project"
          onClick={next}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/85 text-sm text-fg/90 backdrop-blur-md shadow-sm active:scale-95"
        >
          →
        </button>
      </div>

      {/* Bottom-Center Scroll Mouse Indicator (Desktop) / Pagination + Swipe Hint (Mobile) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-none absolute bottom-2 sm:bottom-3 lg:bottom-4 left-1/2 -translate-x-1/2 z-20"
      >
        {isDesktop ? (
          <div className="flex items-center gap-3 rounded-full border border-line bg-surface/85 px-4 py-1.5 backdrop-blur-md shadow-sm whitespace-nowrap">
            {/* Animated Mouse Icon */}
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <svg
                width="18"
                height="28"
                viewBox="0 0 18 28"
                fill="none"
                className="text-fg/80 shrink-0"
              >
                <rect
                  x="1"
                  y="1"
                  width="16"
                  height="26"
                  rx="8"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <motion.circle
                  cx="9"
                  cy="8"
                  r="2"
                  fill={activeAccent}
                  animate={
                    prefersReducedMotion
                      ? { cy: 8, opacity: 1 }
                      : {
                          cy: [7, 16, 7],
                          opacity: [1, 0.35, 1],
                        }
                  }
                  transition={{
                    duration: 1.6,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </svg>
              <motion.span
                className="text-[11px] leading-none text-muted"
                animate={
                  prefersReducedMotion ? undefined : { y: [-1.5, 2, -1.5] }
                }
                transition={{
                  duration: 1.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                ↕
              </motion.span>
            </div>

            <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em]">
              <span className="text-fg/90">Scroll or Drag</span>
              <span className="h-3 w-px bg-line" aria-hidden="true" />
              <span className="text-muted">↑↓ Keys</span>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-line bg-surface/85 px-3 py-1.5 backdrop-blur-md shadow-sm whitespace-nowrap">
            <div
              role="tablist"
              aria-label="Project carousel"
              className="flex items-center gap-1"
            >
              {projects.map((project, i) => {
                const isActive = i === safeIndex;
                return (
                  <button
                    key={project.slug}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Go to ${project.title}`}
                    onClick={() => goTo(i)}
                    className="flex items-center justify-center p-1 rounded-full"
                  >
                    <span
                      style={{
                        backgroundColor: isActive ? project.accent : undefined,
                      }}
                      className={`block rounded-full transition-all duration-300 ${
                        isActive ? "h-1.5 w-5" : "h-1.5 w-1.5 bg-fg/30"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-fg/80 tabular-nums">
              {indexLabel}/{totalLabel} · Swipe
            </span>
          </div>
        )}
      </div>
    </>
  );
}
