"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";

// World-space center of the straightened active 3D laptop display
const SCREEN_CENTER_Y = 0.097;
const SCREEN_CENTER_Z = -0.996;

export function CameraRig() {
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const isSmallPhone = useMediaQuery("(max-width: 639px)");
  const lookTargetRef = useRef(new THREE.Vector3(0, 0.04, -0.2));

  useFrame(({ camera, pointer }, delta) => {
    const sel = selectedSlug !== null;
    const parallaxX = sel || !isDesktop ? 0 : pointer.x * 0.28;
    const parallaxY = sel || !isDesktop ? 0 : pointer.y * 0.14;

    let targetPos: [number, number, number];
    let goalLookY = 0.04;
    let goalLookZ = -0.2;

    if (sel) {
      const persp = camera as THREE.PerspectiveCamera;
      const vFovRad = THREE.MathUtils.degToRad(persp.fov || 35);
      const tanHalfV = Math.tan(vFovRad / 2);
      const aspect = persp.aspect || 16 / 9;

      // Frame the full 3.12 x 1.94 aluminum laptop lid with clean studio breathing room
      const distForH = 2.12 / (2 * tanHalfV);
      const distForW = 3.28 / (2 * tanHalfV * aspect);
      const dist = Math.max(distForH, distForW);

      targetPos = [0, SCREEN_CENTER_Y, SCREEN_CENTER_Z + dist];
      goalLookY = SCREEN_CENTER_Y;
      goalLookZ = SCREEN_CENTER_Z;
    } else {
      targetPos = [
        parallaxX,
        (isDesktop ? 0.42 : 0.3) + parallaxY,
        isDesktop ? 5.95 : isSmallPhone ? 7.6 : 6.8,
      ];
    }

    easing.damp3(camera.position, targetPos, sel ? 0.24 : 0.32, delta);
    easing.damp3(
      lookTargetRef.current,
      [0, goalLookY, goalLookZ],
      sel ? 0.24 : 0.32,
      delta
    );
    camera.lookAt(lookTargetRef.current);
  });

  return null;
}
