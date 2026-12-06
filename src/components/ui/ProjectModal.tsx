"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { TechIcon } from "@/components/ui/TechIcon";
import { useCarouselStore } from "@/store/useCarouselStore";

function formatDisplayHost(url?: string): string {
  if (!url || url.trim() === "" || url.trim() === "#") return "";
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0] ?? "";
  }
}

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
  const [zoomedSrc, setZoomedSrc] = useState<string | null>(null);

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });

  const projectIndex = projects.findIndex((p) => p.slug === selectedSlug);
  const project = projectIndex >= 0 ? projects[projectIndex] : null;

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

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

  // Reset lightbox & slide state via event-driven key/close handlers and keyboard nav
  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && zoomedSrc) {
        e.stopPropagation();
        e.preventDefault();
        setZoomedSrc(null);
        return;
      }
      if (zoomedSrc) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        scrollPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        scrollNext();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [modalOpen, zoomedSrc, scrollPrev, scrollNext]);

  const handleCloseModal = () => {
    setZoomedSrc(null);
    setSelectedSlide(0);
    closeProject();
  };

  const dur = prefersReducedMotion ? 0.01 : 0.28;

  const hasLiveSite = Boolean(
    project?.liveUrl &&
      project.liveUrl.trim() !== "" &&
      project.liveUrl.trim() !== "#"
  );
  const hasRepoUrl = Boolean(
    project?.repoUrl &&
      project.repoUrl.trim() !== "" &&
      project.repoUrl.trim() !== "#"
  );
  const displayHost = formatDisplayHost(project?.liveUrl);
  const activeSlideSrc =
    project?.gallery[selectedSlide] ?? project?.gallery[0] ?? project?.cover;

  return (
    <AnimatePresence>
      {modalOpen && project && (
        <motion.div
          key="project-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur }}
          onClick={handleCloseModal}
          className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 backdrop-blur-md ${
            isLight ? "bg-black/45" : "bg-black/80"
          }`}
        >
          {/* Accent-Tinted Outer Rim Wrapper */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: dur, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: isLight
                ? `linear-gradient(145deg, ${project.accent}55 0%, rgba(20,20,24,0.14) 36%, rgba(20,20,24,0.08) 100%)`
                : `linear-gradient(145deg, ${project.accent}66 0%, rgba(255,255,255,0.14) 32%, rgba(255,255,255,0.05) 70%, rgba(255,255,255,0.12) 100%)`,
              boxShadow: isLight
                ? `0 28px 70px -24px rgba(17,17,21,0.35), 0 0 0 1px rgba(17,17,21,0.05)`
                : `0 32px 80px -24px rgba(0,0,0,0.9), 0 0 48px -24px ${project.accent}55`,
            }}
            className="relative w-full max-w-5xl max-h-[92dvh] rounded-[24px] p-[1px]"
          >
            <div
              style={{
                background: isLight
                  ? "linear-gradient(180deg, #ffffff 0%, #f8f6f1 100%)"
                  : "linear-gradient(180deg, #16161b 0%, #0e0e12 100%)",
              }}
              className="relative max-h-[calc(92dvh-2px)] overflow-y-auto no-scrollbar overscroll-contain rounded-[23px] p-4 sm:p-6 lg:p-7"
            >
              {/* Subtle Ambient Project Accent Aura */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-80"
                style={{
                  background: `radial-gradient(60% 90% at 15% 0%, ${project.accent}${isLight ? "14" : "22"} 0%, transparent 72%)`,
                }}
              />

              {/* Header */}
              <div className="relative z-10 flex items-start justify-between gap-4 pb-4 sm:pb-5 border-b border-line/80">
                <div className="min-w-0 space-y-2">
                  {/* Structured Metadata Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-widest text-fg tabular-nums">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: project.accent }}
                      />
                      {String(projectIndex + 1).padStart(2, "0")}/
                      {String(projects.length).padStart(2, "0")}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2/80 px-2.5 py-0.5 font-mono text-[10px] text-muted tabular-nums">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3 w-3"
                        aria-hidden="true"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2.5" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      <span>{project.year}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2/80 px-2.5 py-0.5 font-mono text-[10px] text-muted">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3 w-3"
                        aria-hidden="true"
                      >
                        <polyline points="16 18 22 12 16 6" />
                        <polyline points="8 6 2 12 8 18" />
                      </svg>
                      <span>{project.role}</span>
                    </span>
                  </div>

                  {/* Kinetic Display Title */}
                  <h2
                    id={titleId}
                    className="font-display text-3xl sm:text-5xl lg:text-[54px] uppercase leading-[0.9] tracking-tight text-fg break-words"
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

                  {project.tagline && (
                    <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
                      {project.tagline}
                    </p>
                  )}
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  aria-label="Close"
                  onClick={handleCloseModal}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface/90 text-fg/80 transition-colors hover:border-fg hover:text-fg focus-visible:outline-2 focus-visible:outline-fg"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Framed Full-Bleed Uncropped Screenshot Showcase */}
              <div className="relative z-10 mt-4 sm:mt-5">
                <div className="overflow-hidden rounded-2xl border border-line-strong/80 bg-bg shadow-lg">
                  {/* Sleek Studio Window Chrome Bar */}
                  <div
                    className={`flex items-center justify-between gap-3 border-b px-3.5 py-2 ${
                      isLight
                        ? "border-line bg-surface-2/90"
                        : "border-white/[0.07] bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500/75" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/75" />
                    </div>

                    <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-0.5 font-mono text-[10px] text-muted max-w-[260px] truncate">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3 w-3 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      >
                        <rect x="4" y="11" width="16" height="10" rx="2" />
                        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                      </svg>
                      <span className="truncate">
                        {displayHost || `${project.slug}.local`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted tabular-nums">
                        {String(selectedSlide + 1).padStart(2, "0")}/
                        {String(project.gallery.length).padStart(2, "0")}
                      </span>
                      {activeSlideSrc && (
                        <button
                          type="button"
                          title="Expand fullscreen"
                          aria-label="Expand screenshot fullscreen"
                          onClick={() => setZoomedSrc(activeSlideSrc)}
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors hover:border-fg hover:text-fg"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          >
                            <polyline points="15 3 21 3 21 9" />
                            <polyline points="9 21 3 21 3 15" />
                            <line x1="21" y1="3" x2="14" y2="10" />
                            <line x1="3" y1="21" x2="10" y2="14" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Uncropped 16:9 Showcase Viewport */}
                  <div className="relative group/stage">
                    <div
                      ref={emblaRef}
                      className={`overflow-hidden ${
                        isLight ? "bg-[#eeece6]" : "bg-[#09090c]"
                      }`}
                    >
                      <div className="flex">
                        {project.gallery.map((src, i) => (
                          <div
                            key={`${src}-${i}`}
                            className="relative aspect-[16/9] max-h-[54dvh] w-full shrink-0 grow-0 basis-full flex items-center justify-center p-2 sm:p-3"
                          >
                            <button
                              type="button"
                              onClick={() => setZoomedSrc(src)}
                              onMouseEnter={() => setCursor("view")}
                              onMouseLeave={() => setCursor("default")}
                              aria-label={`Zoom ${project.title} screenshot ${i + 1}`}
                              className="relative h-full w-full cursor-zoom-in"
                            >
                              <Image
                                src={src}
                                alt={`${project.title} screenshot ${i + 1}`}
                                fill
                                unoptimized
                                sizes="(max-width: 1024px) 100vw, 960px"
                                className="object-contain rounded-lg"
                              />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Floating Prev / Next Controls on Stage Edges */}
                    {project.gallery.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Previous screenshot"
                          onClick={scrollPrev}
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-fg shadow-md backdrop-blur-md transition-all hover:border-fg hover:scale-105 active:scale-95"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-4 w-4"
                            aria-hidden="true"
                          >
                            <path d="m15 18-6-6 6-6" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          aria-label="Next screenshot"
                          onClick={scrollNext}
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-fg shadow-md backdrop-blur-md transition-all hover:border-fg hover:scale-105 active:scale-95"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-4 w-4"
                            aria-hidden="true"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Interactive Visual Thumbnail Filmstrip */}
                {project.gallery.length > 1 && (
                  <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                    {project.gallery.map((src, i) => {
                      const active = i === selectedSlide;
                      return (
                        <button
                          key={`thumb-${src}-${i}`}
                          type="button"
                          aria-label={`View screenshot ${i + 1}`}
                          onClick={() => emblaApi?.scrollTo(i)}
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          style={{
                            borderColor: active ? project.accent : undefined,
                          }}
                          className={`relative h-12 sm:h-14 aspect-[16/9] shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                            active
                              ? "opacity-100 shadow-sm"
                              : "border-line opacity-55 hover:opacity-90"
                          } ${isLight ? "bg-[#eeece6]" : "bg-[#09090c]"}`}
                        >
                          <Image
                            src={src}
                            alt={`Thumbnail ${i + 1}`}
                            fill
                            unoptimized
                            sizes="120px"
                            className="object-contain p-0.5"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bento Details Grid */}
              <div className="relative z-10 mt-5 grid gap-3.5 md:grid-cols-[1.45fr_1fr]">
                {/* Overview Card */}
                <div className="rounded-2xl border border-line bg-input/75 p-4 sm:p-5 space-y-2.5">
                  <h3 className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6M8 13h8M8 17h5" />
                    </svg>
                    <span>Overview</span>
                  </h3>
                  <p className="text-sm sm:text-[15px] font-light leading-[1.68] tracking-[-0.01em] text-fg/85 text-pretty">
                    {project.description}
                  </p>
                </div>

                {/* Stack & Links Card */}
                <div className="rounded-2xl border border-line bg-input/75 p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <h3 className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      >
                        <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                        <path d="m2 17 10 5 10-5" />
                        <path d="m2 12 10 5 10-5" />
                      </svg>
                      <span>Stack</span>
                    </h3>
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {project.stack.map((tech) => (
                        <span
                          key={tech}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-fg/85 shadow-2xs"
                        >
                          <TechIcon name={tech} className="h-3.5 w-3.5 shrink-0" />
                          <span>{tech}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Links / Status Footer */}
                  <div className="pt-3 border-t border-line/70 flex flex-wrap items-center gap-2">
                    {hasLiveSite ? (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        style={{ backgroundColor: project.accent }}
                        className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-full px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="9.5" />
                          <path d="M2.5 12h19" />
                          <path d="M12 2.5a15 15 0 0 1 4 9.5 15 15 0 0 1-4 9.5 15 15 0 0 1-4-9.5 15 15 0 0 1 4-9.5Z" />
                        </svg>
                        <span>Live Site</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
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
                        className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg transition-colors hover:border-fg"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        >
                          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                          <path d="M9 18c-4.51 2-5-2-7-2" />
                        </svg>
                        <span>GitHub</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Fullscreen Lightbox Overlay */}
          <AnimatePresence>
            {zoomedSrc && (
              <motion.div
                key="project-zoom-lightbox"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomedSrc(null);
                }}
                className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-3 sm:p-6 backdrop-blur-lg"
              >
                <button
                  type="button"
                  aria-label="Close fullscreen preview"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoomedSrc(null);
                  }}
                  className="fixed top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:border-white"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative h-[88dvh] w-[94vw] max-w-7xl"
                >
                  <Image
                    src={zoomedSrc}
                    alt={`${project.title} full screenshot`}
                    fill
                    unoptimized
                    sizes="94vw"
                    className="object-contain"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
