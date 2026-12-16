"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function CustomCursor() {
  const pathname = usePathname();
  const isAdminRoute =
    (pathname?.startsWith("/admin") || pathname?.startsWith("/reserve")) ?? false;
  const isFinePointer = useMediaQuery("(pointer: fine)");
  const { theme } = useTheme();
  const isLight = theme === "light";
  const cursor = useCarouselStore((s) => s.cursor);
  const accent = useCarouselStore((s) => s.activeAccent);
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const visibleRef = useRef(false);

  const enabled = isFinePointer && !isAdminRoute;

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const ringX = useSpring(mouseX, { stiffness: 680, damping: 38, mass: 0.35 });
  const ringY = useSpring(mouseY, { stiffness: 680, damping: 38, mass: 0.35 });

  useEffect(() => {
    document.documentElement.classList.toggle("custom-cursor-active", enabled);
    return () => {
      document.documentElement.classList.remove("custom-cursor-active");
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    const handleMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      if (!visibleRef.current) {
        visibleRef.current = true;
        setVisible(true);
      }
    };

    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);
    const handleLeave = () => {
      visibleRef.current = false;
      setVisible(false);
      setPressed(false);
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("mousedown", handleDown);
    window.addEventListener("mouseup", handleUp);
    document.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleDown);
      window.removeEventListener("mouseup", handleUp);
      document.removeEventListener("mouseleave", handleLeave);
    };
  }, [enabled, mouseX, mouseY]);

  if (!enabled || !visible) return null;

  const ringScale =
    (cursor === "view" || cursor === "link"
      ? 1.25
      : cursor === "scroll"
        ? 1.1
        : 0.96) * (pressed ? 0.86 : 1);

  return (
    <>
      {/* Layer 1: Zero-lag precision pointer dot (transform-only, zero layout thrash) */}
      <motion.div
        aria-hidden="true"
        className={`fixed top-0 left-0 h-1.5 w-1.5 pointer-events-none z-[72] rounded-full will-change-transform ${
          isLight
            ? "bg-fg shadow-[0_0_0_1px_rgba(255,255,255,0.75)]"
            : "bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
        }`}
        style={{
          x: mouseX,
          y: mouseY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          scale: pressed ? 0.8 : 1,
          backgroundColor:
            cursor === "view" || cursor === "link"
              ? accent
              : isLight
                ? "#111115"
                : "#f5f5f7",
        }}
        transition={{ duration: 0.12 }}
      />

      {/* Layer 2: Snappy trailing ring + contextual compact pill */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 pointer-events-none z-[70] will-change-transform"
        style={{
          x: ringX,
          y: ringY,
        }}
      >
        <motion.div
          className="h-7 w-7 rounded-full border will-change-transform"
          style={{
            translateX: "-50%",
            translateY: "-50%",
          }}
          animate={{
            scale: ringScale,
            borderColor:
              cursor === "link" || cursor === "view"
                ? accent
                : cursor === "scroll"
                  ? isLight
                    ? "rgba(17, 17, 21, 0.55)"
                    : "rgba(255, 255, 255, 0.45)"
                  : isLight
                    ? "rgba(17, 17, 21, 0.35)"
                    : "rgba(255, 255, 255, 0.3)",
            backgroundColor:
              cursor === "link" || cursor === "view"
                ? `${accent}1f`
                : "rgba(0, 0, 0, 0)",
          }}
          transition={{ type: "spring", stiffness: 520, damping: 32 }}
        />

        <AnimatePresence mode="wait">
          {cursor === "view" && (
            <motion.div
              key="cursor-view-pill"
              initial={{ opacity: 0, scale: 0.85, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 4 }}
              transition={{ duration: 0.14 }}
              style={{ backgroundColor: accent }}
              className="absolute left-5 top-5 flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-white shadow-lg whitespace-nowrap"
            >
              <span>Open</span>
              <span>↗</span>
            </motion.div>
          )}

          {cursor === "scroll" && (
            <motion.div
              key="cursor-scroll-pill"
              initial={{ opacity: 0, scale: 0.85, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 4 }}
              transition={{ duration: 0.14 }}
              className="absolute left-5 top-5 flex items-center gap-1 rounded-full border border-line bg-surface/95 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-fg/90 shadow-lg whitespace-nowrap"
            >
              <span>↕</span>
              <span>Scroll</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
}
