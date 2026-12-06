"use client";

import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function CarouselHints() {
  const { projects } = usePortfolio();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const prev = useCarouselStore((s) => s.prev);
  const next = useCarouselStore((s) => s.next);
  const goTo = useCarouselStore((s) => s.goTo);
  const openProject = useCarouselStore((s) => s.openProject);
  const setCursor = useCarouselStore((s) => s.setCursor);

  if (selectedSlug !== null || projects.length === 0) return null;

  const safeIndex = activeIndex % projects.length;
  const activeProject = projects[safeIndex];
  const activeAccent = activeProject?.accent ?? "#E8173A";
  const indexLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(projects.length).padStart(2, "0");

  const enterButton = () => setCursor("link");
  const leaveButton = () => setCursor(isDesktop ? "scroll" : "default");

  return (
    <>
      {/* Desktop Left Vertical Navigation Rail */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="hidden lg:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-2.5"
      >
        <button
          type="button"
          aria-label="Previous project"
          title="Previous project (↑)"
          onClick={prev}
          onMouseEnter={enterButton}
          onMouseLeave={leaveButton}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/95 text-sm text-fg/85 backdrop-blur-md shadow-sm transition-all hover:border-fg hover:text-fg hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-fg"
        >
          ↑
        </button>

        <div
          role="tablist"
          aria-label="Project carousel"
          className="flex flex-col items-center gap-1.5 rounded-full border border-line bg-surface/85 px-1.5 py-2 backdrop-blur-md shadow-sm"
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
                      ? "h-5 w-1.5"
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
          title="Next project (↓)"
          onClick={next}
          onMouseEnter={enterButton}
          onMouseLeave={leaveButton}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/95 text-sm text-fg/85 backdrop-blur-md shadow-sm transition-all hover:border-fg hover:text-fg hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-fg"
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
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/95 text-sm text-fg backdrop-blur-md shadow-sm active:scale-95"
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Next project"
          onClick={next}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/95 text-sm text-fg backdrop-blur-md shadow-sm active:scale-95"
        >
          →
        </button>
      </div>

      {/* Clean Bottom-Center Interactive Stage Bar (never clipped, always clickable) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-2.5 sm:bottom-3 lg:bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-2rem)]"
      >
        {isDesktop ? (
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface/95 p-1 pl-3 pr-3.5 backdrop-blur-md shadow-md whitespace-nowrap">
            <button
              type="button"
              onClick={() => activeProject && openProject(activeProject.slug)}
              onMouseEnter={enterButton}
              onMouseLeave={leaveButton}
              className="inline-flex items-center gap-2 rounded-full px-1 py-0.5 text-[11px] font-medium text-fg transition-opacity hover:opacity-80"
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: activeAccent }}
              />
              <span>Click laptop to preview</span>
            </button>
            <span className="h-3.5 w-px bg-line" aria-hidden="true" />
            <span className="text-[11px] text-muted">
              Scroll or drag to browse
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-full border border-line bg-surface/95 px-3 py-1.5 backdrop-blur-md shadow-sm whitespace-nowrap">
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
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted tabular-nums">
              {indexLabel}/{totalLabel} · Tap to open
            </span>
          </div>
        )}
      </div>
    </>
  );
}
