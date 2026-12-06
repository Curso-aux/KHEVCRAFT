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
  const closeProject = useCarouselStore((s) => s.closeProject);
  const setIntroDone = useCarouselStore((s) => s.setIntroDone);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const isLaptopZoomed = selectedSlug !== null;
  const [cardHovered, setCardHovered] = useState(false);
  const [cardSpotlight, setCardSpotlight] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });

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

  // Lock page scroll and reset custom cursor while zoomed directly into the 3D laptop
  useEffect(() => {
    if (!isLaptopZoomed) return;
    setCursor("default");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isLaptopZoomed, setCursor]);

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

      {/* Left Column: Real 3D Executive Office Room + 3D Laptop Carousel (expands seamlessly on laptop zoom) */}
      <div
        onMouseEnter={() => {
          if (useCarouselStore.getState().selectedSlug === null) {
            setCursor("scroll");
          }
        }}
        onMouseLeave={() => setCursor("default")}
        className={
          isLaptopZoomed
            ? "fixed inset-0 z-50 h-[100dvh] w-screen bg-bg overflow-hidden"
            : "relative h-[40svh] min-h-[275px] max-h-[400px] sm:h-[46svh] sm:max-h-[450px] lg:h-full lg:min-h-0 lg:max-h-none w-full touch-pan-y lg:touch-none overflow-hidden"
        }
      >
        <div className="relative z-10 h-full w-full">
          <Scene projects={projects} />
        </div>

        {/* Floating Exit Bar When Zoomed Inside the 3D Laptop */}
        {isLaptopZoomed && (
          <div className="fixed top-4 left-4 right-4 z-[60] flex items-center justify-between pointer-events-none">
            <button
              type="button"
              onClick={closeProject}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/90 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg shadow-xl backdrop-blur-md transition-colors hover:border-fg active:scale-95"
            >
              <span aria-hidden="true">←</span>
              <span>Back to Studio</span>
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted backdrop-blur-md">
              <span>ESC to exit · ← → slides</span>
            </span>
          </div>
        )}

        {/* Seamless studio edge blending into the Hero layout */}
        {!isLaptopZoomed && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute inset-y-0 right-0 w-20 xl:w-28 z-[15] bg-gradient-to-l from-bg via-bg/55 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 z-[15] bg-gradient-to-t from-bg/85 via-bg/30 to-transparent"
            />
            <CarouselHints />
          </>
        )}

        <Loader />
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
          className="group relative mb-4 lg:mb-5 block w-full max-w-[560px] rounded-[22px] p-[1px] transition-all duration-300 hover:-translate-y-0.5"
        >
          <div
            style={{
              background: isLight
                ? "linear-gradient(160deg, #ffffff 0%, #faf8f4 100%)"
                : "linear-gradient(160deg, rgba(24,24,29,0.96) 0%, rgba(13,13,16,0.98) 100%)",
              boxShadow: isLight
                ? "inset 0 1px 0 rgba(255,255,255,1)"
                : "inset 0 1px 0 rgba(255,255,255,0.09)",
            }}
            className="relative overflow-hidden rounded-[21px] backdrop-blur-xl"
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
                background: `radial-gradient(280px circle at ${cardSpotlight.x}% ${cardSpotlight.y}%, ${activeAccent}${isLight ? "1c" : "24"}, transparent 68%)`,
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
    </section>
  );
}
