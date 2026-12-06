"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTheme } from "@/components/providers/ThemeProvider";
import type { Project } from "@/lib/types";
import { LaptopCarousel } from "./LaptopCarousel";
import { CameraRig } from "./CameraRig";

type SceneProps = {
  projects: Project[];
};

export default function Scene({ projects }: SceneProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const { theme } = useTheme();
  const isLight = theme === "light";

  const fogColor = isLight ? "#f6f4ef" : "#0b0b0c";

  return (
    <Canvas
      dpr={[1, isDesktop ? 2 : 1.5]}
      camera={{ position: [0, 0.4, 6.5], fov: 35 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }}
      className={
        isDesktop ? "h-full w-full touch-none" : "h-full w-full touch-pan-y"
      }
    >
      <fog attach="fog" args={[fogColor, isLight ? 8.8 : 8.5, 16.5]} />

      {/* Architectural Studio Lighting synced with the office backdrop */}
      <ambientLight intensity={isLight ? 0.92 : 0.48} />
      <directionalLight
        position={[3.5, 5.5, 4.5]}
        intensity={isLight ? 1.68 : 1.45}
        color={isLight ? "#fffdf7" : "#fff4e6"}
      />
      <directionalLight
        position={[-4.5, 2.5, -2]}
        intensity={isLight ? 0.72 : 0.65}
        color={isLight ? "#f1efe9" : "#d6c8b8"}
      />

      <Environment resolution={256}>
        {/* Overhead architectural studio light */}
        <Lightformer
          form="rect"
          intensity={isLight ? 3.8 : 3.2}
          position={[0, 5.5, 2.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 4.5, 1]}
          color={isLight ? "#fffdf9" : "#fff5e6"}
        />
        {/* Left window daylight / evening city rim */}
        <Lightformer
          form="rect"
          intensity={isLight ? 3.2 : 2.6}
          position={[-5.2, 2.2, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[5.5, 4.2, 1]}
          color={isLight ? "#ffffff" : "#f5e3cc"}
        />
        {/* Right subtle studio bounce */}
        <Lightformer
          form="rect"
          intensity={isLight ? 2.8 : 2.3}
          position={[5.2, -0.5, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[5.5, 4, 1]}
          color={isLight ? "#f8fafc" : "#e4e4e7"}
        />
        {/* Warm walnut / travertine desk bounce underneath */}
        <Lightformer
          form="rect"
          intensity={isLight ? 2.2 : 1.7}
          position={[0, -4, 4]}
          rotation={[-Math.PI / 2.5, 0, 0]}
          scale={[8.5, 3, 1]}
          color={isLight ? "#e8e2d8" : "#6b5542"}
        />
      </Environment>

      <Suspense fallback={null}>
        <LaptopCarousel
          axis={isDesktop ? "vertical" : "horizontal"}
          projects={projects}
          theme={theme}
        />
      </Suspense>

      {/* Soft grounded shadow directly onto the office desk surface */}
      <ContactShadows
        position={[0, -1.06, 0]}
        opacity={isLight ? 0.34 : 0.68}
        scale={7.2}
        blur={2.2}
        far={2.6}
        color={isLight ? "#2a241d" : "#000000"}
      />

      <CameraRig />
    </Canvas>
  );
}
