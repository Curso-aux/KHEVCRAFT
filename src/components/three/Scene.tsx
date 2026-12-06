"use client";

import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import type * as THREE from "three";
import { easing } from "maath";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTheme, type Theme } from "@/components/providers/ThemeProvider";
import type { Project } from "@/lib/types";
import { LaptopCarousel } from "./LaptopCarousel";
import { CameraRig } from "./CameraRig";
import { OfficeRoom } from "./OfficeRoom";

type SceneProps = {
  projects: Project[];
};

function AmbientRig({ theme }: { theme: Theme }) {
  const isLight = theme === "light";
  const ambRef = useRef<THREE.AmbientLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);

  useFrame((_, delta) => {
    if (ambRef.current) {
      easing.damp(ambRef.current, "intensity", isLight ? 0.95 : 0.34, 0.55, delta);
    }
    if (keyRef.current) {
      easing.damp(keyRef.current, "intensity", isLight ? 1.55 : 0.92, 0.55, delta);
    }
    if (rimRef.current) {
      easing.damp(rimRef.current, "intensity", isLight ? 0.72 : 0.55, 0.55, delta);
    }
  });

  return (
    <>
      <ambientLight ref={ambRef} intensity={isLight ? 0.95 : 0.34} />
      <directionalLight
        ref={keyRef}
        position={[3.5, 5.2, 4.5]}
        intensity={isLight ? 1.55 : 0.92}
        color={isLight ? "#fffbf2" : "#dbeafe"}
      />
      <directionalLight
        ref={rimRef}
        position={[-4.5, 2.5, 2.5]}
        intensity={isLight ? 0.72 : 0.55}
        color={isLight ? "#fef3c7" : "#93c5fd"}
      />
    </>
  );
}

export default function Scene({ projects }: SceneProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const { theme } = useTheme();
  const isLight = theme === "light";

  return (
    <Canvas
      dpr={[1, isDesktop ? 2.5 : 2]}
      camera={{ position: [0, 0.4, 5.95], fov: 35 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
      }}
      className={
        isDesktop ? "h-full w-full touch-none" : "h-full w-full touch-pan-y"
      }
    >
      <color attach="background" args={[isLight ? "#e8e3d9" : "#0b0c12"]} />

      <AmbientRig theme={theme} />

      <Environment resolution={256}>
        {/* Overhead office ceiling light */}
        <Lightformer
          form="rect"
          intensity={isLight ? 3.4 : 2.2}
          position={[0, 5.5, 2.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 4.5, 1]}
          color={isLight ? "#fffdf9" : "#ffe7c2"}
        />
        {/* Left panoramic window reflection (morning sunlight / night moonlight) */}
        <Lightformer
          form="rect"
          intensity={isLight ? 3.5 : 2.4}
          position={[-5.2, 2.2, 2.5]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[5.5, 4.4, 1]}
          color={isLight ? "#fff3d6" : "#a8c7fa"}
        />
        {/* Right warm desk-lamp reflection */}
        <Lightformer
          form="rect"
          intensity={isLight ? 2.4 : 2.6}
          position={[5.2, -0.5, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[5.5, 4, 1]}
          color={isLight ? "#f8fafc" : "#ffd29d"}
        />
        {/* Walnut desk bounce underneath */}
        <Lightformer
          form="rect"
          intensity={isLight ? 2.0 : 1.4}
          position={[0, -4, 4]}
          rotation={[-Math.PI / 2.5, 0, 0]}
          scale={[8.5, 3, 1]}
          color={isLight ? "#cbbba8" : "#5e4633"}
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

      {/* Soft grounded shadow directly onto the 3D leather desk mat */}
      <ContactShadows
        position={[0, -1.03, -0.16]}
        opacity={isLight ? 0.45 : 0.72}
        scale={6.4}
        blur={1.9}
        far={2.2}
        color="#09080a"
      />

      <CameraRig />
    </Canvas>
  );
}
