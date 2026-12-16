"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, RoundedBox, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import type { Project } from "@/lib/types";
import type { Theme } from "@/components/providers/ThemeProvider";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LaptopScreenOS } from "./LaptopScreenOS";

type LaptopProps = {
  project: Project;
  projects: Project[];
  index: number;
  distRef: React.RefObject<Float32Array>;
  theme: Theme;
};

type KeySpec = {
  x: number;
  z: number;
  w: number;
  d: number;
};

const ACTIVE_SCREEN = new THREE.Color("#ffffff");
const DIM_SCREEN_DARK = new THREE.Color("#3b3b42");
const DIM_SCREEN_LIGHT = new THREE.Color("#8a8b94");

// Build a realistic 6-row ANSI MacBook Pro keyboard layout inside the recessed well
function buildKeyLayout(): KeySpec[] {
  const keys: KeySpec[] = [];
  const wellW = 2.16;
  const wellCenterZ = -0.22;
  const gap = 0.017;

  // Each row defined as relative unit widths; total units normalized to fill wellW
  const rows: {
    zOffset: number;
    depth: number;
    units: number[];
    isBottom?: boolean;
  }[] = [
    // Row 0: Function row (Esc wide + F1..F12 + Touch ID)
    {
      zOffset: -0.39,
      depth: 0.095,
      units: [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.15],
    },
    // Row 1: Number row (` 1..0 - = Delete)
    {
      zOffset: -0.245,
      depth: 0.132,
      units: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.65],
    },
    // Row 2: QWERTY (Tab + 12 keys + \)
    {
      zOffset: -0.092,
      depth: 0.132,
      units: [1.55, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.1],
    },
    // Row 3: ASDF (Caps + 11 keys + Return)
    {
      zOffset: 0.061,
      depth: 0.132,
      units: [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.85],
    },
    // Row 4: ZXCV (Shift + 10 keys + Shift)
    {
      zOffset: 0.214,
      depth: 0.132,
      units: [2.32, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.33],
    },
    // Row 5: Bottom modifiers + Spacebar + inverted-T arrows
    {
      zOffset: 0.372,
      depth: 0.142,
      units: [1, 1, 1, 1.28, 5.1, 1.28, 1, 1, 1, 1],
      isBottom: true,
    },
  ];

  for (const row of rows) {
    const totalUnits = row.units.reduce((a, b) => a + b, 0);
    const totalGaps = (row.units.length - 1) * gap;
    const unitW = (wellW - totalGaps) / totalUnits;
    let cursorX = -wellW / 2;

    row.units.forEach((u, idx) => {
      const w = u * unitW;
      const centerX = cursorX + w / 2;
      const centerZ = wellCenterZ + row.zOffset;

      if (row.isBottom && idx === row.units.length - 2) {
        // Split Up / Down half-height arrow keys
        const halfD = (row.depth - 0.014) / 2;
        keys.push({
          x: centerX,
          z: centerZ - halfD / 2 - 0.007,
          w,
          d: halfD,
        });
        keys.push({
          x: centerX,
          z: centerZ + halfD / 2 + 0.007,
          w,
          d: halfD,
        });
      } else if (
        row.isBottom &&
        (idx === row.units.length - 3 || idx === row.units.length - 1)
      ) {
        // Left & Right half-height arrow keys aligned with bottom half
        const halfD = (row.depth - 0.014) / 2;
        keys.push({
          x: centerX,
          z: centerZ + halfD / 2 + 0.007,
          w,
          d: halfD,
        });
      } else {
        keys.push({
          x: centerX,
          z: centerZ,
          w,
          d: row.depth,
        });
      }

      cursorX += w + gap;
    });
  }

  return keys;
}

const KEY_LAYOUT = buildKeyLayout();

let cachedSpeakerTex: THREE.CanvasTexture | null = null;
function getSpeakerGrilleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedSpeakerTex) return cachedSpeakerTex;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(8, 8, 10, 0.72)";

  const cols = 10;
  const rows = 44;
  const padX = 14;
  const padY = 16;
  const stepX = (canvas.width - padX * 2) / (cols - 1);
  const stepY = (canvas.height - padY * 2) / (rows - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offset = r % 2 === 0 ? 0 : stepX * 0.45;
      const x = padX + c * stepX + offset;
      if (x > canvas.width - padX + 2) continue;
      const y = padY + r * stepY;
      ctx.beginPath();
      ctx.arc(x, y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedSpeakerTex = tex;
  return tex;
}

const SCREEN_W = 2.94;
const SCREEN_H = 1.72;
const SCREEN_ASPECT = SCREEN_W / SCREEN_H;

const SCREEN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SCREEN_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform vec3 uTint;
  varying vec2 vUv;

  void main() {
    // Aspect-preserving cover UV mapping prevents horizontal/vertical squishing (1 fast texture fetch)
    vec2 uv = vUv * uUvScale + uUvOffset;
    vec3 c = texture2D(uMap, uv, -0.5).rgb;
    gl_FragColor = vec4(c * uTint, 1.0);
    #include <colorspace_fragment>
  }
`;

let cachedSheenTex: THREE.CanvasTexture | null = null;
function getScreenSheenTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedSheenTex) return cachedSheenTex;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0.0, "rgba(255, 255, 255, 0.14)");
  grad.addColorStop(0.18, "rgba(255, 255, 255, 0.02)");
  grad.addColorStop(0.45, "rgba(255, 255, 255, 0.0)");
  grad.addColorStop(0.88, "rgba(255, 255, 255, 0.0)");
  grad.addColorStop(1.0, "rgba(255, 255, 255, 0.08)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedSheenTex = tex;
  return tex;
}

export function Laptop({
  project,
  projects,
  index,
  distRef,
  theme,
}: LaptopProps) {
  const { gl } = useThree();
  const outerRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);
  const hingeRef = useRef<THREE.Group>(null);
  const keysRef = useRef<THREE.InstancedMesh>(null);
  const screenMatRef = useRef<THREE.ShaderMaterial>(null);
  const camLedRef = useRef<THREE.MeshBasicMaterial>(null);

  const selectedSlug = useCarouselStore((s) => s.selectedSlug);
  const activeSlide = useCarouselStore((s) => s.activeSlide);
  const setActiveSlide = useCarouselStore((s) => s.setActiveSlide);
  const setMobileZoomOpen = useCarouselStore((s) => s.setMobileZoomOpen);
  const goTo = useCarouselStore((s) => s.goTo);
  const openProject = useCarouselStore((s) => s.openProject);
  const switchFocusedProject = useCarouselStore((s) => s.switchFocusedProject);
  const closeProject = useCarouselStore((s) => s.closeProject);
  const setCursor = useCarouselStore((s) => s.setCursor);
  const isDesktopViewport = useMediaQuery("(min-width: 1024px)");
  const isFocused = selectedSlug === project.slug;

  const isLight = theme === "light";

  // Machined aluminum palette: Anodized Silver in Light Mode, Space Black in Dark Mode
  const chassisColor = isLight ? "#cfd2d9" : "#25262b";
  const trackpadColor = isLight ? "#c6c9d1" : "#1f2025";
  const emblemColor = isLight ? "#9ca0ab" : "#3b3d45";
  const hingeColor = isLight ? "#202126" : "#101013";

  const rawTexture = useTexture(project.cover);
  const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());

  const { texture, uvScale, uvOffset } = useMemo(() => {
    const tex = rawTexture.clone();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAnisotropy);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;

    const img = tex.image as
      | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
      | undefined;
    const w = Math.max(256, img?.naturalWidth || img?.width || 1440);
    const h = Math.max(256, img?.naturalHeight || img?.height || 900);
    const imgAspect = w / h;

    let sx = 1;
    let sy = 1;
    let ox = 0;
    let oy = 0;

    if (imgAspect > SCREEN_ASPECT) {
      // Wider screenshot: center-crop horizontally so nothing squishes
      sx = SCREEN_ASPECT / imgAspect;
      ox = (1 - sx) * 0.5;
    } else if (imgAspect < SCREEN_ASPECT) {
      // Taller screenshot: top-anchor vertically so navbars/headers stay visible
      sy = imgAspect / SCREEN_ASPECT;
      oy = 1 - sy;
    }

    return {
      texture: tex,
      uvScale: new THREE.Vector2(sx, sy),
      uvOffset: new THREE.Vector2(ox, oy),
    };
  }, [rawTexture, maxAnisotropy]);

  const screenUniforms = useMemo(
    () => ({
      uMap: { value: texture },
      uUvScale: { value: uvScale },
      uUvOffset: { value: uvOffset },
      uTint: { value: ACTIVE_SCREEN.clone() },
    }),
    [texture, uvScale, uvOffset]
  );

  const speakerTexture = useMemo(() => getSpeakerGrilleTexture(), []);
  const sheenTexture = useMemo(() => getScreenSheenTexture(), []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  // Populate the single InstancedMesh for all 78 sculpted keys
  useEffect(() => {
    const mesh = keysRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();

    KEY_LAYOUT.forEach((k, i) => {
      dummy.position.set(k.x, 0.056, k.z);
      dummy.scale.set(k.w, 1, k.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const d = distRef.current[index] ?? 0;
    // Skip per-frame animation work for laptops hidden outside the carousel arc
    if (Math.abs(d) >= 1.6 && !isFocused) return;

    const isActive = Math.abs(d) < 0.5;
    const isSelected = selectedSlug !== null;
    let moving = false;

    if (hingeRef.current) {
      const targetAngle = isFocused ? 0 : isActive ? -0.08 : 0.96;
      if (Math.abs(hingeRef.current.rotation.x - targetAngle) > 0.001) {
        easing.damp(hingeRef.current.rotation, "x", targetAngle, 0.25, delta);
        moving = true;
      }
    }

    if (screenMatRef.current) {
      const uTint = screenMatRef.current.uniforms.uTint
        ?.value as THREE.Color | undefined;
      if (uTint) {
        const goalColor = isActive
          ? ACTIVE_SCREEN
          : isLight
            ? DIM_SCREEN_LIGHT
            : DIM_SCREEN_DARK;
        const colorDelta =
          Math.abs(uTint.r - goalColor.r) +
          Math.abs(uTint.g - goalColor.g) +
          Math.abs(uTint.b - goalColor.b);
        if (colorDelta > 0.004) {
          easing.dampC(uTint, goalColor, 0.25, delta);
          moving = true;
        }
      }
    }

    if (camLedRef.current) {
      const nextOpacity = isActive ? 0.9 : 0.15;
      if (camLedRef.current.opacity !== nextOpacity) {
        camLedRef.current.opacity = nextOpacity;
        moving = true;
      }
    }

    if (innerRef.current) {
      const targetRotY = isActive && !isSelected ? state.pointer.x * 0.1 : 0;
      const targetRotX = isFocused
        ? 0
        : 0.02 + (isActive && !isSelected ? -state.pointer.y * 0.02 : 0);

      if (Math.abs(innerRef.current.rotation.y - targetRotY) > 0.0008) {
        easing.damp(innerRef.current.rotation, "y", targetRotY, 0.25, delta);
        moving = true;
      }
      if (Math.abs(innerRef.current.rotation.x - targetRotX) > 0.0008) {
        easing.damp(innerRef.current.rotation, "x", targetRotX, 0.25, delta);
        moving = true;
      }
    }

    if (moving) state.invalidate();
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (selectedSlug !== null) return;
    const isActive = Math.abs(distRef.current[index] ?? 0) < 0.5;
    setCursor(isActive ? "view" : "link");
  };

  const handlePointerOut = () => {
    setCursor(
      useCarouselStore.getState().selectedSlug === null ? "scroll" : "default"
    );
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
      <group ref={innerRef} position={[0, -0.96, 0]} rotation={[0.1, 0, 0]}>
        {/* ==================== UNIBODY LOWER CHASSIS ==================== */}
        <RoundedBox args={[3.12, 0.094, 2.12]} radius={0.042} smoothness={2}>
          <meshStandardMaterial
            color={chassisColor}
            metalness={0.86}
            roughness={isLight ? 0.24 : 0.29}
          />
        </RoundedBox>

        {/* Front Recessed Thumb-Opening Scoop */}
        <mesh position={[0, 0.038, 1.052]}>
          <boxGeometry args={[0.46, 0.016, 0.022]} />
          <meshLambertMaterial color="#0b0b0e" />
        </mesh>

        {/* Black Anodized Recessed Keyboard Well */}
        <mesh position={[0, 0.0465, -0.22]}>
          <boxGeometry args={[2.24, 0.006, 0.96]} />
          <meshLambertMaterial color="#0f1013" />
        </mesh>

        {/* 78 Individual Sculpted ANSI Keys (Single Draw Call via InstancedMesh) */}
        <instancedMesh
          ref={keysRef}
          args={[undefined, undefined, KEY_LAYOUT.length]}
        >
          <boxGeometry args={[1, 0.014, 1]} />
          <meshLambertMaterial color="#15161b" />
        </instancedMesh>

        {/* Left & Right Micro-Perforated Speaker Grilles */}
        {speakerTexture && (
          <>
            <mesh
              position={[-1.31, 0.048, -0.22]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.25, 0.92]} />
              <meshBasicMaterial
                map={speakerTexture}
                transparent
                depthWrite={false}
              />
            </mesh>
            <mesh
              position={[1.31, 0.048, -0.22]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.25, 0.92]} />
              <meshBasicMaterial
                map={speakerTexture}
                transparent
                depthWrite={false}
              />
            </mesh>
          </>
        )}

        {/* Flush Force Touch Glass Trackpad */}
        <mesh position={[0, 0.0475, 0.58]}>
          <boxGeometry args={[1.04, 0.005, 0.65]} />
          <meshLambertMaterial color={trackpadColor} />
        </mesh>

        {/* ==================== ARTICULATED CLUTCH HINGE ==================== */}
        {/* Cylindrical black clutch barrel linking base & display lid */}
        <mesh position={[0, 0.052, -1.025]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.036, 0.036, 2.26, 12]} />
          <meshLambertMaterial color={hingeColor} />
        </mesh>

        {/* ==================== PRECISION DISPLAY LID ==================== */}
        <group
          ref={hingeRef}
          position={[0, 0.052, -1.025]}
          rotation={[-0.08, 0, 0]}
        >
          {/* Slim CNC Aluminum Lid Shell */}
          <RoundedBox
            args={[3.12, 1.94, 0.052]}
            radius={0.024}
            smoothness={2}
            position={[0, 0.98, 0]}
          >
            <meshStandardMaterial
              color={chassisColor}
              metalness={0.88}
              roughness={isLight ? 0.22 : 0.27}
            />
          </RoundedBox>

          {/* Subtle Polished Back Emblem (visible on rotating neighboring laptops) */}
          <mesh
            position={[0, 1.0, -0.027]}
            rotation={[0, Math.PI, Math.PI / 4]}
          >
            <planeGeometry args={[0.22, 0.22]} />
            <meshStandardMaterial
              color={emblemColor}
              metalness={0.96}
              roughness={0.12}
            />
          </mesh>

          {/* Edge-to-Edge Glossy Black Glass Bezel */}
          <mesh position={[0, 0.98, 0.0268]}>
            <planeGeometry args={[3.04, 1.86]} />
            <meshBasicMaterial color="#050507" />
          </mesh>

          {/* Crisp Retina Backlit Display Panel with Aspect-Preserving Cover UV + CAS Sharpening */}
          <mesh position={[0, 1.005, 0.0288]}>
            <planeGeometry args={[SCREEN_W, SCREEN_H]} />
            <shaderMaterial
              ref={screenMatRef}
              key={project.cover}
              vertexShader={SCREEN_VERTEX_SHADER}
              fragmentShader={SCREEN_FRAGMENT_SHADER}
              uniforms={screenUniforms}
              toneMapped={false}
            />
          </mesh>

          {/* Ultra-Subtle Edge-Only Anti-Reflective Glass Specular */}
          {sheenTexture && (
            <mesh position={[0, 1.005, 0.0302]}>
              <planeGeometry args={[SCREEN_W, SCREEN_H]} />
              <meshBasicMaterial
                map={sheenTexture}
                transparent
                opacity={isLight ? 0.04 : 0.025}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          )}

          {/* Interactive Virtual OS Directly Inside the 3D Laptop Screen When Zoomed In */}
          {isFocused && (
            <Html
              transform
              distanceFactor={1.2}
              position={[0, 1.005, 0.0308]}
              zIndexRange={[40, 0]}
              style={{
                width: "980px",
                height: "574px",
                pointerEvents: "auto",
              }}
            >
              <LaptopScreenOS
                key={project.slug}
                project={project}
                projectIndex={index}
                projects={projects}
                theme={theme}
                activeSlide={activeSlide}
                onSlideChange={setActiveSlide}
                mobileStageOnly={!isDesktopViewport}
                onOpenMobileZoom={() => setMobileZoomOpen(true)}
                onClose={closeProject}
                onSelectProject={(idx, slug) => {
                  switchFocusedProject(idx, slug);
                }}
              />
            </Html>
          )}

          {/* Top-Center Camera Notch Housing */}
          <mesh position={[0, 1.835, 0.0315]}>
            <planeGeometry args={[0.36, 0.062]} />
            <meshBasicMaterial color="#050507" />
          </mesh>

          {/* Microscopic Green Camera Indicator Dot */}
          <mesh position={[0.035, 1.838, 0.0325]}>
            <circleGeometry args={[0.0055, 8]} />
            <meshBasicMaterial
              ref={camLedRef}
              color="#22c55e"
              transparent
              opacity={0.9}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
