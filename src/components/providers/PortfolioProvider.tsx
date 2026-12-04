"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import type { PortfolioData } from "@/lib/types";
import { profile as fallbackProfile } from "@/data/profile";
import { projects as fallbackProjects } from "@/data/projects";
import { useCarouselStore } from "@/store/useCarouselStore";

const PortfolioContext = createContext<PortfolioData>({
  profile: fallbackProfile,
  projects: fallbackProjects,
});

export function PortfolioProvider({
  data,
  children,
}: {
  data: PortfolioData;
  children: React.ReactNode;
}) {
  const syncProjects = useCarouselStore((s) => s.syncProjects);

  const visibleData = useMemo<PortfolioData>(() => {
    const published = data.projects.filter((p) => p.published !== false);
    const safeProjects =
      published.length > 0
        ? published
        : data.projects.length > 0
          ? data.projects
          : fallbackProjects;

    return {
      profile: data.profile,
      projects: safeProjects,
      site: data.site,
      navigation: data.navigation,
    };
  }, [data]);

  useEffect(() => {
    syncProjects(visibleData.projects.map((p) => p.accent));
  }, [visibleData.projects, syncProjects]);

  return (
    <PortfolioContext.Provider value={visibleData}>
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio(): PortfolioData {
  return useContext(PortfolioContext);
}
