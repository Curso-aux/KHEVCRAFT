"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { Project } from "@/lib/types";
import type { Theme } from "@/components/providers/ThemeProvider";
import { TechIcon } from "@/components/ui/TechIcon";

type LaptopScreenOSProps = {
  project: Project;
  projectIndex: number;
  projects: Project[];
  theme: Theme;
  activeSlide: number;
  onSlideChange: (slide: number) => void;
  mobileStageOnly?: boolean;
  onOpenMobileZoom?: () => void;
  onClose: () => void;
  onSelectProject: (index: number, slug: string) => void;
};

type ViewMode = "preview" | "about" | "fullscreen";

function formatHost(url?: string): string {
  if (!url || url.trim() === "" || url.trim() === "#") return "";
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0] ?? "";
  }
}

export function LaptopScreenOS({
  project,
  projectIndex,
  projects,
  theme,
  activeSlide,
  onSlideChange,
  mobileStageOnly = false,
  onOpenMobileZoom,
  onClose,
  onSelectProject,
}: LaptopScreenOSProps) {
  const isLight = theme === "light";
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const gallery =
    project.gallery.length > 0 ? project.gallery : [project.cover];
  const safeSlide =
    ((activeSlide % gallery.length) + gallery.length) % gallery.length;
  const activeSrc = gallery[safeSlide] ?? project.cover;

  const prevSlide = useCallback(() => {
    onSlideChange((safeSlide - 1 + gallery.length) % gallery.length);
  }, [gallery.length, onSlideChange, safeSlide]);

  const nextSlide = useCallback(() => {
    onSlideChange((safeSlide + 1) % gallery.length);
  }, [gallery.length, onSlideChange, safeSlide]);

  const handleSwipeStart = (clientX: number, clientY: number) => {
    swipeStartRef.current = { x: clientX, y: clientY };
    swipedRef.current = false;
    setDragOffsetX(0);
  };

  const handleSwipeMove = (clientX: number, clientY: number) => {
    const start = swipeStartRef.current;
    if (!start || gallery.length <= 1) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 6) {
      setDragOffsetX(Math.max(-180, Math.min(180, dx * 0.85)));
    }
  };

  const handleSwipeEnd = (clientX: number, clientY: number) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    setDragOffsetX(0);
    if (!start || gallery.length <= 1) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;
    if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy)) {
      swipedRef.current = true;
      if (dx < 0) nextSlide();
      else prevSlide();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (viewMode === "fullscreen") {
          setViewMode("preview");
        } else {
          onClose();
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevSlide();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        nextSlide();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [viewMode, onClose, prevSlide, nextSlide]);

  // Mobile Phone Mode: Full-screen uncropped swipeable gallery directly on the 3D laptop glass
  // (Project details, tech stack, links, & dock render cleanly at readable mobile scale below the 3D laptop)
  if (mobileStageOnly) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onPointerDown={(e) => {
          e.stopPropagation();
          handleSwipeStart(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (swipeStartRef.current) {
            e.stopPropagation();
            handleSwipeMove(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          handleSwipeEnd(e.clientX, e.clientY);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          swipeStartRef.current = null;
          setDragOffsetX(0);
        }}
        style={{
          width: 980,
          height: 574,
          touchAction: "pan-y",
        }}
        className={`relative flex flex-col overflow-hidden select-none ${
          isLight ? "bg-[#ece8e0]" : "bg-[#08080c]"
        }`}
      >
        {/* Full-Screen Sliding Gallery Track Inside the 3D Laptop */}
        <div
          className="relative flex-1 overflow-hidden flex items-center justify-center p-2"
          onClick={() => {
            if (!swipedRef.current && onOpenMobileZoom) {
              onOpenMobileZoom();
            }
          }}
        >
          <div
            style={{
              transform: `translate3d(${dragOffsetX}px, 0, 0)`,
              transition:
                dragOffsetX === 0 ? "transform 220ms cubic-bezier(0.22,1,0.36,1)" : "none",
            }}
            className="flex h-full w-full items-center justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSrc}
              alt={`${project.title} screenshot ${safeSlide + 1}`}
              draggable={false}
              className="max-h-full max-w-full object-contain rounded-lg shadow-xl pointer-events-none"
            />
          </div>

          {/* Large Touch-Friendly Slide Arrows Inside the 3D Screen */}
          {gallery.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous screenshot"
                onClick={(e) => {
                  e.stopPropagation();
                  prevSlide();
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/25 bg-black/65 text-3xl text-white shadow-xl backdrop-blur-md active:scale-90"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next screenshot"
                onClick={(e) => {
                  e.stopPropagation();
                  nextSlide();
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/25 bg-black/65 text-3xl text-white shadow-xl backdrop-blur-md active:scale-90"
              >
                ›
              </button>
            </>
          )}

          {/* Bottom Floating Slide Dots Inside the 3D Screen */}
          {gallery.length > 1 && (
            <div className="pointer-events-none absolute bottom-4 inset-x-0 flex justify-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/65 px-4 py-2 backdrop-blur-md">
                {gallery.map((_, i) => (
                  <span
                    key={i}
                    style={{
                      backgroundColor:
                        i === safeSlide ? project.accent : "rgba(255,255,255,0.35)",
                      width: i === safeSlide ? 26 : 10,
                    }}
                    className="h-2.5 rounded-full transition-all"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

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
  const host = formatHost(project.liveUrl);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.32, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        width: 980,
        height: 574,
        background: isLight
          ? "linear-gradient(155deg, #f7f5f0 0%, #ebe7de 100%)"
          : "linear-gradient(155deg, #131318 0%, #09090d 100%)",
      }}
      className={`relative flex flex-col overflow-hidden select-none font-sans ${
        isLight ? "text-[#141418]" : "text-[#f5f5f7]"
      }`}
    >
      {/* Subtle Ambient Accent Glow Behind Window */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(520px circle at 18% 0%, ${project.accent}${
            isLight ? "1c" : "24"
          }, transparent 68%), radial-gradient(420px circle at 88% 100%, ${
            project.accent
          }${isLight ? "14" : "18"}, transparent 70%)`,
        }}
      />

      {/* Top macOS Menu Bar (center kept clear for 3D webcam notch) */}
      <div
        className={`relative z-20 flex h-8 shrink-0 items-center justify-between px-3.5 text-[11px] backdrop-blur-md border-b ${
          isLight
            ? "border-black/10 bg-white/75"
            : "border-white/10 bg-black/55"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white shrink-0"
            style={{ backgroundColor: project.accent }}
          >
            K
          </span>
          <span className="font-semibold tracking-tight truncate max-w-[180px]">
            {project.title}
          </span>
          <span
            className={`font-mono text-[10px] ${
              isLight ? "text-black/45" : "text-white/45"
            }`}
          >
            {String(projectIndex + 1).padStart(2, "0")}/
            {String(projects.length).padStart(2, "0")} · {project.year}
          </span>
        </div>

        {/* Right Menu Controls */}
        <div className="flex items-center gap-1.5">
          <div
            className={`inline-flex items-center rounded-full p-0.5 border ${
              isLight
                ? "border-black/10 bg-black/[0.04]"
                : "border-white/10 bg-white/[0.05]"
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider transition-colors ${
                viewMode === "preview"
                  ? "bg-white text-black font-semibold shadow-2xs"
                  : isLight
                    ? "text-black/60 hover:text-black"
                    : "text-white/60 hover:text-white"
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode("about")}
              className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider transition-colors ${
                viewMode === "about"
                  ? "bg-white text-black font-semibold shadow-2xs"
                  : isLight
                    ? "text-black/60 hover:text-black"
                    : "text-white/60 hover:text-white"
              }`}
            >
              Details
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Exit laptop view (ESC)"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider transition-colors ${
              isLight
                ? "border-black/15 bg-white hover:bg-black hover:text-white"
                : "border-white/15 bg-white/10 hover:bg-white hover:text-black"
            }`}
          >
            <span>Exit</span>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Workspace Inside the Laptop */}
      {viewMode === "fullscreen" ? (
        <div
          onPointerDown={(e) => handleSwipeStart(e.clientX, e.clientY)}
          onPointerMove={(e) => {
            if (swipeStartRef.current) handleSwipeMove(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => handleSwipeEnd(e.clientX, e.clientY)}
          className="relative z-10 flex-1 flex flex-col overflow-hidden bg-black/95 p-2.5"
        >
          <div className="relative flex-1 flex items-center justify-center overflow-hidden rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSrc}
              alt={`${project.title} screenshot ${safeSlide + 1}`}
              draggable={false}
              style={{
                transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                transition:
                  dragOffsetX === 0 ? "transform 220ms ease" : "none",
              }}
              className="max-h-full max-w-full object-contain rounded"
            />

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevSlide}
                  aria-label="Previous screenshot"
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:bg-white hover:text-black transition-colors"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Next screenshot"
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:bg-white hover:text-black transition-colors"
                >
                  ›
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className="absolute top-2.5 right-2.5 rounded-full border border-white/25 bg-black/75 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-white hover:bg-white hover:text-black transition-colors"
            >
              Restore View ↙
            </button>
          </div>
        </div>
      ) : viewMode === "about" ? (
        <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar p-5">
          <div
            className={`mx-auto max-w-[820px] rounded-2xl border p-5 space-y-5 ${
              isLight
                ? "border-black/10 bg-white/85"
                : "border-white/10 bg-white/[0.04]"
            }`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-current/10 pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-60">
                  {project.year} · {project.role}
                </p>
                <h2 className="font-display text-4xl uppercase leading-none tracking-tight mt-1">
                  {project.title}
                </h2>
                <p className="text-sm opacity-75 mt-1.5">{project.tagline}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {hasLiveSite && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: project.accent }}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-white hover:opacity-90"
                  >
                    <span>Live Site</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
                {hasRepoUrl && (
                  <a
                    href={project.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 font-mono text-[10px] uppercase tracking-wider ${
                      isLight
                        ? "border-black/15 hover:border-black"
                        : "border-white/20 hover:border-white"
                    }`}
                  >
                    <span>GitHub</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-55">
                Overview
              </p>
              <p className="text-sm leading-relaxed opacity-90">
                {project.description}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-55">
                Technologies
              </p>
              <div className="flex flex-wrap gap-2">
                {project.stack.map((tech) => (
                  <span
                    key={tech}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                      isLight
                        ? "border-black/10 bg-black/[0.03]"
                        : "border-white/12 bg-white/[0.05]"
                    }`}
                  >
                    <TechIcon name={tech} className="h-3.5 w-3.5 shrink-0" />
                    <span>{tech}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Default Split Preview Workspace: Uncropped Swipeable Browser Stage + Project Inspector */
        <div className="relative z-10 flex-1 grid grid-cols-[1.68fr_1fr] gap-3 p-3 min-h-0">
          {/* Left: Uncropped Interactive Browser Preview */}
          <div
            className={`flex flex-col overflow-hidden rounded-xl border min-h-0 ${
              isLight
                ? "border-black/12 bg-white shadow-sm"
                : "border-white/12 bg-[#0b0b0f] shadow-lg"
            }`}
          >
            {/* Browser Chrome */}
            <div
              className={`flex h-7 shrink-0 items-center justify-between gap-2 border-b px-2.5 ${
                isLight
                  ? "border-black/10 bg-[#f1efe9]"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onClose}
                  title="Close"
                  className="h-2.5 w-2.5 rounded-full bg-rose-500/85 hover:bg-rose-500"
                />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/85" />
                <button
                  type="button"
                  onClick={() => setViewMode("fullscreen")}
                  title="Fullscreen screenshot"
                  className="h-2.5 w-2.5 rounded-full bg-emerald-500/85 hover:bg-emerald-400"
                />
              </div>

              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] truncate max-w-[240px] ${
                  isLight
                    ? "bg-white/90 text-black/60 border border-black/8"
                    : "bg-black/50 text-white/60 border border-white/8"
                }`}
              >
                {host || `${project.slug}.local`}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[9.5px] opacity-55 tabular-nums">
                  {safeSlide + 1}/{gallery.length}
                </span>
                <button
                  type="button"
                  onClick={() => setViewMode("fullscreen")}
                  title="Expand screenshot"
                  aria-label="Expand screenshot"
                  className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[10px] ${
                    isLight
                      ? "border-black/12 bg-white hover:border-black"
                      : "border-white/15 bg-white/5 hover:border-white"
                  }`}
                >
                  ⤢
                </button>
              </div>
            </div>

            {/* Uncropped Swipeable Image Stage */}
            <div
              onPointerDown={(e) => handleSwipeStart(e.clientX, e.clientY)}
              onPointerMove={(e) => {
                if (swipeStartRef.current) handleSwipeMove(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => handleSwipeEnd(e.clientX, e.clientY)}
              onPointerCancel={() => {
                swipeStartRef.current = null;
                setDragOffsetX(0);
              }}
              className={`relative flex-1 flex items-center justify-center overflow-hidden p-2 min-h-0 ${
                isLight ? "bg-[#eae7df]" : "bg-[#07070a]"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeSrc}
                alt={`${project.title} screenshot ${safeSlide + 1}`}
                draggable={false}
                onClick={() => {
                  if (!swipedRef.current) setViewMode("fullscreen");
                }}
                style={{
                  transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                  transition:
                    dragOffsetX === 0 ? "transform 220ms ease" : "none",
                }}
                className="max-h-full max-w-full object-contain rounded-md cursor-zoom-in shadow-md"
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      prevSlide();
                    }}
                    aria-label="Previous screenshot"
                    className={`absolute left-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border text-sm shadow-md backdrop-blur-md transition-colors ${
                      isLight
                        ? "border-black/15 bg-white/90 text-black hover:bg-black hover:text-white"
                        : "border-white/20 bg-black/70 text-white hover:bg-white hover:text-black"
                    }`}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      nextSlide();
                    }}
                    aria-label="Next screenshot"
                    className={`absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border text-sm shadow-md backdrop-blur-md transition-colors ${
                      isLight
                        ? "border-black/15 bg-white/90 text-black hover:bg-black hover:text-white"
                        : "border-white/20 bg-black/70 text-white hover:bg-white hover:text-black"
                    }`}
                  >
                    ›
                  </button>
                </>
              )}
            </div>

            {/* Mini Thumbnail Strip */}
            {gallery.length > 1 && (
              <div
                className={`flex shrink-0 items-center gap-1.5 overflow-x-auto no-scrollbar border-t px-2 py-1.5 ${
                  isLight
                    ? "border-black/10 bg-[#f6f4ef]"
                    : "border-white/10 bg-[#0e0e13]"
                }`}
              >
                {gallery.map((src, i) => {
                  const active = i === safeSlide;
                  return (
                    <button
                      key={`${src}-${i}`}
                      type="button"
                      onClick={() => onSlideChange(i)}
                      style={{
                        borderColor: active ? project.accent : undefined,
                      }}
                      className={`relative h-9 aspect-[16/9] shrink-0 overflow-hidden rounded border-2 transition-opacity ${
                        active
                          ? "opacity-100"
                          : "border-transparent opacity-50 hover:opacity-90"
                      } ${isLight ? "bg-black/5" : "bg-black/60"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Slide ${i + 1}`}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Frosted Project Info Sidebar */}
          <div
            className={`flex flex-col justify-between overflow-y-auto no-scrollbar rounded-xl border p-3.5 gap-3 min-h-0 ${
              isLight
                ? "border-black/12 bg-white/85"
                : "border-white/12 bg-white/[0.04]"
            }`}
          >
            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: project.accent }}
                  />
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] opacity-60 truncate">
                    {project.role} · {project.year}
                  </span>
                </div>
                <h2 className="font-display text-[30px] uppercase leading-[0.92] tracking-tight">
                  {project.title}
                </h2>
                <p className="mt-1.5 text-[11.5px] leading-snug opacity-70">
                  {project.tagline}
                </p>
              </div>

              <div className="border-t border-current/10 pt-2.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] opacity-50 mb-1">
                  Overview
                </p>
                <p className="text-[11.5px] leading-[1.58] opacity-85">
                  {project.description}
                </p>
              </div>

              <div className="border-t border-current/10 pt-2.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] opacity-50 mb-1.5">
                  Stack
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {project.stack.map((tech) => (
                    <span
                      key={tech}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                        isLight
                          ? "border-black/10 bg-black/[0.03]"
                          : "border-white/12 bg-white/[0.06]"
                      }`}
                    >
                      <TechIcon name={tech} className="h-3 w-3 shrink-0" />
                      <span>{tech}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="pt-2.5 border-t border-current/10 flex flex-wrap items-center gap-1.5">
              {hasLiveSite ? (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ backgroundColor: project.accent }}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white hover:opacity-90"
                >
                  <span>Live Site</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-wider opacity-65 ${
                    isLight ? "border-black/15" : "border-white/15"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  <span>Local-Hosted</span>
                </span>
              )}

              {hasRepoUrl && (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-1 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
                    isLight
                      ? "border-black/15 hover:border-black"
                      : "border-white/20 hover:border-white"
                  }`}
                >
                  <span>GitHub</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom macOS-Style Project Switcher Dock */}
      {projects.length > 1 && (
        <div className="relative z-20 flex h-10 shrink-0 items-center justify-center px-3 pb-1.5">
          <div
            className={`inline-flex items-center gap-1 rounded-2xl border px-2 py-1 backdrop-blur-md ${
              isLight
                ? "border-black/12 bg-white/80 shadow-sm"
                : "border-white/12 bg-black/65 shadow-lg"
            }`}
          >
            {projects.map((item, idx) => {
              const isCurrent = item.slug === project.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => {
                    if (!isCurrent) {
                      onSelectProject(idx, item.slug);
                    }
                  }}
                  title={item.title}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    isCurrent
                      ? "text-white font-semibold shadow-sm"
                      : isLight
                        ? "text-black/65 hover:bg-black/5 hover:text-black"
                        : "text-white/60 hover:bg-white/10 hover:text-white"
                  }`}
                  style={
                    isCurrent ? { backgroundColor: item.accent } : undefined
                  }
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: isCurrent ? "#ffffff" : item.accent,
                    }}
                  />
                  <span className="max-w-[96px] truncate">{item.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}
