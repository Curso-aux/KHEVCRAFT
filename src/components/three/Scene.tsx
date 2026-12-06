"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Project } from "@/lib/types";
import { LaptopCarousel } from "./LaptopCarousel";
import { CameraRig } from "./CameraRig";

type SceneProps = {
  projects: Project[];
};

export default function Scene({ projects }: SceneProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  return (
    <Canvas
      dpr={[1, isDesktop ? 2 : 1.5]}
      camera={{ position: [0, 0.4, 6.5], fov: 35 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className={isDesktop ? "h-full w-full touch-none" : "h-full w-full touch-pan-y"}
    >
      <color attach="background" args={["#0b0b0c"]} />
      <fog attach="fog" args={["#0b0b0c", 8.5, 16.5]} />

      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 5, 4]} intensity={1.2} />

      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 5, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8, 4, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[-5, 2, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[5, 4, 1]}
          color="#e4e4e7"
        />
        <Lightformer
          form="rect"
          intensity={2.5}
          position={[5, -1, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[5, 4, 1]}
          color="#f4f4f5"
        />
        <Lightformer
          form="rect"
          intensity={2}
          position={[0, -4, 4]}
          rotation={[-Math.PI / 2.5, 0, 0]}
          scale={[8, 3, 1]}
          color="#a1a1aa"
        />
      </Environment>

      <Suspense fallback={null}>
        <LaptopCarousel
          axis={isDesktop ? "vertical" : "horizontal"}
          projects={projects}
        />
      </Suspense>

      <CameraRig />

      {isDesktop && (
        <EffectComposer>
          <Bloom mipmapBlur luminanceThreshold={0.85} intensity={0.6} />
          <Vignette darkness={0.6} offset={0.3} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
