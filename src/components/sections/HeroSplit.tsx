"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { KineticTitle } from "@/components/ui/KineticTitle";
import { ProjectInfo } from "@/components/ui/ProjectInfo";
import { CarouselHints } from "@/components/ui/CarouselHints";
import { Loader } from "@/components/ui/Loader";
import { TechIcon } from "@/components/ui/TechIcon";

const Scene = dynamic(() => import("@/components/three/Scene"), {
  ssr: false,
});

export function HeroSplit() {
  const { profile, projects, site } = usePortfolio();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const activeSlide = useCarouselStore((s) => s.activeSlide);
  const setActiveSlide = useCarouselStore((s) => s.setActiveSlide);
  const mobileZoomOpen = useCarouselStore((s) => s.mobileZoomOpen);
  const setMobileZoomOpen = useCarouselStore((s) => s.setMobileZoomOpen);
  const switchFocusedProject = useCarouselStore((s) => s.switchFocusedProject);
  const closeProject = useCarouselStore((s) => s.closeProject);
  const setIntroDone = useCarouselStore((s) => s.setIntroDone);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const prefersReducedMotion = useReducedMotion();
  const isLaptopZoomed = selectedSlug !== null;
  const mobileSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  const focusedProjectIndex = projects.findIndex((p) => p.slug === selectedSlug);
  const focusedProject =
    focusedProjectIndex >= 0 ? projects[focusedProjectIndex] : null;
  const focusedGallery = focusedProject
    ? focusedProject.gallery.length > 0
      ? focusedProject.gallery
      : [focusedProject.cover]
    : [];
  const safeFocusedSlide =
    focusedGallery.length > 0
      ? ((activeSlide % focusedGallery.length) + focusedGallery.length) %
        focusedGallery.length
      : 0;
  const focusedActiveSrc =
    focusedGallery[safeFocusedSlide] ?? focusedProject?.cover ?? "";

  const stepMobileSlide = (delta: number) => {
    if (focusedGallery.length <= 1) return;
    setActiveSlide(
      (safeFocusedSlide + delta + focusedGallery.length) % focusedGallery.length
    );
  };
  const [cardHovered, setCardHovered] = useState(false);

  // Pause the 3D WebGL loop completely when the user scrolls below the hero section
  useEffect(() => {
    const el = heroSectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsHeroVisible(entry.isIntersecting);
      },
      { rootMargin: "120px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const activeAccent = projects[safeIndex]?.accent ?? "#E8173A";

  const frontEndSkills = profile.skills.filter(
    (s) => s.category === "Front-End"
  );
  const backEndSkills = profile.skills.filter(
    (s) => s.category !== "Front-End"
  );
  const maxShowcaseIcons = 7;
  const feTake = Math.min(
    frontEndSkills.length,
    Math.max(4, maxShowcaseIcons - backEndSkills.length)
  );
  const beTake = Math.min(backEndSkills.length, maxShowcaseIcons - feTake);
  const showcaseSkills = [
    ...frontEndSkills.slice(0, feTake),
    ...backEndSkills.slice(0, beTake),
  ];
  const remainingSkillsCount = Math.max(
    0,
    profile.skills.length - showcaseSkills.length
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setIntroDone(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [setIntroDone]);

  // Align hero cleanly, lock page scroll, and reset custom cursor while zoomed into the 3D laptop
  useEffect(() => {
    if (!isLaptopZoomed) return;
    setCursor("default");
    if (window.scrollY > 2) {
      window.scrollTo({
        top: 0,
        behavior: isDesktop ? "smooth" : "instant",
      });
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isLaptopZoomed, isDesktop, setCursor]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const state = useCarouselStore.getState();

      if (e.key === "Escape") {
        if (state.selectedSlug !== null) {
          state.closeProject();
        }
        return;
      }

      if (state.selectedSlug !== null) return;

      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        state.prev();
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        state.next();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <section
      ref={heroSectionRef}
      id="work"
      className="relative flex flex-col pt-14 sm:pt-15 lg:pt-0 lg:block min-h-0 lg:h-[100svh] lg:min-h-[680px] lg:max-h-[960px] overflow-x-clip lg:overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid"
      />
      {/* Dynamic Ambient Studio Aura synced with active project accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: isLight
            ? `radial-gradient(ellipse 52% 58% at 28% 52%, ${activeAccent}20 0%, transparent 70%), radial-gradient(ellipse 46% 50% at 84% 22%, ${activeAccent}14 0%, transparent 68%)`
            : `radial-gradient(ellipse 48% 54% at 28% 50%, ${activeAccent}1f 0%, transparent 68%)`,
        }}
      />

      {/* 3D Studio Stage: NEVER resizes or remounts on desktop (full-bleed) or mobile (exact same height & top offset) -> ZERO flicker */}
      <div
        key="hero-3d-studio-stage"
        onMouseEnter={() => {
          if (useCarouselStore.getState().selectedSlug === null) {
            setCursor("scroll");
          }
        }}
        onMouseLeave={() => setCursor("default")}
        onPointerDown={(e) => {
          if (!isLaptopZoomed || isDesktop) return;
          mobileSwipeRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!isLaptopZoomed || isDesktop || !mobileSwipeRef.current) return;
          const start = mobileSwipeRef.current;
          mobileSwipeRef.current = null;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy)) {
            stepMobileSlide(dx < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={() => {
          mobileSwipeRef.current = null;
        }}
        className={
          isLaptopZoomed
            ? isDesktop
              ? "lg:absolute lg:inset-0 lg:z-50 lg:h-full lg:w-full overflow-hidden touch-none"
              : "fixed top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(3.75rem+env(safe-area-inset-top))] inset-x-0 z-50 h-[clamp(260px,40svh,350px)] w-full bg-bg overflow-hidden touch-pan-y"
            : "relative h-[clamp(260px,40svh,350px)] w-full lg:absolute lg:inset-0 lg:z-10 lg:h-full lg:w-full touch-pan-y lg:touch-none overflow-hidden"
        }
      >
        <div className="relative z-10 h-full w-full">
          <Scene projects={projects} paused={!isHeroVisible && !isLaptopZoomed} />
        </div>

        {/* Desktop Seamless Right-Side Backdrop Scrim (fades smoothly away as camera glides to center) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none hidden lg:block absolute inset-y-0 right-0 w-[56%] z-[15] bg-gradient-to-l from-bg via-bg/95 via-58% to-transparent transition-opacity duration-500 ${
            isLaptopZoomed ? "opacity-0" : "opacity-100"
          }`}
        />

        {/* Subtle Bottom Edge Blend */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 z-[15] bg-gradient-to-t from-bg/85 via-bg/30 to-transparent transition-opacity duration-300 ${
            isLaptopZoomed ? "opacity-0" : "opacity-100"
          }`}
        />

        {/* Left-Column Carousel Controls (fade smoothly away on zoom) */}
        <div
          className={`pointer-events-none absolute inset-0 lg:w-[54%] z-20 transition-opacity duration-300 ${
            isLaptopZoomed ? "opacity-0" : "opacity-100"
          }`}
        >
          {!isLaptopZoomed && <CarouselHints />}
        </div>

        <Loader />
      </div>

      {/* Layout flow placeholder on mobile/tablet while 3D stage is pinned in-place (placed AFTER stage so React never shifts the canvas index) */}
      {isLaptopZoomed && !isDesktop && (
        <div
          aria-hidden="true"
          className="lg:hidden h-[clamp(260px,40svh,350px)] w-full shrink-0"
        />
      )}

      {/* Smooth Animated Exit Header Bar (Desktop Floating Pill / Mobile Top Bar over Navbar slot) */}
      <AnimatePresence>
        {isLaptopZoomed && isDesktop && (
          <motion.div
            key="desktop-zoom-topbar"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{
              duration: prefersReducedMotion ? 0.01 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="fixed top-4 left-5 right-5 z-[60] flex items-center justify-between pointer-events-none"
          >
            <button
              type="button"
              onClick={closeProject}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/90 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg shadow-xl backdrop-blur-md transition-colors hover:border-fg active:scale-95"
            >
              <span aria-hidden="true">←</span>
              <span>Back to Studio</span>
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/85 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted backdrop-blur-md">
              <span>ESC to exit · ← → slides</span>
            </span>
          </motion.div>
        )}

        {isLaptopZoomed && !isDesktop && focusedProject && (
          <motion.div
            key="mobile-zoom-topbar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.22 }}
            className="fixed top-0 inset-x-0 z-[60] h-[calc(3.5rem+env(safe-area-inset-top))] sm:h-[calc(3.75rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-3.5 flex items-center justify-between gap-2 border-b border-line bg-bg/95 backdrop-blur-xl"
          >
            <button
              type="button"
              onClick={closeProject}
              className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-wider text-fg active:scale-95"
            >
              <span aria-hidden="true">←</span>
              <span>Back</span>
            </button>

            <span className="truncate font-display text-base uppercase tracking-wide text-fg">
              {focusedProject.title}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[10px] text-fg tabular-nums">
                {safeFocusedSlide + 1}/{focusedGallery.length}
              </span>
              <button
                type="button"
                onClick={() => setMobileZoomOpen(true)}
                aria-label="Zoom screenshot fullscreen"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-surface text-xs text-fg active:scale-95"
              >
                ⤢
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile & Tablet Smooth Slide-Up Project Info Sheet Below Zoomed 3D Laptop */}
      <AnimatePresence>
        {isLaptopZoomed && !isDesktop && focusedProject && (
          <motion.div
            key="mobile-slideup-sheet"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { y: "100%", opacity: 0.5 }
            }
            animate={{ y: 0, opacity: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { y: "100%", opacity: 0 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.01 : 0.42,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`fixed inset-x-0 bottom-0 top-[calc(3.5rem+env(safe-area-inset-top)+clamp(260px,40svh,350px))] sm:top-[calc(3.75rem+env(safe-area-inset-top)+clamp(260px,40svh,350px))] z-[55] flex flex-col rounded-t-[24px] border-t border-line-strong/80 shadow-[0_-18px_48px_rgba(0,0,0,0.45)] overflow-hidden ${
              isLight ? "bg-surface" : "bg-[#111116]"
            }`}
          >
            {/* Subtle Sheet Grab Pill Handle */}
            <div className="flex justify-center pt-2 pb-1 shrink-0" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-fg/20" />
            </div>

            {/* Scrollable Mobile Project Info */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-1.5 pb-4 space-y-3.5">
              {/* Swipe Hint + Thumbnail Filmstrip */}
              {focusedGallery.length > 1 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                      <span>← Swipe laptop screen →</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => stepMobileSlide(-1)}
                        aria-label="Previous screenshot"
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-2 text-xs text-fg active:scale-95"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        onClick={() => stepMobileSlide(1)}
                        aria-label="Next screenshot"
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-2 text-xs text-fg active:scale-95"
                      >
                        ›
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    {focusedGallery.map((src, i) => {
                      const active = i === safeFocusedSlide;
                      return (
                        <button
                          key={`m-thumb-${src}-${i}`}
                          type="button"
                          onClick={() => setActiveSlide(i)}
                          style={{
                            borderColor: active
                              ? focusedProject.accent
                              : undefined,
                          }}
                          className={`relative h-12 aspect-[16/9] shrink-0 overflow-hidden rounded-lg border-2 transition-opacity ${
                            active
                              ? "opacity-100"
                              : "border-line opacity-55"
                          } ${isLight ? "bg-[#eae7df]" : "bg-[#08080c]"}`}
                        >
                          <Image
                            src={src}
                            alt={`Slide ${i + 1}`}
                            fill
                            unoptimized
                            sizes="96px"
                            className="object-contain p-0.5"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Title + Metadata */}
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] font-semibold text-fg tabular-nums">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: focusedProject.accent }}
                    />
                    {String(focusedProjectIndex + 1).padStart(2, "0")}/
                    {String(projects.length).padStart(2, "0")}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    {focusedProject.year} · {focusedProject.role}
                  </span>
                </div>

                <h2 className="font-display text-3xl uppercase leading-[0.94] tracking-tight text-fg">
                  {focusedProject.title}
                </h2>
                {focusedProject.tagline && (
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {focusedProject.tagline}
                  </p>
                )}
              </div>

              {/* Overview */}
              <div className="rounded-xl border border-line bg-input/75 p-3">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted mb-1">
                  Overview
                </p>
                <p className="text-xs leading-relaxed text-fg/85">
                  {focusedProject.description}
                </p>
              </div>

              {/* Tech Stack */}
              <div className="flex flex-wrap gap-1.5">
                {focusedProject.stack.map((tech) => (
                  <span
                    key={tech}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-fg/85"
                  >
                    <TechIcon name={tech} className="h-3.5 w-3.5 shrink-0" />
                    <span>{tech}</span>
                  </span>
                ))}
              </div>

              {/* Action Links */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {focusedProject.liveUrl &&
                focusedProject.liveUrl.trim() !== "" &&
                focusedProject.liveUrl.trim() !== "#" ? (
                  <a
                    href={focusedProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: focusedProject.accent }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-white"
                  >
                    <span>Live Site</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-muted" />
                    <span>Local-Hosted</span>
                  </span>
                )}

                {focusedProject.repoUrl &&
                  focusedProject.repoUrl.trim() !== "" &&
                  focusedProject.repoUrl.trim() !== "#" && (
                    <a
                      href={focusedProject.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-line-strong bg-surface-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-fg"
                    >
                      <span>GitHub</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}
              </div>
            </div>

            {/* Sticky Bottom Mobile Project Switcher Dock */}
            {projects.length > 1 && (
              <div className="shrink-0 border-t border-line bg-surface/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {projects.map((item, idx) => {
                    const isCurrent = item.slug === focusedProject.slug;
                    return (
                      <button
                        key={`m-dock-${item.slug}`}
                        type="button"
                        onClick={() => {
                          if (!isCurrent) {
                            switchFocusedProject(idx, item.slug);
                          }
                        }}
                        style={
                          isCurrent
                            ? { backgroundColor: item.accent }
                            : undefined
                        }
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                          isCurrent
                            ? "border-transparent text-white font-semibold"
                            : "border-line bg-surface-2 text-muted"
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: isCurrent
                              ? "#ffffff"
                              : item.accent,
                          }}
                        />
                        <span className="max-w-[110px] truncate">
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Fullscreen Swipeable Screenshot Lightbox */}
      <AnimatePresence>
        {isLaptopZoomed && !isDesktop && mobileZoomOpen && focusedProject && (
          <motion.div
            key="mobile-fullscreen-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.01 : 0.2 }}
            onClick={() => setMobileZoomOpen(false)}
            onPointerDown={(e) => {
              mobileSwipeRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              if (!mobileSwipeRef.current) return;
              const start = mobileSwipeRef.current;
              mobileSwipeRef.current = null;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy)) {
                stepMobileSlide(dx < 0 ? 1 : -1);
              }
            }}
            className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/95 p-3 backdrop-blur-lg"
          >
            <div className="fixed top-[max(1rem,env(safe-area-inset-top))] left-4 right-4 flex items-center justify-between">
              <span className="rounded-full border border-white/15 bg-black/60 px-3 py-1 font-mono text-[11px] text-white/85 tabular-nums">
                {safeFocusedSlide + 1} / {focusedGallery.length}
              </span>
              <button
                type="button"
                aria-label="Close fullscreen image"
                onClick={() => setMobileZoomOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white"
              >
                ✕
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative h-[78dvh] w-full"
            >
              <Image
                src={focusedActiveSrc}
                alt={`${focusedProject.title} fullscreen screenshot`}
                fill
                unoptimized
                sizes="100vw"
                className="object-contain"
              />
            </div>

            {focusedGallery.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-3 flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => stepMobileSlide(-1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-lg text-white active:scale-95"
                >
                  ‹
                </button>
                <span className="font-mono text-[10px] uppercase tracking-wider text-white/60">
                  Swipe left / right
                </span>
                <button
                  type="button"
                  onClick={() => stepMobileSlide(1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-lg text-white active:scale-95"
                >
                  ›
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Column: Developer Profile Badge (Top-Anchored Rock-Steady) + Choreographed Project Stage */}
      <div
        className={`relative z-20 lg:absolute lg:inset-y-0 lg:right-0 lg:w-[46%] flex flex-col justify-start px-4 sm:px-6 pt-3 pb-8 sm:pt-4 sm:pb-10 lg:pt-[clamp(5rem,12svh,8rem)] lg:pb-8 lg:pr-10 lg:pl-6 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isLaptopZoomed
            ? "lg:opacity-0 lg:translate-x-8 lg:pointer-events-none"
            : "lg:opacity-100 lg:translate-x-0"
        }`}
      >
        {/* Premium Studio Developer Identity Card */}
        <a
          ref={cardRef}
          href="#resume"
          onMouseEnter={() => {
            setCardHovered(true);
            setCursor("link");
          }}
          onMouseMove={(e) => {
            const el = cardRef.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            el.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
            el.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
          }}
          onMouseLeave={() => {
            setCardHovered(false);
            setCursor("default");
          }}
          style={{
            background: isLight
              ? `linear-gradient(135deg, ${activeAccent}${cardHovered ? "99" : "52"} 0%, rgba(20,20,24,0.12) 32%, rgba(20,20,24,0.07) 100%)`
              : `linear-gradient(135deg, ${activeAccent}${cardHovered ? "99" : "58"} 0%, rgba(255,255,255,0.16) 28%, rgba(255,255,255,0.05) 68%, rgba(255,255,255,0.12) 100%)`,
            boxShadow: cardHovered
              ? isLight
                ? `0 18px 40px -20px ${activeAccent}66, 0 4px 12px -4px rgba(20,20,24,0.10)`
                : `0 18px 42px -18px ${activeAccent}66, 0 6px 20px -8px rgba(0,0,0,0.65)`
              : isLight
                ? "0 12px 30px -20px rgba(20,20,24,0.18), 0 1px 2px rgba(20,20,24,0.06)"
                : "0 16px 36px -22px rgba(0,0,0,0.75)",
          }}
          className="group relative mb-4 lg:mb-5 block w-full max-w-[560px] rounded-[22px] p-[1px] transition-all duration-300 hover:-translate-y-0.5"
        >
          <div
            style={{
              background: isLight
                ? "linear-gradient(160deg, #ffffff 0%, #faf8f4 100%)"
                : "linear-gradient(160deg, rgba(24,24,29,0.97) 0%, rgba(13,13,16,0.99) 100%)",
              boxShadow: isLight
                ? "inset 0 1px 0 rgba(255,255,255,1)"
                : "inset 0 1px 0 rgba(255,255,255,0.09)",
            }}
            className="relative overflow-hidden rounded-[21px]"
          >
            {/* Subtle corner ambient tint + cursor-following spotlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-500"
              style={{
                background: `radial-gradient(280px circle at 0% 0%, ${activeAccent}${isLight ? "14" : "1a"}, transparent 65%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: cardHovered ? 1 : 0,
                background: `radial-gradient(280px circle at var(--spot-x, 50%) var(--spot-y, 50%), ${activeAccent}${isLight ? "1c" : "24"}, transparent 68%)`,
              }}
            />

            {/* Main Identity Row */}
            <div className="relative z-10 flex items-center justify-between gap-3.5 px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                {/* Editorial Squircle Studio Portrait */}
                <div className="relative h-14 w-14 sm:h-[66px] sm:w-[66px] shrink-0">
                  <div
                    style={{
                      borderColor: cardHovered ? `${activeAccent}88` : undefined,
                    }}
                    className="relative h-full w-full overflow-hidden rounded-[16px] border border-line-strong/80 bg-bg shadow-sm transition-colors duration-300"
                  >
                    <Image
                      src={profile.photo}
                      alt={profile.name}
                      fill
                      unoptimized
                      priority
                      sizes="66px"
                      className="object-cover object-[42%_26%] scale-[1.12] contrast-[1.05] saturate-[0.94] transition-transform duration-500 ease-out group-hover:scale-[1.18]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[16px] ring-1 ring-inset ring-black/15"
                    />
                  </div>
                  {/* Pulsing Live Availability Beacon */}
                  <span
                    title="Available for projects & collaborations"
                    className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-surface shadow-xs"
                  >
                    <span className="absolute inline-flex h-3 w-3 animate-ping rounded-full bg-emerald-400 opacity-55" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                </div>

                {/* Concise Icon-Paired Identity */}
                <div className="min-w-0">
                  <div className="mb-1 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] ${
                        isLight
                          ? "border-emerald-600/20 bg-emerald-500/10 text-emerald-700"
                          : "border-emerald-400/20 bg-emerald-500/10 text-emerald-300"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                      />
                      Available
                    </span>
                  </div>

                  <p className="truncate text-[17px] sm:text-[19px] font-semibold tracking-[-0.025em] text-fg leading-tight">
                    {profile.name}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5 shrink-0 text-fg/55"
                        aria-hidden="true"
                      >
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
                      </svg>
                      <span className="truncate">{profile.school}</span>
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1 min-w-0 truncate">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5 shrink-0 text-fg/55"
                        aria-hidden="true"
                      >
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                      <span className="truncate">{profile.address}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Elevated Tactile Icon-Forward CV Action Button */}
              <span
                style={
                  cardHovered
                    ? {
                        backgroundColor: activeAccent,
                        borderColor: activeAccent,
                        color: "#ffffff",
                        boxShadow: `0 10px 22px -8px ${activeAccent}aa`,
                      }
                    : undefined
                }
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-line-strong/80 bg-surface-2/85 px-3.5 py-2 sm:px-4 text-xs font-semibold tracking-wide text-fg shadow-2xs transition-all duration-200"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5 shrink-0 opacity-85"
                  aria-hidden="true"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                  <path d="M8 13h8" />
                  <path d="M8 17h5" />
                </svg>
                <span>CV</span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-y-0.5"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="m19 12-7 7-7-7" />
                </svg>
              </span>
            </div>

            {/* Visual Tech Stack Icon Dock + Compact Icon Counters */}
            <div
              className={`relative z-10 flex items-center justify-between gap-3 border-t px-4 py-2.5 sm:px-5 sm:py-3 ${
                isLight
                  ? "border-line/80 bg-surface-2/50"
                  : "border-white/[0.06] bg-white/[0.02]"
              }`}
            >
              {/* Software & Database Icon Strip */}
              <div
                className="flex items-center gap-1.5 sm:gap-2 min-w-0"
                aria-label={`${profile.skills.length} technical skills`}
              >
                {showcaseSkills.map((skill) => (
                  <span
                    key={skill.name}
                    title={skill.name}
                    className={`inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-[10px] border ${
                      isLight
                        ? "border-line/85 bg-white shadow-2xs"
                        : "border-white/[0.08] bg-white/[0.045]"
                    }`}
                  >
                    <TechIcon
                      name={skill.name}
                      category={skill.category}
                      className="h-4 w-4 sm:h-[18px] sm:w-[18px]"
                    />
                  </span>
                ))}
                {remainingSkillsCount > 0 && (
                  <span
                    title={`+${remainingSkillsCount} more tools & skills in Resume`}
                    className={`inline-flex h-7 sm:h-8 shrink-0 items-center justify-center rounded-[10px] border px-2 font-mono text-[10.5px] font-medium tabular-nums text-muted ${
                      isLight
                        ? "border-line/85 bg-white/80"
                        : "border-white/[0.08] bg-white/[0.03]"
                    }`}
                  >
                    +{remainingSkillsCount}
                  </span>
                )}
              </div>

              {/* Icon-First Project Count + Jump Arrow */}
              <div className="flex items-center gap-2 shrink-0">
                <span
                  title={`${projects.length} Featured Projects`}
                  className={`inline-flex h-7 sm:h-8 items-center gap-1.5 rounded-[10px] border px-2.5 font-mono text-[11px] font-semibold tabular-nums text-fg/85 ${
                    isLight
                      ? "border-line/85 bg-white shadow-2xs"
                      : "border-white/[0.08] bg-white/[0.045]"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 text-muted"
                    aria-hidden="true"
                  >
                    <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                    <path d="m2 17 10 5 10-5" />
                    <path d="m2 12 10 5 10-5" />
                  </svg>
                  <span>{projects.length}</span>
                </span>

                <span
                  aria-hidden="true"
                  className={`inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border text-fg/60 transition-all duration-200 group-hover:text-fg ${
                    isLight
                      ? "border-line/85 bg-white"
                      : "border-white/[0.08] bg-white/[0.045]"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  >
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </span>
              </div>
            </div>
          </div>
        </a>

        <div className="flex items-center gap-2.5">
          <motion.span
            key={safeIndex}
            aria-hidden="true"
            initial={prefersReducedMotion ? false : { scaleX: 0.45, opacity: 0.5 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="h-[2px] w-5 origin-left rounded-full transition-colors duration-500"
            style={{ backgroundColor: activeAccent }}
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
            {site?.heroEyebrow ?? "Selected Projects"}
          </span>
        </div>

        <LayoutGroup id="hero-project-stage">
          <KineticTitle />
          <ProjectInfo />
        </LayoutGroup>
      </div>
    </section>
  );
}
