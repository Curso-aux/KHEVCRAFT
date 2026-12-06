"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { KineticTitle } from "@/components/ui/KineticTitle";
import { ProjectInfo } from "@/components/ui/ProjectInfo";
import { CarouselHints } from "@/components/ui/CarouselHints";
import { Loader } from "@/components/ui/Loader";
import { ProjectModal } from "@/components/ui/ProjectModal";

const Scene = dynamic(() => import("@/components/three/Scene"), {
  ssr: false,
});

export function HeroSplit() {
  const { profile, projects, site } = usePortfolio();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const setIntroDone = useCarouselStore((s) => s.setIntroDone);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const [cardHovered, setCardHovered] = useState(false);
  const [cardSpotlight, setCardSpotlight] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });
  const [stageParallax, setStageParallax] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const activeAccent = projects[safeIndex]?.accent ?? "#E8173A";

  useEffect(() => {
    const timer = setTimeout(() => {
      setIntroDone(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [setIntroDone]);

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
      id="work"
      className="relative flex flex-col pt-14 sm:pt-15 lg:grid lg:grid-cols-[54%_46%] min-h-0 lg:h-[94svh] lg:min-h-[640px] lg:max-h-[860px] overflow-x-clip lg:overflow-hidden"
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

      {/* Left Column: Classy Executive Office Backdrop + 3D Laptop Carousel */}
      <div
        onMouseEnter={() => {
          if (useCarouselStore.getState().selectedSlug === null) {
            setCursor("scroll");
          }
        }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          setStageParallax({ x: -nx * 16, y: -ny * 12 });
        }}
        onMouseLeave={() => {
          setStageParallax({ x: 0, y: 0 });
          setCursor("default");
        }}
        className="relative h-[40svh] min-h-[275px] max-h-[395px] sm:h-[46svh] sm:max-h-[445px] lg:h-full lg:min-h-0 lg:max-h-none w-full touch-pan-y lg:touch-none overflow-hidden"
      >
        {/* Architectural Executive Office Studio Backdrop (Dark Night / Light Morning) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <div
            className="relative h-full w-full transition-transform duration-500 ease-out will-change-transform"
            style={{
              transform: `translate3d(${stageParallax.x}px, ${stageParallax.y}px, 0) scale(1.07)`,
            }}
          >
            <Image
              src="/studio/office-dark.jpg"
              alt=""
              fill
              priority
              unoptimized
              sizes="(max-width: 1024px) 100vw, 55vw"
              className={`object-cover object-center transition-opacity duration-700 ${
                isLight ? "opacity-0" : "opacity-85 brightness-[0.86] contrast-[1.05]"
              }`}
            />
            <Image
              src="/studio/office-light.jpg"
              alt=""
              fill
              priority
              unoptimized
              sizes="(max-width: 1024px) 100vw, 55vw"
              className={`object-cover object-center transition-opacity duration-700 ${
                isLight ? "opacity-92 brightness-[0.98]" : "opacity-0"
              }`}
            />
          </div>

          {/* Subtle ambient project-accent room light tint */}
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{
              background: isLight
                ? `radial-gradient(ellipse 62% 58% at 50% 48%, ${activeAccent}14 0%, transparent 72%)`
                : `radial-gradient(ellipse 60% 56% at 50% 48%, ${activeAccent}1f 0%, rgba(11,11,12,0.34) 76%)`,
            }}
          />

          {/* Seamless studio vignettes blending the office into the Hero canvas */}
          <div className="absolute inset-x-0 top-0 h-16 lg:h-20 bg-gradient-to-b from-bg via-bg/65 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-16 lg:h-24 bg-gradient-to-t from-bg via-bg/70 to-transparent" />
          <div className="hidden lg:block absolute inset-y-0 right-0 w-24 xl:w-32 bg-gradient-to-l from-bg via-bg/75 to-transparent" />
          <div className="hidden lg:block absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-bg/75 to-transparent" />
        </div>

        {/* Transparent 3D WebGL Laptop Carousel floating over the office desk */}
        <div className="relative z-10 h-full w-full">
          <Scene projects={projects} />
        </div>

        {/* Soft edge fade over upper/lower rotating carousel laptops */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute inset-x-0 top-0 h-14 z-[15] bg-gradient-to-b from-bg via-bg/50 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute inset-x-0 bottom-0 h-16 z-[15] bg-gradient-to-t from-bg via-bg/55 to-transparent"
        />

        <Loader />
        <CarouselHints />
      </div>

      {/* Right Column: Developer Profile Badge + Eyebrow + Kinetic Headline + Details */}
      <div className="relative z-10 flex flex-col justify-center px-4 sm:px-6 pt-3 pb-8 sm:pt-4 sm:pb-10 lg:py-6 lg:pr-10 lg:pl-6">
        {/* Premium Studio Developer Identity Card */}
        <a
          href="#resume"
          onMouseEnter={() => {
            setCardHovered(true);
            setCursor("link");
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setCardSpotlight({
              x: ((e.clientX - rect.left) / rect.width) * 100,
              y: ((e.clientY - rect.top) / rect.height) * 100,
            });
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
          className="group relative mb-4 lg:mb-5 block w-full max-w-lg rounded-[20px] p-[1px] transition-all duration-300 hover:-translate-y-0.5"
        >
          <div
            style={{
              background: isLight
                ? "linear-gradient(160deg, #ffffff 0%, #faf8f4 100%)"
                : "linear-gradient(160deg, rgba(24,24,29,0.95) 0%, rgba(13,13,16,0.98) 100%)",
              boxShadow: isLight
                ? "inset 0 1px 0 rgba(255,255,255,1)"
                : "inset 0 1px 0 rgba(255,255,255,0.09)",
            }}
            className="relative overflow-hidden rounded-[19px] backdrop-blur-xl"
          >
            {/* Subtle corner ambient tint + cursor-following spotlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-500"
              style={{
                background: `radial-gradient(240px circle at 0% 0%, ${activeAccent}${isLight ? "14" : "18"}, transparent 65%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: cardHovered ? 1 : 0,
                background: `radial-gradient(240px circle at ${cardSpotlight.x}% ${cardSpotlight.y}%, ${activeAccent}${isLight ? "1c" : "24"}, transparent 68%)`,
              }}
            />

            {/* Main Identity Row */}
            <div className="relative z-10 flex items-center justify-between gap-3 px-3.5 py-3 lg:px-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {/* Editorial Squircle Studio Portrait */}
                <div className="relative h-12 w-12 lg:h-[52px] lg:w-[52px] shrink-0">
                  <div
                    style={{
                      borderColor: cardHovered ? `${activeAccent}88` : undefined,
                    }}
                    className="relative h-full w-full overflow-hidden rounded-[14px] border border-line-strong/80 bg-bg shadow-sm transition-colors duration-300"
                  >
                    <Image
                      src={profile.photo}
                      alt={profile.name}
                      fill
                      unoptimized
                      priority
                      sizes="52px"
                      className="object-cover object-[42%_26%] scale-[1.12] contrast-[1.05] saturate-[0.94] transition-transform duration-500 ease-out group-hover:scale-[1.2]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[14px] ring-1 ring-inset ring-black/15"
                    />
                  </div>
                  {/* Pulsing Live Availability Beacon */}
                  <span
                    title="Available for projects & collaborations"
                    className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-surface shadow-xs"
                  >
                    <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400 opacity-55" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                </div>

                {/* Structured Editorial Identity Copy */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span
                      className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em]"
                      style={{ color: isLight ? "#059669" : "#34d399" }}
                    >
                      Available
                    </span>
                    <span className="text-fg/25 text-[10px]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted truncate">
                      {profile.currentYear}
                    </span>
                  </div>

                  <p className="truncate text-[15px] lg:text-base font-semibold tracking-[-0.02em] text-fg leading-snug">
                    {profile.name}
                  </p>
                  <p className="truncate text-xs font-normal tracking-[-0.005em] text-muted mt-0.5">
                    {profile.program} · {profile.school}
                  </p>
                </div>
              </div>

              {/* Elevated Tactile Resume Action Button */}
              <span
                style={
                  cardHovered
                    ? {
                        backgroundColor: activeAccent,
                        borderColor: activeAccent,
                        color: "#ffffff",
                        boxShadow: `0 8px 20px -8px ${activeAccent}aa`,
                      }
                    : undefined
                }
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-line-strong/80 bg-surface-2/85 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-fg shadow-2xs transition-all duration-200"
              >
                <span>Resume</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-fg/10 text-[10px] leading-none transition-transform duration-200 group-hover:translate-y-0.5"
                >
                  ↓
                </span>
              </span>
            </div>

            {/* Subtle Engineered Credential Meta Strip */}
            <div
              className={`relative z-10 flex items-center justify-between gap-3 border-t px-3.5 py-1.5 lg:px-4 font-mono text-[10px] uppercase tracking-[0.14em] text-muted ${
                isLight
                  ? "border-line/80 bg-surface-2/50"
                  : "border-white/[0.06] bg-white/[0.02]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 truncate tabular-nums">
                <span>
                  <strong className="font-semibold text-fg/85">
                    {projects.length}
                  </strong>{" "}
                  Projects
                </span>
                <span className="text-fg/20" aria-hidden="true">
                  /
                </span>
                <span>
                  <strong className="font-semibold text-fg/85">
                    {profile.skills.length}
                  </strong>{" "}
                  Skills
                </span>
                <span className="hidden sm:inline text-fg/20" aria-hidden="true">
                  /
                </span>
                <span className="hidden sm:inline truncate">{profile.address}</span>
              </div>

              <span className="shrink-0 text-[9.5px] tracking-[0.18em] text-fg/55 transition-colors group-hover:text-fg">
                View CV →
              </span>
            </div>
          </div>
        </a>

        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-[2px] w-5 rounded-full transition-colors duration-500"
            style={{ backgroundColor: activeAccent }}
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted">
            {site?.heroEyebrow ?? "Selected Projects"}
          </span>
        </div>
        <KineticTitle />
        <ProjectInfo />
      </div>

      <ProjectModal />
    </section>
  );
}
