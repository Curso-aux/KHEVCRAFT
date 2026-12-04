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
      className="relative flex flex-col lg:grid lg:grid-cols-[55%_45%] min-h-[100svh] lg:h-[100svh] overflow-hidden"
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
        className="relative h-[46svh] lg:h-full w-full touch-none"
      >
        <Scene projects={projects} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 mix-blend-screen transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${activeAccent}22 0%, transparent 62%)`,
          }}
        />
        <Loader />
        <CarouselHints />
      </div>

      {/* Right Column: Developer Profile Badge + Eyebrow + Kinetic Headline + Details */}
      <div className="relative z-10 flex flex-col justify-center px-6 py-5 lg:py-0 lg:pr-12 lg:pl-8">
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
          style={{
            borderColor: cardHovered ? activeAccent : undefined,
          }}
          className="group mb-4 lg:mb-6 inline-flex w-full max-w-lg items-center justify-between gap-3 rounded-2xl border border-line bg-[#111113]/85 px-3 py-2.5 lg:px-3.5 lg:py-3 backdrop-blur-md transition-colors duration-200"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="relative h-10 w-10 lg:h-12 lg:w-12 shrink-0 rounded-full p-[2px] transition-colors duration-300"
              style={{
                background: `linear-gradient(135deg, ${activeAccent}, rgba(255,255,255,0.18))`,
              }}
            >
              <div className="relative h-full w-full overflow-hidden rounded-full bg-bg">
                <Image
                  src={profile.photo}
                  alt={profile.name}
                  fill
                  unoptimized
                  priority
                  sizes="48px"
                  className="object-cover object-[42%_28%] scale-[1.18] contrast-[1.06] saturate-[0.9] brightness-[0.96] transition-transform duration-300 group-hover:scale-[1.24]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_12px_rgba(11,11,12,0.55)]"
                />
              </div>
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#111113]"
                style={{ backgroundColor: activeAccent }}
              />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg leading-tight">
                {profile.name}
              </p>
              <p className="truncate font-mono text-[10px] sm:text-[11px] text-muted mt-0.5">
                {profile.program} · {profile.school}
              </p>
            </div>
          </div>

          <span
            style={{
              color: cardHovered ? activeAccent : undefined,
            }}
            className="shrink-0 rounded-full border border-line/80 bg-bg/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted transition-colors duration-200"
          >
            Resume ↓
          </span>
        </a>

        <div className="flex items-center gap-2.5">
          <span
            className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
            style={{ backgroundColor: activeAccent }}
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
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
