"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";

// World-space center of the straightened active 3D laptop display
const SCREEN_CENTER_Y = 0.097;
const SCREEN_CENTER_Z = -0.996;
// Shifts the desktop optical center into the left 54% hero column without resizing the canvas
const DESKTOP_IDLE_VIEW_SHIFT_X = 0.23;

export function CameraRig() {
  const { camera, size } = useThree();
  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const lookTargetRef = useRef(new THREE.Vector3(0, 0.04, -0.2));
  const goalPosVecRef = useRef(new THREE.Vector3(0, 0.4, 5.95));
  const goalLookVecRef = useRef(new THREE.Vector3(0, 0.04, -0.2));
  const viewShiftRef = useRef(isDesktop ? DESKTOP_IDLE_VIEW_SHIFT_X : 0);
  const lastAppliedShiftRef = useRef(Number.NaN);
  const lastVpRef = useRef({ w: 0, h: 0 });

  // Clear any lingering view offset on unmount or resize to mobile
  useEffect(() => {
    if (!isDesktop) {
      viewShiftRef.current = 0;
      lastAppliedShiftRef.current = 0;
      (camera as THREE.PerspectiveCamera).clearViewOffset();
    }
    return () => {
      (camera as THREE.PerspectiveCamera).clearViewOffset();
    };
  }, [camera, isDesktop]);

  useFrame(({ camera: activeCam, pointer, size: vp, invalidate }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const sel = selectedSlug !== null;
    const persp = activeCam as THREE.PerspectiveCamera;
    const vFovRad = THREE.MathUtils.degToRad(persp.fov || 35);
    const tanHalfV = Math.tan(vFovRad / 2);
    const aspect = Math.max(0.5, persp.aspect || 16 / 9);

    const parallaxX = sel || !isDesktop ? 0 : pointer.x * 0.24;
    const parallaxY = sel || !isDesktop ? 0 : pointer.y * 0.12;

    // Smoothly glide the desktop view offset from left-54% column -> dead center with ZERO canvas resize
    const goalViewShift = isDesktop && !sel ? DESKTOP_IDLE_VIEW_SHIFT_X : 0;
    const shiftMoving = Math.abs(viewShiftRef.current - goalViewShift) > 0.0004;
    if (shiftMoving) {
      easing.damp(viewShiftRef, "current", goalViewShift, sel ? 0.22 : 0.28, delta);
    } else {
      viewShiftRef.current = goalViewShift;
    }

    if (vp.width > 0 && vp.height > 0) {
      const sizeChanged =
        lastVpRef.current.w !== vp.width || lastVpRef.current.h !== vp.height;
      const shiftDelta = Math.abs(
        viewShiftRef.current - lastAppliedShiftRef.current
      );

      if (sizeChanged || Number.isNaN(lastAppliedShiftRef.current) || shiftDelta > 0.0002) {
        lastVpRef.current.w = vp.width;
        lastVpRef.current.h = vp.height;
        if (Math.abs(viewShiftRef.current) > 0.0004) {
          persp.setViewOffset(
            vp.width,
            vp.height,
            viewShiftRef.current * vp.width,
            0,
            vp.width,
            vp.height
          );
          lastAppliedShiftRef.current = viewShiftRef.current;
        } else {
          if (persp.view?.enabled) {
            persp.clearViewOffset();
          }
          lastAppliedShiftRef.current = 0;
        }
      }
    }

    let goalLookY = 0.04;
    let goalLookZ = -0.2;

    if (sel) {
      // Frame the full 3.12 x 1.94 aluminum laptop lid cleanly on both desktop and mobile top-stage
      const padH = isDesktop ? 2.12 : 2.04;
      const padW = isDesktop ? 3.28 : 3.2;
      const distForH = padH / (2 * tanHalfV);
      const distForW = padW / (2 * tanHalfV * aspect);
      const dist = Math.max(distForH, distForW);

      goalPosVecRef.current.set(0, SCREEN_CENTER_Y, SCREEN_CENTER_Z + dist);
      goalLookY = SCREEN_CENTER_Y;
      goalLookZ = SCREEN_CENTER_Z;
    } else if (!isDesktop) {
      // Dynamic mobile/tablet idle framing: keep the 3D laptop big & clearly visible across the phone width
      const idleDistForW = 3.75 / (2 * tanHalfV * aspect);
      const idleDistForH = 2.65 / (2 * tanHalfV);
      const mobileZ = Math.max(
        4.6,
        Math.min(6.4, Math.max(idleDistForW, idleDistForH) - 0.15)
      );
      goalPosVecRef.current.set(0, 0.24, mobileZ);
      goalLookY = 0.02;
      goalLookZ = -0.25;
    } else {
      // Ensure the full 3D laptop fits comfortably inside the left 54% of the desktop hero
      const minLeftColZ = 3.65 / (2 * tanHalfV * aspect * 0.54);
      const idleDesktopZ = Math.max(5.95, Math.min(7.35, minLeftColZ));
      goalPosVecRef.current.set(parallaxX, 0.4 + parallaxY, idleDesktopZ);
    }

    goalLookVecRef.current.set(0, goalLookY, goalLookZ);

    const smoothTime = sel ? 0.24 : 0.3;
    easing.damp3(activeCam.position, goalPosVecRef.current, smoothTime, delta);
    easing.damp3(lookTargetRef.current, goalLookVecRef.current, smoothTime, delta);
    activeCam.lookAt(lookTargetRef.current);

    const posDistSq = activeCam.position.distanceToSquared(goalPosVecRef.current);
    const lookDistSq = lookTargetRef.current.distanceToSquared(goalLookVecRef.current);

    if (shiftMoving || posDistSq > 0.00001 || lookDistSq > 0.00001) {
      invalidate();
    }
  });

  // Keep size subscribed so R3F updates projection seamlessly on window resize
  void size;

  return null;
}
