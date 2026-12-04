"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";

export function ProjectModal() {
  const { projects } = usePortfolio();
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 sm:p-6 backdrop-blur-md"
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
            className="relative w-full max-w-5xl max-h-[90svh] overflow-y-auto rounded-2xl border border-line bg-[#111113] p-6 sm:p-8 lg:p-10 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-6 border-b border-line pb-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-muted mb-3">
                  {String(projectIndex + 1).padStart(2, "0")} /{" "}
                  {String(projects.length).padStart(2, "0")} · {project.year} ·{" "}
                  {project.role}
                </p>
                <h2
                  id={titleId}
                  className="font-display text-5xl sm:text-6xl uppercase leading-[0.88] tracking-tight text-fg"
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
                          color: [project.accent, project.accent, "#f5f5f5"],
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-fg/80 transition-colors hover:border-fg hover:text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  ✕
                </span>
              </button>
            </div>

            {/* Gallery Carousel */}
            <div className="relative mt-6">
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
              <div className="mt-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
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
                            : "rgba(255,255,255,0.2)",
                      }}
                      className="h-2 w-6 rounded-full transition-colors"
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={scrollPrev}
                    onMouseEnter={() => setCursor("link")}
                    onMouseLeave={() => setCursor("default")}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-sm text-fg transition-colors hover:border-fg"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={scrollNext}
                    onMouseEnter={() => setCursor("link")}
                    onMouseLeave={() => setCursor("default")}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-sm text-fg transition-colors hover:border-fg"
                  >
                    →
                  </button>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="mt-8 grid gap-6 md:grid-cols-[1.5fr_1fr]">
              <div>
                <h3 className="font-mono text-xs uppercase tracking-widest text-muted mb-2">
                  Overview
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-fg/85">
                  {project.description}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-6">
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-widest text-muted mb-3">
                    Tech Stack
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-full border border-line px-3 py-1 font-mono text-xs text-fg/80"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                {(project.liveUrl || project.repoUrl) && (
                  <div className="flex flex-wrap gap-3">
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target={project.liveUrl === "#" ? undefined : "_blank"}
                        rel={project.liveUrl === "#" ? undefined : "noopener noreferrer"}
                        onClick={(e) => {
                          if (project.liveUrl === "#") e.preventDefault();
                        }}
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        style={{ backgroundColor: project.accent }}
                        className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                      >
                        <span>Live Site</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target={project.repoUrl === "#" ? undefined : "_blank"}
                        rel={project.repoUrl === "#" ? undefined : "noopener noreferrer"}
                        onClick={(e) => {
                          if (project.repoUrl === "#") e.preventDefault();
                        }}
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-fg transition-colors hover:border-fg"
                      >
                        <span>GitHub</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
