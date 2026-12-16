"use client";

import { memo, Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTheme, type Theme } from "@/components/providers/ThemeProvider";
import { useCarouselStore } from "@/store/useCarouselStore";
import type { Project } from "@/lib/types";
import { LaptopCarousel } from "./LaptopCarousel";
import { CameraRig } from "./CameraRig";
import { OfficeRoom } from "./OfficeRoom";

type SceneProps = {
  projects: Project[];
  paused?: boolean;
};

let cachedDeskShadowTex: THREE.CanvasTexture | null = null;
function getDeskShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedDeskShadowTex) return cachedDeskShadowTex;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0.0, "rgba(6, 5, 8, 0.92)");
  grad.addColorStop(0.42, "rgba(6, 5, 8, 0.58)");
  grad.addColorStop(0.75, "rgba(6, 5, 8, 0.16)");
  grad.addColorStop(1.0, "rgba(6, 5, 8, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedDeskShadowTex = tex;
  return tex;
}

function DeskContactShadow({ isLight }: { isLight: boolean }) {
  const shadowTex = useMemo(() => getDeskShadowTexture(), []);
  if (!shadowTex) return null;

  return (
    <mesh position={[0, -1.032, -0.16]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[4.5, 3.1]} />
      <meshBasicMaterial
        map={shadowTex}
        transparent
        opacity={isLight ? 0.38 : 0.65}
        depthWrite={false}
      />
    </mesh>
  );
}

function SceneInvalidator({
  theme,
  isDesktop,
  paused,
}: {
  theme: Theme;
  isDesktop: boolean;
  paused: boolean;
}) {
  const { gl, invalidate } = useThree();

  // Wake up on-demand renderer whenever theme, viewport breakpoint, or pause state changes
  useEffect(() => {
    if (!paused) invalidate();
  }, [theme, isDesktop, paused, invalidate]);

  // Wake up whenever carousel target, active project, or zoom selection changes
  useEffect(() => {
    const unsub = useCarouselStore.subscribe((state, prev) => {
      if (
        state.target !== prev.target ||
        state.selectedSlug !== prev.selectedSlug ||
        state.activeIndex !== prev.activeIndex
      ) {
        invalidate();
      }
    });
    return unsub;
  }, [invalidate]);

  // Wake up smoothly on desktop mouse parallax over the 3D studio stage
  useEffect(() => {
    if (!isDesktop || paused) return;
    const dom = gl.domElement;
    const onMove = () => {
      if (useCarouselStore.getState().selectedSlug === null) {
        invalidate();
      }
    };
    dom.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      dom.removeEventListener("pointermove", onMove);
    };
  }, [gl, isDesktop, paused, invalidate]);

  return null;
}

function AmbientRig({ theme }: { theme: Theme }) {
  const isLight = theme === "light";
  const ambRef = useRef<THREE.AmbientLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);

  useFrame((state, delta) => {
    const tAmb = isLight ? 1.05 : 0.45;
    const tKey = isLight ? 1.7 : 1.05;
    let moving = false;

    if (ambRef.current && Math.abs(ambRef.current.intensity - tAmb) > 0.002) {
      easing.damp(ambRef.current, "intensity", tAmb, 0.5, delta);
      moving = true;
    }
    if (keyRef.current && Math.abs(keyRef.current.intensity - tKey) > 0.002) {
      easing.damp(keyRef.current, "intensity", tKey, 0.5, delta);
      moving = true;
    }
    if (moving) state.invalidate();
  });

  return (
    <>
      <ambientLight ref={ambRef} intensity={isLight ? 1.05 : 0.45} />
      <directionalLight
        ref={keyRef}
        position={[3.5, 5.2, 4.5]}
        intensity={isLight ? 1.7 : 1.05}
        color={isLight ? "#fffbf2" : "#dbeafe"}
      />
    </>
  );
}

function SceneInner({ projects, paused = false }: SceneProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const { theme } = useTheme();
  const isLight = theme === "light";

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.25]}
      camera={{ position: [0, 0.4, 5.95], fov: 35 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        stencil: false,
      }}
      className={
        isDesktop ? "h-full w-full touch-none" : "h-full w-full touch-pan-y"
      }
    >
      <color attach="background" args={[isLight ? "#e8e3d9" : "#0b0c12"]} />

      <SceneInvalidator theme={theme} isDesktop={isDesktop} paused={paused} />
      <AmbientRig theme={theme} />

      <Environment resolution={64} frames={1}>
        <Lightformer
          form="rect"
          intensity={isLight ? 3.2 : 2.3}
          position={[0, 5.5, 2.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 4.5, 1]}
          color={isLight ? "#fffdf9" : "#ffe7c2"}
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 3.2 : 2.4}
          position={[-5.2, 2.2, 2.5]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[5.5, 4.4, 1]}
          color={isLight ? "#fff3d6" : "#a8c7fa"}
        />
      </Environment>

      {/* Unified 3D Executive Office Room (Night with Moon <-> Morning with Sun) */}
      <OfficeRoom theme={theme} />

      <Suspense fallback={null}>
        <LaptopCarousel
          axis="horizontal"
          isDesktop={isDesktop}
          projects={projects}
          theme={theme}
        />
      </Suspense>

      {/* Zero-overhead pre-baked soft shadow on the leather desk mat */}
      <DeskContactShadow isLight={isLight} />

      <CameraRig />
    </Canvas>
  );
}

const Scene = memo(SceneInner);
export default Scene;
