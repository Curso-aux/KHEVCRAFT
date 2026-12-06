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

      {/* Left Column: 3D Laptop Carousel */}
      <div
        onMouseEnter={() => {
          if (useCarouselStore.getState().selectedSlug === null) {
            setCursor("scroll");
          }
        }}
        onMouseLeave={() => setCursor("default")}
        className="relative h-[38svh] min-h-[265px] max-h-[380px] sm:h-[44svh] sm:max-h-[430px] lg:h-full lg:min-h-0 lg:max-h-none w-full touch-pan-y lg:touch-none overflow-hidden"
      >
        <Scene projects={projects} />

        {/* Soft top & bottom studio fades so neighboring carousel laptops glide cleanly */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute inset-x-0 top-0 h-16 z-10 bg-gradient-to-b from-bg via-bg/65 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute inset-x-0 bottom-0 h-20 z-10 bg-gradient-to-t from-bg via-bg/70 to-transparent"
        />

        <Loader />
        <CarouselHints />
      </div>

      {/* Right Column: Developer Profile Badge + Eyebrow + Kinetic Headline + Details */}
      <div className="relative z-10 flex flex-col justify-center px-4 sm:px-6 pt-3 pb-8 sm:pt-4 sm:pb-10 lg:py-6 lg:pr-10 lg:pl-6">
        {/* Studio Developer Profile Pill with Mouse-Tracking Accent Spotlight */}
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
          style={
            cardHovered
              ? {
                  borderColor: `${activeAccent}66`,
                  boxShadow: `0 14px 32px -18px ${activeAccent}66`,
                }
              : undefined
          }
          className="studio-card group relative overflow-hidden mb-4 lg:mb-5 inline-flex w-full max-w-lg items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 lg:px-4 lg:py-3 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5"
        >
          {/* Cursor-following subtle spotlight wash */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: cardHovered ? 1 : 0,
              background: `radial-gradient(220px circle at ${cardSpotlight.x}% ${cardSpotlight.y}%, ${activeAccent}1f, transparent 70%)`,
            }}
          />

          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="relative h-10 w-10 lg:h-11 lg:w-11 shrink-0">
              <div className="relative h-full w-full overflow-hidden rounded-full ring-2 ring-line bg-bg transition-all duration-300 group-hover:ring-line-strong">
                <Image
                  src={profile.photo}
                  alt={profile.name}
                  fill
                  unoptimized
                  priority
                  sizes="44px"
                  className="object-cover object-[42%_28%] scale-[1.16] contrast-[1.04] saturate-[0.9] brightness-[0.97] transition-transform duration-500 ease-out group-hover:scale-[1.24]"
                />
              </div>
              <span
                title="Open to collaborations & internships"
                className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-surface"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </span>
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-[-0.015em] text-fg leading-tight">
                {profile.name}
              </p>
              <p className="truncate text-xs font-normal tracking-[-0.005em] text-muted mt-0.5">
                {profile.program} · {profile.school}
              </p>
            </div>
          </div>

          <span
            style={
              cardHovered
                ? {
                    backgroundColor: activeAccent,
                    borderColor: activeAccent,
                    color: "#ffffff",
                  }
                : undefined
            }
            className="relative z-10 shrink-0 inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-medium tracking-wide text-fg/85 transition-all duration-200"
          >
            <span>Resume</span>
            <span
              aria-hidden="true"
              className="inline-block transition-transform duration-200 group-hover:translate-y-0.5"
            >
              ↓
            </span>
          </span>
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
