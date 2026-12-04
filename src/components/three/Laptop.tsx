"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import type { Project } from "@/lib/types";
import { useCarouselStore } from "@/store/useCarouselStore";

type LaptopProps = {
  project: Project;
  index: number;
  distRef: React.RefObject<Float32Array>;
};

const ACTIVE_SCREEN = new THREE.Color("#ffffff");
const DIM_SCREEN = new THREE.Color("#3a3a3a");

export function Laptop({ project, index, distRef }: LaptopProps) {
  const outerRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);
  const hingeRef = useRef<THREE.Group>(null);
  const screenMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const goTo = useCarouselStore((s) => s.goTo);
  const openProject = useCarouselStore((s) => s.openProject);
  const setCursor = useCarouselStore((s) => s.setCursor);

  const rawTexture = useTexture(project.cover);
  const texture = useMemo(() => {
    const tex = rawTexture.clone();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }, [rawTexture]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame((state, delta) => {
    const d = distRef.current[index] ?? 0;
    const isActive = Math.abs(d) < 0.5;
    const isSelected = selectedSlug !== null;

    if (hingeRef.current) {
      const targetAngle = isActive ? -0.22 : 0.95;
      easing.damp(hingeRef.current.rotation, "x", targetAngle, 0.25, delta);
    }

    if (screenMatRef.current) {
      easing.dampC(
        screenMatRef.current.color,
        isActive ? ACTIVE_SCREEN : DIM_SCREEN,
        0.25,
        delta
      );
    }

    if (innerRef.current) {
      const targetRotY = isActive && !isSelected ? state.pointer.x * 0.25 : 0;
      const targetRotX =
        0.12 + (isActive && !isSelected ? -state.pointer.y * 0.08 : 0);

      easing.damp(innerRef.current.rotation, "y", targetRotY, 0.25, delta);
      easing.damp(innerRef.current.rotation, "x", targetRotX, 0.25, delta);
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (selectedSlug !== null) return;
    const isActive = Math.abs(distRef.current[index] ?? 0) < 0.5;
    setCursor(isActive ? "view" : "link");
  };

  const handlePointerOut = () => {
    setCursor(useCarouselStore.getState().selectedSlug === null ? "scroll" : "default");
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8) return;
    if (selectedSlug !== null) return;

    const isActive = Math.abs(distRef.current[index] ?? 0) < 0.5;
    if (!isActive) {
      goTo(index);
    } else {
      openProject(project.slug);
    }
  };

  return (
    <group
      ref={outerRef}
      name={`laptop-${project.slug}`}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <group ref={innerRef} position={[0, -0.85, 0]} rotation={[0.12, 0, 0]}>
        {/* Laptop unibody base */}
        <RoundedBox args={[3, 0.08, 2]} radius={0.03} smoothness={4}>
          <meshStandardMaterial
            color="#1c1c1f"
            metalness={0.65}
            roughness={0.32}
          />
        </RoundedBox>

        {/* Keyboard recess deck */}
        <mesh position={[0, 0.041, -0.18]}>
          <boxGeometry args={[2.56, 0.008, 1.04]} />
          <meshStandardMaterial
            color="#111114"
            metalness={0.25}
            roughness={0.75}
          />
        </mesh>

        {/* Trackpad */}
        <mesh position={[0, 0.041, 0.6]}>
          <boxGeometry args={[0.92, 0.008, 0.56]} />
          <meshStandardMaterial
            color="#151518"
            metalness={0.45}
            roughness={0.4}
          />
        </mesh>

        {/* Front notch lip */}
        <mesh position={[0, 0.03, 0.99]}>
          <boxGeometry args={[0.42, 0.02, 0.03]} />
          <meshStandardMaterial color="#2a2a30" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* Display hinge pivot */}
        <group ref={hingeRef} position={[0, 0.04, -1]} rotation={[-0.22, 0, 0]}>
          {/* Aluminum lid */}
          <RoundedBox
            args={[3, 2, 0.06]}
            radius={0.03}
            smoothness={4}
            position={[0, 1, 0]}
          >
            <meshStandardMaterial
              color="#1c1c1f"
              metalness={0.7}
              roughness={0.28}
            />
          </RoundedBox>

          {/* Dark glass bezel */}
          <mesh position={[0, 1, 0.028]}>
            <planeGeometry args={[2.9, 1.9]} />
            <meshStandardMaterial color="#070709" roughness={0.2} metalness={0.1} />
          </mesh>

          {/* Glowing screen canvas */}
          <mesh position={[0, 1.02, 0.032]}>
            <planeGeometry args={[2.8, 1.75]} />
            <meshBasicMaterial
              ref={screenMatRef}
              map={texture}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
