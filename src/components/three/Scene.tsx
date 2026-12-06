"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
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

  const bgColor = isLight ? "#f6f4ef" : "#0b0b0c";

  return (
    <Canvas
      dpr={[1, isDesktop ? 2 : 1.5]}
      camera={{ position: [0, 0.4, 6.5], fov: 35 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      className={
        isDesktop ? "h-full w-full touch-none" : "h-full w-full touch-pan-y"
      }
    >
      {!isLight && <color attach="background" args={[bgColor]} />}
      <fog attach="fog" args={[bgColor, isLight ? 8.8 : 8.5, 16.5]} />

      <ambientLight intensity={isLight ? 0.9 : 0.42} />
      <directionalLight
        position={[3.5, 5.5, 4.5]}
        intensity={isLight ? 1.65 : 1.35}
        color={isLight ? "#fffdf9" : "#f8fafc"}
      />
      <directionalLight
        position={[-4.5, 2.5, -2]}
        intensity={isLight ? 0.72 : 0.5}
        color={isLight ? "#f1efe9" : "#cbd5e1"}
      />

      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={isLight ? 3.8 : 3.2}
          position={[0, 5.5, 2.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 4.5, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 3.0 : 2.6}
          position={[-5.2, 2.2, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[5.5, 4.2, 1]}
          color={isLight ? "#ffffff" : "#e4e4e7"}
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 2.8 : 2.5}
          position={[5.2, -0.5, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[5.5, 4, 1]}
          color={isLight ? "#f8fafc" : "#f4f4f5"}
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 2.2 : 1.9}
          position={[0, -4, 4]}
          rotation={[-Math.PI / 2.5, 0, 0]}
          scale={[8.5, 3, 1]}
          color={isLight ? "#e4e4e7" : "#a1a1aa"}
        />
      </Environment>

      <Suspense fallback={null}>
        <LaptopCarousel
          axis={isDesktop ? "vertical" : "horizontal"}
          projects={projects}
          theme={theme}
        />
      </Suspense>

      {isLight && (
        <ContactShadows
          position={[0, -1.65, 0]}
          opacity={0.24}
          scale={8.5}
          blur={2.4}
          far={3.6}
          color="#18181b"
        />
      )}

      <CameraRig />

      {isDesktop && !isLight && (
        <EffectComposer>
          <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.45} />
          <Vignette darkness={0.55} offset={0.3} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
