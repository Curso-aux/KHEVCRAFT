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
  const [hoveredSkill, setHoveredSkill] = useState<string | null>(null);

  const safeIndex = projects.length > 0 ? activeIndex % projects.length : 0;
  const activeAccent = projects[safeIndex]?.accent ?? "#E8173A";

  const frontEndSkills = profile.skills.filter((s) => s.category === "Front-End");
  const backEndSkills = profile.skills.filter(
    (s) => s.category === "Back-End & Database"
  );

  const personalSpecs = [
    { label: "Full Name", value: profile.name },
    { label: "Age", value: `${profile.age} years old` },
    { label: "Address", value: profile.address },
    { label: "Current Year", value: profile.currentYear },
    { label: "Studying At", value: profile.school },
    { label: "Program", value: profile.program },
  ];

  const categoriesToShow: { title: SkillCategory; items: typeof profile.skills[number][] }[] =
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
    initial: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: prefersReducedMotion ? 0.01 : 0.55, ease: [0.22, 1, 0.36, 1] as const },
  };

  return (
    <section
      id="resume"
      className="relative border-t border-line py-24 lg:py-32 px-6 lg:px-10 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 h-[420px] w-[420px] rounded-full blur-3xl opacity-15 transition-colors duration-700"
        style={{ backgroundColor: activeAccent }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Section Header */}
        <motion.div {...reveal} className="mb-12 lg:mb-16">
          <div className="flex items-center gap-2.5 mb-3">
            <span
              className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
              style={{ backgroundColor: activeAccent }}
            />
            <span className="font-mono text-xs uppercase tracking-[0.22em] text-muted">
              Resume · Developer Profile
            </span>
          </div>
          <h2 className="font-display text-5xl sm:text-6xl lg:text-7xl uppercase leading-[0.9] tracking-tight text-fg">
            {profile.name}
          </h2>
          <p className="mt-4 font-mono text-xs sm:text-sm uppercase tracking-widest text-muted">
            {profile.currentYear} · {profile.program} · {profile.school}
          </p>
        </motion.div>

        {/* Main 2-Column Resume Grid */}
        <div className="grid gap-8 lg:gap-10 lg:grid-cols-[360px_1fr] items-start">
          {/* Left Column: Studio Portrait + Personal Information */}
          <motion.div
            {...reveal}
            className="group rounded-2xl border border-line bg-[#111113]/95 overflow-hidden shadow-2xl"
          >
            {/* Portrait Frame */}
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0e0e11]">
              <Image
                src={profile.photo}
                alt={profile.name}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 360px"
                className="object-cover object-[44%_26%] scale-[1.06] contrast-[1.05] saturate-[0.9] brightness-[0.94] transition-transform duration-500 group-hover:scale-[1.1]"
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
                className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#111113] via-[#111113]/75 to-transparent"
              />

              {/* Subtle Corner Accent Trim */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-4 right-4 rounded-full border border-white/15 bg-bg/75 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-fg/90 backdrop-blur-md"
              >
                Age {profile.age}
              </span>

              {/* Bottom Portrait Caption */}
              <div className="absolute inset-x-5 bottom-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activeAccent }}
                  />
                  <span className="font-mono text-[11px] uppercase tracking-wider text-fg">
                    {profile.currentYear}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-muted">
                  {profile.address}
                </span>
              </div>
            </div>

            {/* Personal Spec Sheet */}
            <dl className="divide-y divide-line/75 px-6 py-3">
              {personalSpecs.map((item) => (
                <div
                  key={item.label}
                  className="flex items-baseline justify-between gap-4 py-3 text-sm"
                >
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted shrink-0">
                    {item.label}
                  </dt>
                  <dd className="text-right font-medium text-fg/90">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </motion.div>

          {/* Right Column: Objective, Education & Interactive Tech Stack */}
          <div className="flex flex-col gap-6 lg:gap-8">
            {/* 01 · Objective / About Me */}
            <motion.div
              {...reveal}
              className="rounded-2xl border border-line bg-[#111113]/90 p-6 sm:p-8 backdrop-blur-sm"
            >
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted mb-4">
                01 · Objective / About Me
              </p>
              <div
                className="border-l-2 pl-5 transition-colors duration-300"
                style={{ borderColor: activeAccent }}
              >
                <p className="text-base sm:text-lg lg:text-xl leading-relaxed text-fg/90">
                  {profile.objective}
                </p>
              </div>
            </motion.div>

            {/* 02 · Education */}
            <motion.div
              {...reveal}
              className="rounded-2xl border border-line bg-[#111113]/90 p-6 sm:p-8 backdrop-blur-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
                  02 · Education
                </p>
                <span
                  style={{
                    borderColor: `${activeAccent}66`,
                    color: activeAccent,
                    backgroundColor: `${activeAccent}14`,
                  }}
                  className="rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-widest"
                >
                  {profile.currentYear} · Ongoing
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-semibold text-fg">
                {profile.program}
              </h3>
              <p className="mt-1.5 font-mono text-xs sm:text-sm text-muted">
                {profile.school} · {profile.address}
              </p>
            </motion.div>

            {/* 03 · Programming Languages & Technologies */}
            <motion.div
              {...reveal}
              className="rounded-2xl border border-line bg-[#111113]/90 p-6 sm:p-8 backdrop-blur-sm"
            >
              <div className="flex flex-col gap-4 mb-6">
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
                  03 · Programming Languages &amp; Technologies
                </p>

                {/* Filter Tabs */}
                <div
                  role="tablist"
                  aria-label="Filter technologies by category"
                  className="inline-flex self-start flex-wrap items-center gap-1 rounded-2xl sm:rounded-full border border-line bg-bg/80 p-1"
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
                        className={`relative whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                          isSelected ? "text-white" : "text-muted hover:text-fg"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="resume-skill-filter"
                            style={{ backgroundColor: activeAccent }}
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-full"
                          />
                        )}
                        <span className="relative z-10">
                          {filter} ({getCount(filter)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeFilter}
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                  transition={{ duration: prefersReducedMotion ? 0.01 : 0.22 }}
                  className="space-y-6"
                >
                  {categoriesToShow.map((group) => (
                    <div key={group.title}>
                      <div className="flex items-center gap-2 mb-3">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: activeAccent }}
                        />
                        <h4 className="font-mono text-xs uppercase tracking-widest text-fg/80">
                          {group.title}
                        </h4>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {group.items.map((skill) => {
                          const isHovered = hoveredSkill === skill.name;
                          return (
                            <div
                              key={skill.name}
                              onMouseEnter={() => {
                                setHoveredSkill(skill.name);
                                setCursor("link");
                              }}
                              onMouseLeave={() => {
                                setHoveredSkill(null);
                                setCursor("default");
                              }}
                              style={{
                                borderColor: isHovered ? activeAccent : undefined,
                                backgroundColor: isHovered
                                  ? `${activeAccent}14`
                                  : undefined,
                              }}
                              className="flex items-center gap-2.5 rounded-xl border border-line bg-bg/70 px-3.5 py-3 transition-colors duration-200"
                            >
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-200"
                                style={{
                                  backgroundColor: isHovered
                                    ? activeAccent
                                    : "rgba(255,255,255,0.28)",
                                }}
                              />
                              <span className="font-mono text-xs sm:text-[13px] text-fg/90 truncate">
                                {skill.name}
                              </span>
                            </div>
                          );
                        })}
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
