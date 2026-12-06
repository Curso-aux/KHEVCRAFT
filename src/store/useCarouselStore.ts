import { create } from "zustand";
import { projects as seedProjects } from "@/data/projects";

export type CursorMode = "default" | "scroll" | "view" | "link";

function mod(n: number, m: number): number {
  if (m <= 0) return 0;
  return ((n % m) + m) % m;
}

let openTimer: ReturnType<typeof setTimeout> | null = null;

const defaultAccents = seedProjects.map((p) => p.accent);

type CarouselState = {
  count: number;
  accents: string[];
  activeAccent: string;
  target: number;
  activeIndex: number;
  direction: 1 | -1;
  selectedSlug: string | null;
  activeSlide: number;
  mobileZoomOpen: boolean;
  modalOpen: boolean;
  cursor: CursorMode;
  introDone: boolean;
  syncProjects: (accents: string[]) => void;
  next: () => void;
  prev: () => void;
  step: (n: number) => void;
  goTo: (index: number) => void;
  switchFocusedProject: (index: number, slug: string) => void;
  setActiveSlide: (slide: number) => void;
  setMobileZoomOpen: (open: boolean) => void;
  setCursor: (cursor: CursorMode) => void;
  setIntroDone: (done: boolean) => void;
  openProject: (slug: string) => void;
  closeProject: () => void;
};

export const useCarouselStore = create<CarouselState>((set, get) => ({
  count: seedProjects.length,
  accents: defaultAccents,
  activeAccent: defaultAccents[0] ?? "#E8173A",
  target: 0,
  activeIndex: 0,
  direction: 1,
  selectedSlug: null,
  activeSlide: 0,
  mobileZoomOpen: false,
  modalOpen: false,
  cursor: "default",
  introDone: false,

  syncProjects: (accents) => {
    const safeAccents = accents.length > 0 ? accents : ["#E8173A"];
    const count = safeAccents.length;
    const { target } = get();
    const activeIndex = mod(target, count);
    set({
      count,
      accents: safeAccents,
      activeIndex,
      activeAccent: safeAccents[activeIndex] ?? "#E8173A",
    });
  },

  next: () => {
    const { selectedSlug, target, count, accents } = get();
    if (selectedSlug !== null || count <= 1) return;
    const nextTarget = target + 1;
    const activeIndex = mod(nextTarget, count);
    set({
      target: nextTarget,
      activeIndex,
      direction: 1,
      activeAccent: accents[activeIndex] ?? "#E8173A",
    });
  },

  prev: () => {
    const { selectedSlug, target, count, accents } = get();
    if (selectedSlug !== null || count <= 1) return;
    const nextTarget = target - 1;
    const activeIndex = mod(nextTarget, count);
    set({
      target: nextTarget,
      activeIndex,
      direction: -1,
      activeAccent: accents[activeIndex] ?? "#E8173A",
    });
  },

  step: (n: number) => {
    const { selectedSlug, target, count, accents } = get();
    if (selectedSlug !== null || n === 0 || count <= 1) return;
    const nextTarget = target + n;
    const activeIndex = mod(nextTarget, count);
    set({
      target: nextTarget,
      activeIndex,
      direction: n > 0 ? 1 : -1,
      activeAccent: accents[activeIndex] ?? "#E8173A",
    });
  },

  goTo: (index: number) => {
    const { selectedSlug, activeIndex, target, count, accents } = get();
    if (selectedSlug !== null || count <= 1) return;
    const raw = (((index - activeIndex) % count) + count) % count;
    const delta = raw > count / 2 ? raw - count : raw;
    if (delta === 0) return;
    const nextTarget = target + delta;
    const nextActive = mod(nextTarget, count);
    set({
      target: nextTarget,
      activeIndex: nextActive,
      direction: delta >= 0 ? 1 : -1,
      activeAccent: accents[nextActive] ?? "#E8173A",
    });
  },

  switchFocusedProject: (index: number, slug: string) => {
    const { activeIndex, target, count, accents } = get();
    if (count <= 0) return;
    const raw = (((index - activeIndex) % count) + count) % count;
    const delta = raw > count / 2 ? raw - count : raw;
    const nextTarget = target + delta;
    const nextActive = mod(nextTarget, count);
    set({
      target: nextTarget,
      activeIndex: nextActive,
      direction: delta >= 0 ? 1 : -1,
      activeAccent: accents[nextActive] ?? "#E8173A",
      selectedSlug: slug,
      activeSlide: 0,
      mobileZoomOpen: false,
      modalOpen: true,
      cursor: "default",
    });
  },

  setActiveSlide: (slide: number) => set({ activeSlide: Math.max(0, slide) }),
  setMobileZoomOpen: (open: boolean) => set({ mobileZoomOpen: open }),
  setCursor: (cursor) => set({ cursor }),
  setIntroDone: (done) => set({ introDone: done }),

  openProject: (slug) => {
    if (openTimer) clearTimeout(openTimer);
    set({
      selectedSlug: slug,
      activeSlide: 0,
      mobileZoomOpen: false,
      cursor: "default",
    });
    openTimer = setTimeout(() => {
      if (get().selectedSlug === slug) {
        set({ modalOpen: true });
      }
      openTimer = null;
    }, 650);
  },

  closeProject: () => {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
    set({
      modalOpen: false,
      mobileZoomOpen: false,
      selectedSlug: null,
      activeSlide: 0,
    });
  },
}));
