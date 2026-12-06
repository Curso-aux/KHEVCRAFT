"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { SkillCategory } from "@/lib/types";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { useCarouselStore } from "@/store/useCarouselStore";

type FilterOption = "All" | SkillCategory;

const FILTERS: FilterOption[] = ["All", "Front-End", "Back-End & Database"];

export function ResumeSection() {
  const { profile, projects } = usePortfolio();
  const activeIndex = useCarouselStore((s) => s.activeIndex);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const prefersReducedMotion = useReducedMotion();

  const [activeFilter, setActiveFilter] = useState<FilterOption>("All");

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const activeAccent = projects[safeIndex]?.accent ?? "#E8173A";

  const frontEndSkills = profile.skills.filter((s) => s.category === "Front-End");
  const backEndSkills = profile.skills.filter(
    (s) => s.category === "Back-End & Database"
  );

  const personalSpecs = [
    { label: "Full Name", value: profile.name },
    { label: "Age", value: `${profile.age} years old` },
    { label: "Location", value: profile.address },
    { label: "Standing", value: profile.currentYear },
    { label: "Institution", value: profile.school },
    { label: "Program", value: profile.program },
  ];

  const categoriesToShow: {
    title: SkillCategory;
    items: (typeof profile.skills)[number][];
  }[] =
    activeFilter === "All"
      ? [
          { title: "Front-End", items: [...frontEndSkills] },
          { title: "Back-End & Database", items: [...backEndSkills] },
        ]
      : activeFilter === "Front-End"
        ? [{ title: "Front-End", items: [...frontEndSkills] }]
        : [{ title: "Back-End & Database", items: [...backEndSkills] }];

  const getCount = (f: FilterOption) =>
    f === "All"
      ? profile.skills.length
      : f === "Front-End"
        ? frontEndSkills.length
        : backEndSkills.length;

  const reveal = {
    initial: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: {
      duration: prefersReducedMotion ? 0.01 : 0.6,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };

  return (
    <section
      id="resume"
      className="relative border-t border-white/[0.07] py-16 sm:py-24 lg:py-32 px-4 sm:px-6 lg:px-10 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 right-0 h-[440px] w-[440px] rounded-full blur-3xl opacity-[0.07] transition-colors duration-700"
        style={{ backgroundColor: activeAccent }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Editorial Section Header */}
        <motion.div
          {...reveal}
          className="mb-10 sm:mb-14 lg:mb-16 border-b border-white/[0.07] pb-7 sm:pb-9"
        >
          <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-fg/45 mb-4">
            Curriculum Vitae
          </p>
          <h2 className="font-serif font-normal text-5xl sm:text-7xl lg:text-[5.25rem] leading-[0.95] tracking-[-0.02em] text-metallic break-words">
            {profile.name}
          </h2>
          <p className="mt-4 text-sm sm:text-[15px] font-light tracking-[-0.01em] text-fg/55 leading-relaxed">
            {profile.currentYear}
            <span className="mx-2.5 text-fg/25">/</span>
            {profile.program}
            <span className="mx-2.5 text-fg/25">/</span>
            {profile.school}
          </p>
        </motion.div>

        {/* Main 2-Column Resume Grid */}
        <div className="grid gap-6 sm:gap-8 lg:gap-10 md:grid-cols-[290px_1fr] lg:grid-cols-[356px_1fr] items-start">
          {/* Left Column: Studio Portrait + Personal Information */}
          <motion.div
            {...reveal}
            className="studio-card group w-full max-w-sm mx-auto md:max-w-none md:mx-0 rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Portrait Frame */}
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0e0e11]">
              <Image
                src={profile.photo}
                alt={profile.name}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 356px"
                className="object-cover object-[44%_26%] scale-[1.06] contrast-[1.04] saturate-[0.88] brightness-[0.95] transition-transform duration-700 ease-out group-hover:scale-[1.09]"
              />
              {/* Studio Edge Vignette & Bottom Fade */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse at 45% 38%, transparent 38%, rgba(11,11,12,0.58) 100%)",
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#101013] via-[#101013]/75 to-transparent"
              />

              {/* Subtle Corner Tag */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-4 right-4 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[11px] font-normal tracking-wide text-fg/85 backdrop-blur-md"
              >
                Age {profile.age}
              </span>

              {/* Bottom Portrait Caption */}
              <div className="absolute inset-x-5 bottom-4 flex items-center justify-between gap-2">
                <span className="text-xs font-medium tracking-[-0.01em] text-fg/90">
                  {profile.currentYear}
                </span>
                <span className="text-xs font-light text-fg/55">
                  {profile.address}
                </span>
              </div>
            </div>

            {/* Personal Spec Sheet */}
            <dl className="divide-y divide-white/[0.06] px-5 sm:px-6 py-2.5 sm:py-3">
              {personalSpecs.map((item) => (
                <div
                  key={item.label}
                  className="flex items-baseline justify-between gap-4 py-3 text-xs sm:text-[13px]"
                >
                  <dt className="text-fg/45 font-normal tracking-wide shrink-0">
                    {item.label}
                  </dt>
                  <dd className="text-right font-medium tracking-[-0.01em] text-fg/90 min-w-0 break-words">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </motion.div>

          {/* Right Column: About, Education & Tech Stack */}
          <div className="flex flex-col gap-5 sm:gap-6 lg:gap-7">
            {/* 01 · About / Statement (clean editorial layout, no left bar) */}
            <motion.div
              {...reveal}
              className="studio-card rounded-2xl p-6 sm:p-8 lg:p-9 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5 mb-6">
                <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-fg/45">
                  About
                </span>
                <span className="font-mono text-[11px] text-fg/30 tabular-nums">
                  01
                </span>
              </div>

              <p className="font-serif font-normal text-[1.4rem] sm:text-[1.8rem] lg:text-[2.05rem] leading-[1.35] tracking-[-0.01em] text-fg/95 text-pretty">
                {profile.objective}
              </p>
            </motion.div>

            {/* 02 · Education */}
            <motion.div
              {...reveal}
              className="studio-card rounded-2xl p-6 sm:p-8 lg:p-9 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5 mb-6">
                <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-fg/45">
                  Education
                </span>
                <span className="font-mono text-[11px] text-fg/30 tabular-nums">
                  02
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <h3 className="text-xl sm:text-2xl lg:text-[1.65rem] font-normal tracking-[-0.025em] text-fg leading-snug">
                    {profile.program}
                  </h3>
                  <p className="mt-2 text-sm font-light tracking-[-0.005em] text-fg/55">
                    {profile.school}
                    <span className="mx-2 text-fg/25">·</span>
                    {profile.address}
                  </p>
                </div>

                <span className="self-start rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-[11px] font-medium tracking-wide text-fg/75 whitespace-nowrap">
                  {profile.currentYear} · Ongoing
                </span>
              </div>
            </motion.div>

            {/* 03 · Technologies */}
            <motion.div
              {...reveal}
              className="studio-card rounded-2xl p-6 sm:p-8 lg:p-9 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5 mb-6">
                <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-fg/45">
                  Technologies
                </span>
                <span className="font-mono text-[11px] text-fg/30 tabular-nums">
                  03
                </span>
              </div>

              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter technologies by category"
                className="mb-7 flex max-w-full overflow-x-auto no-scrollbar self-start flex-nowrap items-center gap-1 rounded-full border border-white/[0.08] bg-black/40 p-1"
              >
                {FILTERS.map((filter) => {
                  const isSelected = activeFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveFilter(filter)}
                      onMouseEnter={() => setCursor("link")}
                      onMouseLeave={() => setCursor("default")}
                      className={`relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium tracking-[-0.01em] transition-colors ${
                        isSelected ? "text-bg" : "text-fg/55 hover:text-fg"
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="resume-skill-filter"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className="absolute inset-0 rounded-full bg-fg"
                        />
                      )}
                      <span className="relative z-10">
                        {filter}{" "}
                        <span
                          className={
                            isSelected ? "text-bg/60" : "text-fg/35"
                          }
                        >
                          {getCount(filter)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeFilter}
                  initial={
                    prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }
                  }
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.22 }}
                  className="space-y-7"
                >
                  {categoriesToShow.map((group) => (
                    <div key={group.title}>
                      <h4 className="font-serif italic text-lg sm:text-xl font-normal tracking-[-0.01em] text-fg/75 mb-3.5">
                        {group.title}
                      </h4>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-2.5">
                        {group.items.map((skill) => (
                          <div
                            key={skill.name}
                            onMouseEnter={() => setCursor("link")}
                            onMouseLeave={() => setCursor("default")}
                            className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 sm:py-3 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.05]"
                          >
                            <span className="text-[13px] sm:text-sm font-normal tracking-[-0.01em] text-fg/85 truncate">
                              {skill.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
