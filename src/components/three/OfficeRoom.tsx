"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import type { Theme } from "@/components/providers/ThemeProvider";

type OfficeRoomProps = {
  theme: Theme;
};

/* ============================================================================
   Procedural Realistic PBR Textures (cached once across mounts)
   ============================================================================ */

let cachedWalnutTex: THREE.CanvasTexture | null = null;
function getWalnutWoodTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedWalnutTex) return cachedWalnutTex;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#3f2a1e";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 220; i++) {
    const y = (i / 220) * 512;
    const h = 1.5 + (i % 5) * 0.9;
    const shade =
      i % 7 === 0
        ? "rgba(22, 13, 8, 0.36)"
        : i % 3 === 0
          ? "rgba(104, 70, 48, 0.24)"
          : "rgba(38, 24, 16, 0.28)";
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const wave =
        Math.sin(x * 0.012 + i * 0.35) * 4.5 +
        Math.cos(x * 0.025 + i * 0.12) * 2;
      ctx.lineTo(x, y + wave);
    }
    ctx.lineTo(512, y + h);
    ctx.lineTo(0, y + h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "rgba(18, 10, 6, 0.15)";
  for (let i = 0; i < 600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    ctx.fillRect(x, y, 12 + (i % 24), 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedWalnutTex = tex;
  return tex;
}

let cachedPlasterTex: THREE.CanvasTexture | null = null;
function getPlasterTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedPlasterTex) return cachedPlasterTex;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#cfc9bf";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 140; i++) {
    const x = (i * 131 + 29) % 512;
    const y = (i * 89 + 47) % 512;
    const r = 28 + (i % 55);
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const bright = i % 2 === 0;
    grad.addColorStop(
      0,
      bright ? "rgba(255, 252, 246, 0.09)" : "rgba(70, 66, 60, 0.06)"
    );
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  cachedPlasterTex = tex;
  return tex;
}

let cachedMoonTex: THREE.CanvasTexture | null = null;
function getMoonTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedMoonTex) return cachedMoonTex;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, "#eef2fa");
  baseGrad.addColorStop(0.5, "#f7f5ef");
  baseGrad.addColorStop(1, "#dde4f0");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Realistic lunar maria
  const maria: [number, number, number, number, number][] = [
    [165, 102, 58, 40, 0.28],
    [228, 92, 48, 36, 0.25],
    [262, 132, 54, 42, 0.22],
    [195, 148, 38, 28, 0.2],
    [322, 108, 44, 34, 0.24],
    [122, 132, 34, 24, 0.18],
    [360, 145, 36, 26, 0.2],
  ];
  for (const [cx, cy, rx, ry, alpha] of maria) {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(78, 86, 106, ${alpha})`);
    grad.addColorStop(0.7, `rgba(104, 114, 134, ${alpha * 0.55})`);
    grad.addColorStop(1, "rgba(104, 114, 134, 0)");
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 72; i++) {
    const x = (i * 79 + 31) % 512;
    const y = 24 + ((i * 43 + 17) % 208);
    const r = 2.5 + (i % 10) * 1.15;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x - 0.6, y - 0.6, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(92, 102, 122, 0.2)";
    ctx.beginPath();
    ctx.arc(x + 0.5, y + 0.5, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedMoonTex = tex;
  return tex;
}

let cachedGlowTex: THREE.CanvasTexture | null = null;
function getSoftRadialGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedGlowTex) return cachedGlowTex;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.24, "rgba(255, 255, 255, 0.58)");
  grad.addColorStop(0.55, "rgba(255, 255, 255, 0.16)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedGlowTex = tex;
  return tex;
}

let cachedBeamTex: THREE.CanvasTexture | null = null;
function getLightShaftTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedBeamTex) return cachedBeamTex;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const gradY = ctx.createLinearGradient(0, 0, 0, 256);
  gradY.addColorStop(0, "rgba(255, 255, 255, 0.65)");
  gradY.addColorStop(0.45, "rgba(255, 255, 255, 0.24)");
  gradY.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalCompositeOperation = "destination-in";
  const gradX = ctx.createLinearGradient(0, 0, 256, 0);
  gradX.addColorStop(0, "rgba(0,0,0,0)");
  gradX.addColorStop(0.22, "rgba(0,0,0,1)");
  gradX.addColorStop(0.78, "rgba(0,0,0,1)");
  gradX.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedBeamTex = tex;
  return tex;
}

let cachedCityWindowsTex: THREE.CanvasTexture | null = null;
function getCityWindowsTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedCityWindowsTex) return cachedCityWindowsTex;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 256);
  for (let row = 0; row < 22; row++) {
    for (let col = 0; col < 10; col++) {
      const hash = (row * 37 + col * 73 + 11) % 19;
      if (hash > 6) continue;
      ctx.fillStyle =
        hash % 3 === 0
          ? "rgba(255, 214, 150, 0.92)"
          : "rgba(255, 236, 200, 0.72)";
      ctx.fillRect(10 + col * 24, 10 + row * 11, 13, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedCityWindowsTex = tex;
  return tex;
}

/* ============================================================================
   Dynamic Day / Night Sky Shader (Starry Night <-> Golden Morning Sunrise)
   ============================================================================ */

const SKY_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform float uDay;
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float y = clamp(vUv.y, 0.0, 1.0);

    // Night palette: deep indigo zenith -> midnight blue -> misty twilight horizon
    vec3 nightTop = vec3(0.022, 0.036, 0.09);
    vec3 nightMid = vec3(0.055, 0.09, 0.185);
    vec3 nightHorizon = vec3(0.125, 0.155, 0.255);
    vec3 nightSky = mix(nightHorizon, nightMid, smoothstep(0.08, 0.54, y));
    nightSky = mix(nightSky, nightTop, smoothstep(0.5, 0.96, y));

    // Morning palette: crisp azure zenith -> soft sky blue -> warm golden sunrise horizon
    vec3 dayTop = vec3(0.26, 0.53, 0.84);
    vec3 dayMid = vec3(0.62, 0.80, 0.95);
    vec3 dayHorizon = vec3(1.0, 0.87, 0.71);
    vec3 daySky = mix(dayHorizon, dayMid, smoothstep(0.12, 0.56, y));
    daySky = mix(daySky, dayTop, smoothstep(0.52, 0.96, y));

    vec3 col = mix(nightSky, daySky, uDay);

    // Warm golden morning solar scatter behind the Sun
    float sunDist = length((vUv - vec2(0.42, 0.67)) * vec2(1.35, 1.0));
    col += vec3(1.0, 0.84, 0.56) * exp(-sunDist * 3.0) * 0.48 * uDay;

    // Cool silver-indigo moonlight atmospheric glow behind the Moon
    float moonDist = length((vUv - vec2(0.41, 0.67)) * vec2(1.35, 1.0));
    col += vec3(0.52, 0.70, 0.98) * exp(-moonDist * 3.6) * 0.28 * (1.0 - uDay);

    // Soft drifting cirrus clouds
    vec2 cloudUv = vec2(vUv.x * 3.2 + uTime * 0.008, vUv.y * 4.4);
    float c = fbm(cloudUv);
    float cloudMask = smoothstep(0.49, 0.78, c) * smoothstep(0.22, 0.56, y) * smoothstep(0.98, 0.68, y);
    vec3 nightCloud = vec3(0.16, 0.22, 0.35);
    vec3 dayCloud = vec3(1.0, 0.97, 0.92);
    col = mix(col, mix(nightCloud, dayCloud, uDay), cloudMask * mix(0.26, 0.52, uDay));

    // Twinkling night stars
    if (uDay < 0.92) {
      vec2 starGrid = vUv * vec2(92.0, 64.0);
      vec2 id = floor(starGrid);
      vec2 gv = fract(starGrid) - 0.5;
      float rnd = hash(id);
      if (rnd > 0.965 && y > 0.36) {
        float d = length(gv);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.6 + rnd * 3.0) + rnd * 62.0);
        float star = smoothstep(0.14, 0.01, d) * twinkle * smoothstep(0.36, 0.56, y);
        col += vec3(0.9, 0.95, 1.0) * star * (1.0 - uDay);
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SLAT_COUNT = 26;

const SKYLINE_TOWERS: { x: number; w: number; h: number; z: number }[] = [
  { x: -5.0, w: 0.75, h: 2.35, z: -8.8 },
  { x: -4.15, w: 0.65, h: 3.15, z: -9.2 },
  { x: -3.35, w: 0.85, h: 2.6, z: -8.9 },
  { x: -2.45, w: 0.7, h: 3.55, z: -9.4 },
  { x: -1.6, w: 0.8, h: 2.8, z: -9.0 },
  { x: -0.75, w: 0.68, h: 3.3, z: -9.3 },
  { x: 0.05, w: 0.82, h: 2.45, z: -8.8 },
  { x: 0.9, w: 0.72, h: 3.0, z: -9.1 },
];

export function OfficeRoom({ theme }: OfficeRoomProps) {
  const { gl } = useThree();
  const isLight = theme === "light";

  const dayMixRef = useRef(isLight ? 1 : 0);
  const [frameArtTex, setFrameArtTex] = useState<THREE.Texture | null>(null);
  const slatsRef = useRef<THREE.InstancedMesh>(null);
  const moonGroupRef = useRef<THREE.Group>(null);
  const moonMeshRef = useRef<THREE.Mesh>(null);
  const moonMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const moonGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunGroupRef = useRef<THREE.Group>(null);
  const sunMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunOuterGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const beam1MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const beam2MatRef = useRef<THREE.MeshBasicMaterial>(null);
  const coveLedMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampBulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const deskLampLightRef = useRef<THREE.PointLight>(null);
  const coveLightRef = useRef<THREE.PointLight>(null);
  const windowLightRef = useRef<THREE.DirectionalLight>(null);
  const sharedMatsRef = useRef<{
    sky: THREE.ShaderMaterial;
    plaster: THREE.MeshStandardMaterial;
    ceiling: THREE.MeshStandardMaterial;
    tower: THREE.MeshStandardMaterial;
    cityWin: THREE.MeshBasicMaterial;
  } | null>(null);

  const wallTintNight = useMemo(() => new THREE.Color("#2b2c32"), []);
  const wallTintDay = useMemo(() => new THREE.Color("#ebe6dc"), []);
  const ceilingNight = useMemo(() => new THREE.Color("#1a1b20"), []);
  const ceilingDay = useMemo(() => new THREE.Color("#f0ebe1"), []);
  const towerNight = useMemo(() => new THREE.Color("#0f1524"), []);
  const towerDay = useMemo(() => new THREE.Color("#9bb0c7"), []);
  const beamNightColor = useMemo(() => new THREE.Color("#8ab4f8"), []);
  const beamDayColor = useMemo(() => new THREE.Color("#ffdfaa"), []);
  const winLightNightColor = useMemo(() => new THREE.Color("#8cb6f5"), []);
  const winLightDayColor = useMemo(() => new THREE.Color("#ffebd0"), []);

  const walnutTex = useMemo(() => getWalnutWoodTexture(), []);
  const plasterTex = useMemo(() => getPlasterTexture(), []);
  const moonTex = useMemo(() => getMoonTexture(), []);
  const glowTex = useMemo(() => getSoftRadialGlowTexture(), []);
  const beamTex = useMemo(() => getLightShaftTexture(), []);
  const cityWinTex = useMemo(() => getCityWindowsTexture(), []);

  // Shared reactive materials so ALL walls/towers transition smoothly together
  const sharedPlasterMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: plasterTex ?? undefined,
        color: isLight ? "#ebe6dc" : "#2b2c32",
        roughness: 0.88,
        metalness: 0.02,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plasterTex]
  );

  const sharedCeilingMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isLight ? "#f0ebe1" : "#1a1b20",
        roughness: 0.92,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const sharedTowerMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isLight ? "#9bb0c7" : "#0f1524",
        roughness: 0.95,
        metalness: 0.05,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const sharedCityWinMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: cityWinTex ?? undefined,
        transparent: true,
        opacity: isLight ? 0 : 0.88,
        depthWrite: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cityWinTex]
  );

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uDay: { value: isLight ? 1 : 0 },
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        depthWrite: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const vaseGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.18, 0.22),
      new THREE.Vector2(0.12, 0.36),
      new THREE.Vector2(0.075, 0.44),
      new THREE.Vector2(0.085, 0.48),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const cupGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.075, 0),
      new THREE.Vector2(0.105, 0.05),
      new THREE.Vector2(0.112, 0.16),
      new THREE.Vector2(0.102, 0.165),
      new THREE.Vector2(0.092, 0.04),
      new THREE.Vector2(0.001, 0.03),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);

  useEffect(() => {
    sharedMatsRef.current = {
      sky: skyMaterial,
      plaster: sharedPlasterMat,
      ceiling: sharedCeilingMat,
      tower: sharedTowerMat,
      cityWin: sharedCityWinMat,
    };
    return () => {
      sharedMatsRef.current = null;
      skyMaterial.dispose();
      sharedPlasterMat.dispose();
      sharedCeilingMat.dispose();
      sharedTowerMat.dispose();
      sharedCityWinMat.dispose();
      vaseGeo.dispose();
      cupGeo.dispose();
    };
  }, [
    skyMaterial,
    sharedPlasterMat,
    sharedCeilingMat,
    sharedTowerMat,
    sharedCityWinMat,
    vaseGeo,
    cupGeo,
  ]);

  useEffect(() => {
    let active = true;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(16, gl.capabilities.getMaxAnisotropy());

    loader.load("/studio/wall-frame-1975.jpg", (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      loadedTex = tex;
      setFrameArtTex(tex);
    });

    return () => {
      active = false;
      loadedTex?.dispose();
    };
  }, [gl]);

  useEffect(() => {
    const mesh = slatsRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < SLAT_COUNT; i++) {
      const x = 1.05 + i * 0.165;
      dummy.position.set(x, 0.95, -4.1);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  // Smooth real-time Night (Moon) <-> Morning (Sun) ambience interpolation
  useFrame((state, delta) => {
    const targetDay = isLight ? 1 : 0;
    easing.damp(dayMixRef, "current", targetDay, 0.55, delta);
    const d = dayMixRef.current;
    const n = 1 - d;

    const mats = sharedMatsRef.current;
    if (mats) {
      mats.sky.uniforms.uDay.value = d;
      mats.sky.uniforms.uTime.value = state.clock.elapsedTime;
    }

    // Moon positioned cleanly in upper-left window pane above the laptop lid
    if (moonGroupRef.current) {
      moonGroupRef.current.position.set(-2.75, 3.18 - d * 2.3, -10.5);
      moonGroupRef.current.visible = n > 0.02;
    }
    if (moonMeshRef.current) {
      moonMeshRef.current.rotation.y = 0.4 + state.clock.elapsedTime * 0.015;
    }
    if (moonMatRef.current) {
      moonMatRef.current.opacity = THREE.MathUtils.smoothstep(n, 0.08, 0.9);
      moonMatRef.current.emissiveIntensity = 0.78 * n;
    }
    if (moonGlowMatRef.current) {
      moonGlowMatRef.current.opacity = 0.5 * n;
    }

    // Morning Sun rises smoothly into the exact same upper-left window vista
    if (sunGroupRef.current) {
      sunGroupRef.current.position.set(-2.55, 0.9 + d * 2.32, -10.5);
      sunGroupRef.current.visible = d > 0.02;
    }
    if (sunMatRef.current) {
      sunMatRef.current.opacity = THREE.MathUtils.smoothstep(d, 0.1, 0.9);
    }
    if (sunGlowMatRef.current) {
      sunGlowMatRef.current.opacity = 0.78 * d;
    }
    if (sunOuterGlowMatRef.current) {
      sunOuterGlowMatRef.current.opacity = 0.4 * d;
    }

    // Volumetric window shafts
    if (beam1MatRef.current) {
      beam1MatRef.current.color.lerpColors(beamNightColor, beamDayColor, d);
      beam1MatRef.current.opacity = THREE.MathUtils.lerp(0.06, 0.17, d);
    }
    if (beam2MatRef.current) {
      beam2MatRef.current.color.lerpColors(beamNightColor, beamDayColor, d);
      beam2MatRef.current.opacity = THREE.MathUtils.lerp(0.045, 0.12, d);
    }

    // Interior night accent lights (warm cove LED + desk lamp)
    if (coveLedMatRef.current) {
      coveLedMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(2.5, 0.22, d);
    }
    if (lampBulbMatRef.current) {
      lampBulbMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(3.4, 0.25, d);
    }
    if (deskLampLightRef.current) {
      deskLampLightRef.current.intensity = THREE.MathUtils.lerp(4.6, 0.35, d);
    }
    if (coveLightRef.current) {
      coveLightRef.current.intensity = THREE.MathUtils.lerp(2.6, 0.3, d);
    }

    // Directional Sun / Moon light streaming through the window
    if (windowLightRef.current) {
      windowLightRef.current.color.lerpColors(
        winLightNightColor,
        winLightDayColor,
        d
      );
      windowLightRef.current.intensity = THREE.MathUtils.lerp(0.9, 2.45, d);
    }

    // Smoothly transition shared architectural materials
    if (mats) {
      mats.plaster.color.lerpColors(wallTintNight, wallTintDay, d);
      mats.ceiling.color.lerpColors(ceilingNight, ceilingDay, d);
      mats.tower.color.lerpColors(towerNight, towerDay, d);
      mats.cityWin.opacity = THREE.MathUtils.smoothstep(n, 0.2, 0.95) * 0.88;
    }
  });

  return (
    <group name="executive-office-room">
      {/* ==================== EXTERIOR SKY, MOON, SUN & SKYLINE ==================== */}
      <mesh position={[-1.4, 1.35, -12.5]} material={skyMaterial}>
        <planeGeometry args={[19, 13]} />
      </mesh>

      {/* Realistic Textured 3D Moon + Lunar Halo (Night Mode) */}
      <group ref={moonGroupRef} position={[-2.75, 3.18, -10.5]}>
        <mesh ref={moonMeshRef}>
          <sphereGeometry args={[0.76, 36, 36]} />
          <meshStandardMaterial
            ref={moonMatRef}
            map={moonTex ?? undefined}
            color="#f2f6ff"
            emissive="#cce0ff"
            emissiveMap={moonTex ?? undefined}
            emissiveIntensity={0.78}
            roughness={0.82}
            transparent
          />
        </mesh>
        {glowTex && (
          <mesh position={[0, 0, -0.05]}>
            <planeGeometry args={[4.0, 4.0]} />
            <meshBasicMaterial
              ref={moonGlowMatRef}
              map={glowTex}
              color="#9bc0ff"
              transparent
              opacity={0.5}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>

      {/* Radiant Morning Sun + Atmospheric Solar Corona (Light Mode) */}
      <group ref={sunGroupRef} position={[-2.55, 3.22, -10.5]}>
        <mesh>
          <sphereGeometry args={[0.68, 32, 32]} />
          <meshBasicMaterial
            ref={sunMatRef}
            color="#fffaf0"
            transparent
            toneMapped={false}
          />
        </mesh>
        {glowTex && (
          <>
            <mesh position={[0, 0, -0.04]}>
              <planeGeometry args={[3.4, 3.4]} />
              <meshBasicMaterial
                ref={sunGlowMatRef}
                map={glowTex}
                color="#ffe099"
                transparent
                opacity={0.78}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0, -0.08]}>
              <planeGeometry args={[7.2, 7.2]} />
              <meshBasicMaterial
                ref={sunOuterGlowMatRef}
                map={glowTex}
                color="#ffc973"
                transparent
                opacity={0.4}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </>
        )}
      </group>

      {/* Distant Architectural City Skyline Silhouette outside the Window */}
      <group position={[0, -1.7, 0]}>
        {SKYLINE_TOWERS.map((tower, idx) => (
          <group key={idx} position={[tower.x, tower.h / 2, tower.z]}>
            <mesh material={sharedTowerMat}>
              <boxGeometry args={[tower.w, tower.h, 0.5]} />
            </mesh>
            {cityWinTex && (
              <mesh position={[0, 0, 0.26]} material={sharedCityWinMat}>
                <planeGeometry args={[tower.w * 0.88, tower.h * 0.9]} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Directional Sun / Moon Light streaming through the Window */}
      <directionalLight
        ref={windowLightRef}
        position={[-4.5, 4.6, -5.5]}
        intensity={isLight ? 2.45 : 0.9}
        color={isLight ? "#ffebd0" : "#8cb6f5"}
      />

      {/* ==================== ARCHITECTURAL ROOM SHELL (z = -4.2) ==================== */}
      {/* Top Header Wall above Window */}
      <mesh position={[-1.6, 3.9, -4.2]} material={sharedPlasterMat}>
        <boxGeometry args={[6.4, 1.3, 0.34]} />
      </mesh>
      {/* Left Wall Pillar */}
      <mesh position={[-5.1, 1.0, -4.2]} material={sharedPlasterMat}>
        <boxGeometry args={[1.6, 7.2, 0.34]} />
      </mesh>
      {/* Lower Wall Apron below Window Sill */}
      <mesh position={[-1.6, -2.15, -4.2]} material={sharedPlasterMat}>
        <boxGeometry args={[6.4, 1.5, 0.34]} />
      </mesh>
      {/* Right Feature Wall Backing (dark acoustic felt behind walnut slats) */}
      <mesh position={[3.35, 1.0, -4.22]}>
        <boxGeometry args={[5.1, 7.2, 0.24]} />
        <meshStandardMaterial color="#18171a" roughness={0.94} />
      </mesh>

      {/* 26 Precision Vertical Walnut Acoustic Wood Slats (1 draw call) */}
      <instancedMesh
        ref={slatsRef}
        args={[undefined, undefined, SLAT_COUNT]}
      >
        <boxGeometry args={[0.095, 6.8, 0.12]} />
        <meshStandardMaterial
          map={walnutTex ?? undefined}
          color="#734f39"
          roughness={0.54}
          metalness={0.05}
        />
      </instancedMesh>

      {/* Architectural Hidden Vertical Linear LED Cove Strip */}
      <mesh position={[0.92, 1.0, -4.08]}>
        <boxGeometry args={[0.032, 6.4, 0.032]} />
        <meshStandardMaterial
          ref={coveLedMatRef}
          color="#ffe6bd"
          emissive="#ffb86c"
          emissiveIntensity={isLight ? 0.22 : 2.5}
          toneMapped={false}
        />
      </mesh>
      <pointLight
        ref={coveLightRef}
        position={[1.35, 1.65, -3.4]}
        color="#ffc47a"
        intensity={isLight ? 0.3 : 2.6}
        distance={7.5}
        decay={2}
      />

      {/* Ceiling Soffit & Side Return Walls */}
      <mesh
        position={[0, 4.4, -1.5]}
        rotation={[Math.PI / 2, 0, 0]}
        material={sharedCeilingMat}
      >
        <planeGeometry args={[14, 7]} />
      </mesh>
      <mesh
        position={[5.6, 1.0, -1.5]}
        rotation={[0, -Math.PI / 2, 0]}
        material={sharedPlasterMat}
      >
        <planeGeometry args={[7, 7.2]} />
      </mesh>
      <mesh
        position={[-5.6, 1.0, -1.5]}
        rotation={[0, Math.PI / 2, 0]}
        material={sharedPlasterMat}
      >
        <planeGeometry args={[7, 7.2]} />
      </mesh>

      {/* ==================== PANORAMIC BLACK STEEL WINDOW MULLIONS ==================== */}
      <group position={[0, 0, -4.16]}>
        {/* Outer Frame Perimeter */}
        <mesh position={[-1.65, 3.24, 0]}>
          <boxGeometry args={[5.35, 0.1, 0.26]} />
          <meshStandardMaterial color="#151619" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[-1.65, -1.42, 0]}>
          <boxGeometry args={[5.35, 0.14, 0.38]} />
          <meshStandardMaterial color="#1a1b1f" metalness={0.5} roughness={0.42} />
        </mesh>
        <mesh position={[-4.28, 0.92, 0]}>
          <boxGeometry args={[0.1, 4.74, 0.26]} />
          <meshStandardMaterial color="#151619" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0.92, 0.92, 0]}>
          <boxGeometry args={[0.12, 4.74, 0.26]} />
          <meshStandardMaterial color="#151619" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* Inner Architectural Grid Mullions (framed cleanly around Moon/Sun) */}
        <mesh position={[-0.7, 0.92, 0]}>
          <boxGeometry args={[0.06, 4.68, 0.18]} />
          <meshStandardMaterial color="#151619" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[-1.65, 0.45, 0]}>
          <boxGeometry args={[5.2, 0.055, 0.16]} />
          <meshStandardMaterial color="#151619" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* Subtle Reflective Architectural Window Glass */}
        <mesh position={[-1.65, 0.92, 0.02]}>
          <planeGeometry args={[5.15, 4.6]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.04}
            roughness={0.06}
            metalness={0.15}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Volumetric Diagonal Window Light Shafts */}
      {beamTex && (
        <group position={[-1.5, 1.55, -3.1]} rotation={[0.14, 0.28, -0.44]}>
          <mesh position={[-0.65, -0.25, 0]}>
            <planeGeometry args={[2.3, 5.4]} />
            <meshBasicMaterial
              ref={beam1MatRef}
              map={beamTex}
              color={isLight ? "#ffdfaa" : "#8ab4f8"}
              transparent
              opacity={isLight ? 0.17 : 0.06}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[1.15, -0.4, 0.35]}>
            <planeGeometry args={[1.7, 4.8]} />
            <meshBasicMaterial
              ref={beam2MatRef}
              map={beamTex}
              color={isLight ? "#ffdfaa" : "#8ab4f8"}
              transparent
              opacity={isLight ? 0.12 : 0.045}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* ==================== ARCHITECTURAL WALL SHELF & DECOR ==================== */}
      <group position={[2.6, 0.56, -3.72]}>
        <RoundedBox args={[2.1, 0.085, 0.56]} radius={0.02} smoothness={3}>
          <meshStandardMaterial
            map={walnutTex ?? undefined}
            color="#62422e"
            roughness={0.48}
            metalness={0.06}
          />
        </RoundedBox>

        <mesh geometry={vaseGeo} position={[0.48, 0.04, 0.02]}>
          <meshStandardMaterial
            color="#ddd8cd"
            roughness={0.78}
            metalness={0.04}
          />
        </mesh>

        <RoundedBox
          args={[0.52, 0.075, 0.36]}
          radius={0.01}
          smoothness={2}
          position={[-0.42, 0.08, 0.03]}
          rotation={[0, 0.08, 0]}
        >
          <meshStandardMaterial color="#27272c" roughness={0.85} />
        </RoundedBox>
        <RoundedBox
          args={[0.46, 0.065, 0.32]}
          radius={0.01}
          smoothness={2}
          position={[-0.4, 0.15, 0.02]}
          rotation={[0, -0.05, 0]}
        >
          <meshStandardMaterial color="#bfb4a2" roughness={0.82} />
        </RoundedBox>
        <RoundedBox
          args={[0.38, 0.055, 0.28]}
          radius={0.01}
          smoothness={2}
          position={[-0.41, 0.21, 0.01]}
          rotation={[0, 0.12, 0]}
        >
          <meshStandardMaterial color="#4b535e" roughness={0.84} />
        </RoundedBox>
      </group>

      {/* Framed 1:1 Gallery Print above Shelf (The 1975 — Matty Healy) */}
      <group position={[2.6, 1.88, -3.96]}>
        {/* Matte Black Square Gallery Frame */}
        <RoundedBox args={[1.46, 1.46, 0.06]} radius={0.015} smoothness={2}>
          <meshStandardMaterial color="#141417" roughness={0.38} metalness={0.42} />
        </RoundedBox>
        {/* Crisp Off-White Gallery Mat Border */}
        <mesh position={[0, 0, 0.0315]}>
          <planeGeometry args={[1.34, 1.34]} />
          <meshStandardMaterial color="#ece8df" roughness={0.92} />
        </mesh>
        {/* 1:1 Square Artwork Print (exact square aspect ratio, zero crop/distortion) */}
        <mesh position={[0, 0, 0.034]}>
          <planeGeometry args={[1.22, 1.22]} />
          <meshStandardMaterial
            key={frameArtTex ? "art-loaded" : "art-loading"}
            map={frameArtTex ?? undefined}
            color={frameArtTex ? "#ffffff" : "#d8d4cc"}
            emissive={frameArtTex ? "#ffffff" : "#000000"}
            emissiveMap={frameArtTex ?? undefined}
            emissiveIntensity={isLight ? 0.06 : 0.2}
            roughness={0.62}
            metalness={0.02}
          />
        </mesh>
        {/* Subtle Protective Frame Glass Glaze */}
        <mesh position={[0, 0, 0.0365]}>
          <planeGeometry args={[1.34, 1.34]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.04}
            roughness={0.08}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* ==================== EXECUTIVE WALNUT DESK FOREGROUND ==================== */}
      <group position={[0, -1.12, -0.25]}>
        {/* Main Machined Walnut Executive Desk Slab */}
        <RoundedBox args={[9.2, 0.12, 3.2]} radius={0.03} smoothness={4}>
          <meshStandardMaterial
            map={walnutTex ?? undefined}
            color="#5f402c"
            roughness={0.42}
            metalness={0.06}
          />
        </RoundedBox>

        {/* Matte Black Steel Desk Apron */}
        <mesh position={[0, -0.1, -0.1]}>
          <boxGeometry args={[8.4, 0.09, 2.5]} />
          <meshStandardMaterial color="#141418" metalness={0.7} roughness={0.4} />
        </mesh>

        {/* Stitched Matte Charcoal Leather Desk Pad directly beneath Laptop */}
        <RoundedBox
          args={[4.1, 0.016, 2.05]}
          radius={0.008}
          smoothness={2}
          position={[0, 0.066, 0.08]}
        >
          <meshStandardMaterial
            color="#1b1c20"
            roughness={0.78}
            metalness={0.08}
          />
        </RoundedBox>

        {/* Minimalist Brushed Brass & Obsidian Architectural Desk Lamp (Right) */}
        <group position={[2.68, 0.06, -0.68]} rotation={[0, -0.48, 0]}>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.28, 0.3, 0.05, 32]} />
            <meshStandardMaterial color="#17171b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[-0.08, 0.62, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 1.2, 16]} />
            <meshStandardMaterial color="#c7a05e" metalness={0.9} roughness={0.24} />
          </mesh>
          <mesh position={[0.14, 1.2, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, 0.46, 16]} />
            <meshStandardMaterial color="#c7a05e" metalness={0.9} roughness={0.24} />
          </mesh>
          <mesh position={[0.32, 1.12, 0]} rotation={[0, 0, 0.14]}>
            <cylinderGeometry args={[0.08, 0.28, 0.2, 28, 1, true]} />
            <meshStandardMaterial
              color="#19191e"
              metalness={0.6}
              roughness={0.38}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0.33, 1.07, 0]}>
            <sphereGeometry args={[0.075, 20, 20]} />
            <meshStandardMaterial
              ref={lampBulbMatRef}
              color="#fff1d6"
              emissive="#ffba66"
              emissiveIntensity={isLight ? 0.25 : 3.4}
              toneMapped={false}
            />
          </mesh>
          <pointLight
            ref={deskLampLightRef}
            position={[0.35, 0.92, 0.1]}
            color="#ffbe73"
            intensity={isLight ? 0.35 : 4.6}
            distance={6.8}
            decay={2}
          />
        </group>

        {/* Minimalist Linen Notebook & Ceramic Espresso Cup (Left) */}
        <group position={[-2.62, 0.06, -0.45]}>
          <RoundedBox
            args={[0.68, 0.045, 0.92]}
            radius={0.01}
            smoothness={2}
            position={[0.12, 0.024, 0.18]}
            rotation={[0, 0.24, 0]}
          >
            <meshStandardMaterial color="#2a2a31" roughness={0.84} />
          </RoundedBox>
          <mesh
            position={[0.16, 0.056, 0.16]}
            rotation={[0, 0.34, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.012, 0.012, 0.52, 12]} />
            <meshStandardMaterial color="#c7a05e" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[-0.36, 0.012, -0.26]}>
            <cylinderGeometry args={[0.17, 0.14, 0.022, 24]} />
            <meshStandardMaterial color="#d8d3c9" roughness={0.62} />
          </mesh>
          <mesh geometry={cupGeo} position={[-0.36, 0.02, -0.26]}>
            <meshStandardMaterial color="#e6e1d7" roughness={0.55} />
          </mesh>
          <mesh position={[-0.36, 0.155, -0.26]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.095, 20]} />
            <meshStandardMaterial color="#21140d" roughness={0.18} metalness={0.1} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
