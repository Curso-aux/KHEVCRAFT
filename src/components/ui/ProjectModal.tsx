"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { TechIcon } from "@/components/ui/TechIcon";
import { useCarouselStore } from "@/store/useCarouselStore";

export function ProjectModal() {
  const { projects } = usePortfolio();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const settledInk = isLight ? "#111115" : "#f5f5f7";
  const modalOpen = useCarouselStore((s) => s.modalOpen);
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const closeProject = useCarouselStore((s) => s.closeProject);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();

  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [selectedSlide, setSelectedSlide] = useState(0);

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });

  const projectIndex = projects.findIndex((p) => p.slug === selectedSlug);
  const project = projectIndex >= 0 ? projects[projectIndex] : null;

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      setSelectedSlide(emblaApi.selectedScrollSnap());
    };
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (modalOpen && emblaApi) {
      emblaApi.scrollTo(0, true);
    }
  }, [modalOpen, selectedSlug, emblaApi]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const dur = prefersReducedMotion ? 0.01 : 0.28;

  return (
    <AnimatePresence>
      {modalOpen && project && (
        <motion.div
          key="project-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur }}
          onClick={closeProject}
          className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 backdrop-blur-md ${
            isLight ? "bg-black/45" : "bg-black/75"
          }`}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="studio-card relative w-full max-w-5xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl p-4 sm:p-6 lg:p-7 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 sm:gap-6 border-b border-line pb-3.5 sm:pb-5">
              <div className="min-w-0">
                <p className="text-xs font-light tracking-[0.02em] text-muted mb-1.5 sm:mb-2">
                  <span className="font-mono text-[11px] text-fg/80 tabular-nums">
                    {String(projectIndex + 1).padStart(2, "0")}/
                    {String(projects.length).padStart(2, "0")}
                  </span>
                  <span className="mx-2 text-fg/25">—</span>
                  {project.year}
                  <span className="mx-2 text-fg/25">·</span>
                  {project.role}
                </p>
                <h2
                  id={titleId}
                  className="font-display text-3xl sm:text-5xl lg:text-6xl uppercase leading-[0.92] sm:leading-[0.88] tracking-tight text-fg break-words"
                >
                  {Array.from(project.title).map((char, idx) => (
                    <span
                      key={`${char}-${idx}`}
                      className="inline-block overflow-hidden align-top py-[0.05em] -my-[0.05em]"
                    >
                      <motion.span
                        className="inline-block"
                        initial={{ y: "110%", color: project.accent }}
                        animate={{
                          y: 0,
                          color: [project.accent, project.accent, settledInk],
                        }}
                        transition={{
                          y: {
                            duration: prefersReducedMotion ? 0.01 : 0.5,
                            ease: [0.22, 1, 0.36, 1],
                            delay: prefersReducedMotion ? 0 : idx * 0.025,
                          },
                          color: {
                            duration: prefersReducedMotion ? 0.01 : 0.75,
                            times: [0, 0.45, 1],
                            delay: prefersReducedMotion ? 0 : idx * 0.02,
                          },
                        }}
                      >
                        {char === " " ? "\u00A0" : char}
                      </motion.span>
                    </span>
                  ))}
                </h2>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                aria-label="Close"
                onClick={closeProject}
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-fg/80 transition-colors hover:border-fg hover:text-fg focus-visible:outline-2 focus-visible:outline-fg"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  ✕
                </span>
              </button>
            </div>

            {/* Gallery Carousel */}
            <div className="relative mt-4 sm:mt-5">
              <div
                ref={emblaRef}
                className="overflow-hidden rounded-xl border border-line bg-bg"
              >
                <div className="flex">
                  {project.gallery.map((src, i) => (
                    <div
                      key={src}
                      className="relative aspect-[16/10] w-full shrink-0 grow-0 basis-full"
                    >
                      <Image
                        src={src}
                        alt={`${project.title} screenshot ${i + 1}`}
                        fill
                        unoptimized
                        sizes="(max-width: 1024px) 100vw, 960px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Prev / Next Gallery Buttons */}
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {project.gallery.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-label={`View screenshot ${i + 1}`}
                      onClick={() => emblaApi?.scrollTo(i)}
                      onMouseEnter={() => setCursor("link")}
                      onMouseLeave={() => setCursor("default")}
                      style={{
                        backgroundColor:
                          i === selectedSlide
                            ? project.accent
                            : isLight
                              ? "rgba(17,17,21,0.22)"
                              : "rgba(255,255,255,0.2)",
                      }}
                      className="h-2 w-5 sm:w-6 rounded-full transition-colors"
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={scrollPrev}
                    onMouseEnter={() => setCursor("link")}
                    onMouseLeave={() => setCursor("default")}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-sm text-fg transition-colors hover:border-fg active:scale-95"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={scrollNext}
                    onMouseEnter={() => setCursor("link")}
                    onMouseLeave={() => setCursor("default")}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-sm text-fg transition-colors hover:border-fg active:scale-95"
                  >
                    →
                  </button>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="mt-5 sm:mt-6 grid gap-5 md:grid-cols-[1.5fr_1fr]">
              <div>
                <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-2">
                  Overview
                </h3>
                <p className="text-[15px] sm:text-base font-light leading-[1.68] tracking-[-0.01em] text-fg/85 text-pretty">
                  {project.description}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-2">
                    Technologies
                  </h3>
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 text-xs font-normal text-fg/80"
                      >
                        <TechIcon name={tech} className="h-3.5 w-3.5 shrink-0" />
                        <span>{tech}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {(() => {
                  const hasLiveSite = Boolean(
                    project.liveUrl &&
                      project.liveUrl.trim() !== "" &&
                      project.liveUrl.trim() !== "#"
                  );
                  const hasRepoUrl = Boolean(
                    project.repoUrl &&
                      project.repoUrl.trim() !== "" &&
                      project.repoUrl.trim() !== "#"
                  );

                  if (!hasLiveSite && !hasRepoUrl) {
                    return (
                      <div className="inline-flex items-center gap-2 self-start rounded-full border border-line bg-surface-2 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-muted"
                        />
                        <span>Local-Hosted Project</span>
                      </div>
                    );
                  }

                  return (
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                      {hasLiveSite ? (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          style={{ backgroundColor: project.accent }}
                          className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full px-5 py-3 sm:py-2.5 font-mono text-xs uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                        >
                          <span>Live Site</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider text-muted">
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full bg-muted"
                          />
                          <span>Local-Hosted</span>
                        </span>
                      )}
                      {hasRepoUrl && (
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full border border-line px-5 py-3 sm:py-2.5 font-mono text-xs uppercase tracking-wider text-fg transition-colors hover:border-fg"
                        >
                          <span>GitHub</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
