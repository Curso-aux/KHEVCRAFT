"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCarouselStore } from "@/store/useCarouselStore";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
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
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const setIntroDone = useCarouselStore((s) => s.setIntroDone);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const [cardHovered, setCardHovered] = useState(false);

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
      className="relative flex flex-col pt-12 sm:pt-14 lg:pt-0 lg:grid lg:grid-cols-[55%_45%] min-h-0 lg:h-[92svh] lg:min-h-[620px] lg:max-h-[840px] overflow-x-clip lg:overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid"
      />

      {/* Left Column: 3D Laptop Carousel */}
      <div
        onMouseEnter={() => {
          if (useCarouselStore.getState().selectedSlug === null) {
            setCursor("scroll");
          }
        }}
        onMouseLeave={() => setCursor("default")}
        className="relative h-[38svh] min-h-[260px] max-h-[370px] sm:h-[44svh] sm:max-h-[430px] lg:h-full lg:min-h-0 lg:max-h-none w-full touch-pan-y lg:touch-none"
      >
        <Scene projects={projects} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${activeAccent}1c 0%, transparent 60%)`,
          }}
        />
        <Loader />
        <CarouselHints />
      </div>

      {/* Right Column: Developer Profile Badge + Eyebrow + Kinetic Headline + Details */}
      <div className="relative z-10 flex flex-col justify-center px-4 sm:px-6 pt-3 pb-8 sm:pt-4 sm:pb-10 lg:py-0 lg:pr-10 lg:pl-6">
        {/* Studio Developer Profile Pill */}
        <a
          href="#resume"
          onMouseEnter={() => {
            setCardHovered(true);
            setCursor("link");
          }}
          onMouseLeave={() => {
            setCardHovered(false);
            setCursor("default");
          }}
          className="studio-card group mb-3.5 lg:mb-5 inline-flex w-full max-w-lg items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 lg:px-4 lg:py-2.5 backdrop-blur-md transition-all duration-200 hover:border-line-strong"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-10 w-10 lg:h-11 lg:w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-line-strong bg-bg">
              <Image
                src={profile.photo}
                alt={profile.name}
                fill
                unoptimized
                priority
                sizes="44px"
                className="object-cover object-[42%_28%] scale-[1.16] contrast-[1.04] saturate-[0.88] brightness-[0.96] transition-transform duration-500 ease-out group-hover:scale-[1.22]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_12px_rgba(11,11,12,0.5)]"
              />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-medium tracking-[-0.015em] text-fg leading-tight">
                {profile.name}
              </p>
              <p className="truncate text-xs font-light tracking-[-0.005em] text-fg/50 mt-0.5">
                {profile.program} · {profile.school}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium tracking-wide transition-colors duration-200 ${
              cardHovered
                ? "border-line-strong bg-surface-2 text-fg"
                : "border-line bg-surface-2/60 text-muted"
            }`}
          >
            Resume ↓
          </span>
        </a>

        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-px w-5 bg-fg/35"
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.26em] text-fg/50">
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
