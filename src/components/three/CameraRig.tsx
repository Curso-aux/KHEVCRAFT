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
  const isMobile = useMediaQuery("(max-width: 767px)");
  const lookTargetRef = useRef(new THREE.Vector3(0, 0.04, -0.2));

  useFrame(({ camera, pointer }, delta) => {
    const sel = selectedSlug !== null;
    const persp = camera as THREE.PerspectiveCamera;
    const vFovRad = THREE.MathUtils.degToRad(persp.fov || 35);
    const tanHalfV = Math.tan(vFovRad / 2);
    const aspect = Math.max(0.5, persp.aspect || 16 / 9);

    const parallaxX = sel || !isDesktop ? 0 : pointer.x * 0.28;
    const parallaxY = sel || !isDesktop ? 0 : pointer.y * 0.14;

    let targetPos: [number, number, number];
    let goalLookY = 0.04;
    let goalLookZ = -0.2;

    if (sel) {
      // Frame the full 3.12 x 1.94 aluminum laptop lid cleanly on both desktop and mobile top-stage
      const padH = isMobile ? 2.02 : 2.12;
      const padW = isMobile ? 3.18 : 3.28;
      const distForH = padH / (2 * tanHalfV);
      const distForW = padW / (2 * tanHalfV * aspect);
      const dist = Math.max(distForH, distForW);

      targetPos = [0, SCREEN_CENTER_Y, SCREEN_CENTER_Z + dist];
      goalLookY = SCREEN_CENTER_Y;
      goalLookZ = SCREEN_CENTER_Z;
    } else if (!isDesktop) {
      // Dynamic mobile/tablet idle framing: keep the 3D laptop big & clearly visible across the phone width
      const idleDistForW = 3.75 / (2 * tanHalfV * aspect);
      const idleDistForH = 2.65 / (2 * tanHalfV);
      const mobileZ = Math.max(4.6, Math.min(6.4, Math.max(idleDistForW, idleDistForH) - 0.15));
      targetPos = [0, 0.24, mobileZ];
      goalLookY = 0.02;
      goalLookZ = -0.25;
    } else {
      targetPos = [parallaxX, 0.42 + parallaxY, 5.95];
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
