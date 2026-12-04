"use client";

import { useProgress } from "@react-three/drei";

export function Loader() {
  const { active, progress } = useProgress();

  if (!active && progress >= 100) return null;

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-bg/80 backdrop-blur-sm transition-opacity duration-500 ${
        progress >= 100 && !active ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-3">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-fg">
          LOADING {Math.round(progress)}%
        </span>
        <div className="h-[2px] w-36 overflow-hidden rounded-full bg-line">
          <div
            className="h-full bg-accent transition-all duration-200"
            style={{ width: `${Math.min(100, Math.round(progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
