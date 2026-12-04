"use client";

import { useFrame } from "@react-three/fiber";
import { easing } from "maath";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function CameraRig() {
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  useFrame(({ camera }, delta) => {
    const sel = selectedSlug !== null;
    const targetPos: [number, number, number] = sel
      ? [0, 0.15, isDesktop ? 2.6 : 3.2]
      : [0, isDesktop ? 0.4 : 0.3, isDesktop ? 6.5 : 7.6];

    easing.damp3(camera.position, targetPos, 0.35, delta);
    camera.lookAt(0, sel ? 0.2 : 0, 0);
  });

  return null;
}
