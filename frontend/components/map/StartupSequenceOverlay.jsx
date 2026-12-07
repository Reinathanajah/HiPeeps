"use client";

import { useRef, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useResponsiveBgFamily } from "@/hooks/useResponsiveBgFamily";
import { JudulMapPaintSplatters } from "@/components/shared/JudulMapPaintSplatters";
import { useStartupProgress } from "./startupSequence/useStartupProgress";
import { StartupBubblesCanvas } from "./startupSequence/StartupBubblesCanvas";

const INTRO_LAYOUT_BY_FAMILY = {
  mobile: {
    stackGap: "gap-6",
    titleWidth: "w-[min(74vw,290px)]",
    barSize: "w-[min(64vw,230px)] h-[5px]",
  },
  "mobile-landscape": {
    stackGap: "gap-4",
    titleWidth: "w-[min(44vw,250px)]",
    barSize: "w-[min(40vw,220px)] h-[5px]",
  },
  tablet: {
    stackGap: "gap-7",
    titleWidth: "w-[min(62vw,410px)]",
    barSize: "w-[min(50vw,310px)] h-[6px]",
  },
  half: {
    stackGap: "gap-7",
    titleWidth: "w-[min(50vw,420px)]",
    barSize: "w-[min(42vw,330px)] h-[6px]",
  },
  desktop: {
    stackGap: "gap-9",
    titleWidth: "w-[min(44vw,480px)]",
    barSize: "w-[min(36vw,380px)] h-[6px]",
  },
};

export function StartupSequenceOverlay({
  showStartup,
  authReady = false,
  mapEngineReady = false,
  isReady = false,
  onComplete,
}) {
  const barFillRef = useRef(null);
  const [titleFadeComplete, setTitleFadeComplete] = useState(false);
  const { minigameProfile } = useResponsiveBgFamily();
  const layout =
    INTRO_LAYOUT_BY_FAMILY[minigameProfile] || INTRO_LAYOUT_BY_FAMILY.desktop;

  useEffect(() => {
    if (!showStartup) {
      const id = requestAnimationFrame(() => setTitleFadeComplete(false));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [showStartup]);

  const { isDark, progressValRef } = useStartupProgress({
    showStartup,
    titleFadeComplete,
    authReady,
    mapEngineReady,
    isReady,
    onComplete,
    barFillRef,
  });

  return (
    <AnimatePresence>
      {showStartup && (
        <motion.div
          key="startup-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className={`fixed inset-0 z-[10000] flex flex-col items-center justify-center overflow-hidden select-none transition-colors duration-[1400ms] ease-in-out ${
            isDark ? "bg-black" : "bg-white"
          }`}
          style={{ willChange: "opacity, background-color" }}
        >
          {/* Lightweight Floating Multi-Color Bubbles Background */}
          <StartupBubblesCanvas
            isDark={isDark}
            profile={minigameProfile}
            active={showStartup}
          />

          <div
            className={`relative z-10 w-full flex flex-col items-center justify-center px-6 ${layout.stackGap}`}
          >
            {/* JudulMap + Static Organic Paint Splatters: Black/Magenta-Gold on White -> White/Gold-Blue on Black */}
            <motion.div
              key="startup-judul-map"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 2.15, ease: [0.22, 1, 0.36, 1] }}
              onAnimationComplete={() => setTitleFadeComplete(true)}
              className={`relative ${layout.titleWidth} aspect-[1024/572] pointer-events-none`}
            >
              {/* Static Magenta-Gold paint splatter for light phase */}
              <JudulMapPaintSplatters
                variant="light"
                className="absolute -inset-x-[13%] -inset-y-[16%] w-[126%] h-[132%] z-0 transition-opacity duration-[1400ms] ease-in-out"
                style={{ opacity: isDark ? 0 : 1 }}
              />
              {/* Static Gold-Blue paint splatter for dark phase */}
              <JudulMapPaintSplatters
                variant="dark"
                className="absolute -inset-x-[13%] -inset-y-[16%] w-[126%] h-[132%] z-0 transition-opacity duration-[1400ms] ease-in-out"
                style={{ opacity: isDark ? 1 : 0 }}
              />

              <img
                src="/JudulMap_black.png"
                alt="Hi Peeps"
                draggable={false}
                className="absolute inset-0 z-10 w-full h-full object-contain transition-opacity duration-[1400ms] ease-in-out"
                style={{ opacity: isDark ? 0 : 1 }}
              />
              <img
                src="/JudulMap.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 z-10 w-full h-full object-contain transition-opacity duration-[1400ms] ease-in-out"
                style={{ opacity: isDark ? 1 : 0 }}
              />
            </motion.div>

            {/* Simple Modern Gradient Progress Bar Directly Below Hi Peeps (Light: Magenta-Gold -> Dark: Gold-Blue, No %, No Grid, No Glow) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.25, ease: "easeOut" }}
              className={`relative ${layout.barSize} rounded-full overflow-hidden transition-colors duration-[1400ms] ease-in-out ${
                isDark ? "bg-white/15" : "bg-black/10"
              }`}
            >
              <div
                ref={(node) => {
                  barFillRef.current = node;
                  if (node) {
                    const ratio = Math.min(1, Math.max(0, progressValRef.current / 100));
                    node.style.transform = `scaleX(${ratio})`;
                  }
                }}
                className="absolute inset-0 w-full h-full rounded-full overflow-hidden"
                style={{
                  transformOrigin: "left",
                  willChange: "transform",
                }}
              >
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#d946ef] via-[#ec4899] to-[#f59e0b] transition-opacity duration-[1400ms] ease-in-out"
                  style={{ opacity: isDark ? 0 : 1 }}
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#ffd60a] via-[#38bdf8] to-[#2563eb] transition-opacity duration-[1400ms] ease-in-out"
                  style={{ opacity: isDark ? 1 : 0 }}
                />
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
