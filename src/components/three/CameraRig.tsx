"use client";

import { useFrame } from "@react-three/fiber";
import { easing } from "maath";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function CameraRig() {
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const isSmallPhone = useMediaQuery("(max-width: 639px)");

  useFrame(({ camera, pointer }, delta) => {
    const sel = selectedSlug !== null;
    const parallaxX = sel || !isDesktop ? 0 : pointer.x * 0.28;
    const parallaxY = sel || !isDesktop ? 0 : pointer.y * 0.14;

    const targetPos: [number, number, number] = sel
      ? [0, 0.08, isDesktop ? 2.7 : isSmallPhone ? 3.8 : 3.2]
      : [
          parallaxX,
          (isDesktop ? 0.42 : 0.3) + parallaxY,
          isDesktop ? 5.95 : isSmallPhone ? 7.6 : 6.8,
        ];

    easing.damp3(camera.position, targetPos, 0.32, delta);
    camera.lookAt(0, sel ? 0.12 : 0.04, -0.2);
  });

  return null;
}
