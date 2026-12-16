"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import { easing } from "maath";
import type { Project } from "@/lib/types";
import type { Theme } from "@/components/providers/ThemeProvider";
import { useCarouselStore } from "@/store/useCarouselStore";
import { input } from "@/lib/carouselInput";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Laptop } from "./Laptop";

type LaptopCarouselProps = {
  axis: "vertical" | "horizontal";
  isDesktop?: boolean;
  projects: Project[];
  theme: Theme;
};

const VERTICAL_THETA = 0.62;
const VERTICAL_RADIUS = 4.6;
const HORIZONTAL_THETA = 0.74;
const HORIZONTAL_RADIUS = 5.4;

function wrappedDistance(index: number, offset: number, count: number): number {
  if (count <= 1) return 0;
  return (((index - offset) % count) + count * 1.5) % count - count / 2;
}

export function LaptopCarousel({
  axis,
  isDesktop = true,
  projects,
  theme,
}: LaptopCarouselProps) {
  const { gl, invalidate } = useThree();
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const target = useCarouselStore((s) => s.target);
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const step = useCarouselStore((s) => s.step);

  const offsetRef = useRef(0);
  const slotRefs = useRef<(THREE.Group | null)[]>([]);
  const distRef = useRef<Float32Array>(
    Float32Array.from(projects, (_, i) => wrappedDistance(i, 0, projects.length))
  );

  useEffect(() => {
    if (distRef.current.length !== projects.length) {
      distRef.current = Float32Array.from(projects, (_, i) =>
        wrappedDistance(i, offsetRef.current, projects.length)
      );
    }
  }, [projects]);

  // Wheel and drag navigation on the canvas wrapper
  useEffect(() => {
    const container = gl.domElement.parentElement ?? gl.domElement;
    let wheelAcc = 0;
    let lastWheelEvent = 0;
    let lastWheelStep = 0;
    let pointerDown = false;
    let activePointerId: number | null = null;
    let dragLock: "pending" | "carousel" | "scroll" = "pending";
    let startX = 0;
    let startY = 0;

    const handleWheel = (e: WheelEvent) => {
      if (useCarouselStore.getState().selectedSlug !== null) return;
      // On mobile/tablet touch viewports, let vertical wheel scroll the page naturally
      if (!isDesktop && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        return;
      }
      e.preventDefault();

      const now = performance.now();

      // Ignore inertia tail right after stepping
      if (now - lastWheelStep < 240) {
        wheelAcc = 0;
        lastWheelEvent = now;
        return;
      }

      const dominantDelta =
        Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;

      if (dominantDelta === 0) return;

      // Reset stale accumulation after a brief pause or direction reversal
      if (
        now - lastWheelEvent > 160 ||
        (wheelAcc !== 0 && Math.sign(dominantDelta) !== Math.sign(wheelAcc))
      ) {
        wheelAcc = 0;
      }

      lastWheelEvent = now;
      wheelAcc += dominantDelta;

      if (Math.abs(wheelAcc) >= 24) {
        step(wheelAcc > 0 ? 1 : -1);
        lastWheelStep = now;
        wheelAcc = 0;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (useCarouselStore.getState().selectedSlug !== null) return;
      pointerDown = true;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      // On mobile/tablet touch, defer locking so vertical finger swipes can scroll the page
      dragLock =
        !isDesktop && e.pointerType === "touch" ? "pending" : "carousel";

      if (dragLock === "carousel") {
        try {
          container.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unavailable
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!pointerDown || e.pointerId !== activePointerId) return;
      if (useCarouselStore.getState().selectedSlug !== null) {
        input.drag = 0;
        return;
      }

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (dragLock === "pending") {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          dragLock = "scroll";
          input.drag = 0;
          return;
        }
        dragLock = "carousel";
        try {
          container.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unavailable
        }
      }

      if (dragLock !== "carousel") return;

      if (axis === "vertical") {
        input.drag = -dy / 85;
      } else {
        input.drag = -dx / 80;
      }
      invalidate();
    };

    const finishDrag = (e: PointerEvent) => {
      if (!pointerDown || e.pointerId !== activePointerId) return;
      const wasCarousel = dragLock === "carousel";
      pointerDown = false;
      activePointerId = null;
      dragLock = "pending";

      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if already released
      }

      const dragAmount = wasCarousel ? input.drag : 0;
      input.drag = 0;

      const deltaSteps =
        Math.abs(dragAmount) >= 0.2
          ? Math.sign(dragAmount) * Math.max(1, Math.round(Math.abs(dragAmount)))
          : 0;

      if (deltaSteps !== 0 && useCarouselStore.getState().selectedSlug === null) {
        step(deltaSteps);
      }
      if (wasCarousel) invalidate();
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    container.addEventListener("pointerdown", handlePointerDown);
    container.addEventListener("pointermove", handlePointerMove);
    container.addEventListener("pointerup", finishDrag);
    container.addEventListener("pointercancel", finishDrag);

    return () => {
      input.drag = 0;
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("pointerdown", handlePointerDown);
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerup", finishDrag);
      container.removeEventListener("pointercancel", finishDrag);
    };
  }, [gl, axis, isDesktop, step, invalidate]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const dampTime = prefersReducedMotion ? 0.1 : 0.2;
    const goal = selectedSlug !== null ? target : target + input.drag;
    const diff = Math.abs(offsetRef.current - goal);
    if (diff > 0.0005) {
      easing.damp(offsetRef, "current", goal, dampTime, delta);
      state.invalidate();
    } else {
      offsetRef.current = goal;
    }

    const N = projects.length;
    const offset = offsetRef.current;

    for (let i = 0; i < N; i++) {
      const d = wrappedDistance(i, offset, N);
      distRef.current[i] = d;

      const slot = slotRefs.current[i];
      if (!slot) continue;

      if (axis === "vertical") {
        const angle = d * VERTICAL_THETA;
        const z = (Math.cos(angle) - 1) * VERTICAL_RADIUS;
        slot.position.set(0, -Math.sin(angle) * VERTICAL_RADIUS, z);
        slot.rotation.set(angle * 0.9, 0, 0);
        slot.visible = Math.abs(d) < 2.3;
      } else {
        const angle = d * HORIZONTAL_THETA;
        const z = (Math.cos(angle) - 1) * HORIZONTAL_RADIUS;
        slot.position.set(Math.sin(angle) * HORIZONTAL_RADIUS, 0, z);
        slot.rotation.set(0, angle * 0.55, 0);
        slot.visible = Math.abs(d) < 1.55;
      }
    }
  });

  return (
    <group>
      {projects.map((project, index) => (
        <group
          key={project.slug}
          ref={(el) => {
            slotRefs.current[index] = el;
          }}
        >
          <Laptop
            project={project}
            projects={projects}
            index={index}
            distRef={distRef}
            theme={theme}
          />
        </group>
      ))}
    </group>
  );
}
