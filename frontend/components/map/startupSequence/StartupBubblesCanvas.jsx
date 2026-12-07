"use client";

import { useEffect, useRef } from "react";

// Rich paired bubble palettes: diverse yet cohesive per theme
// Each entry pairs [colorA, colorB, colorC] for Light (Magenta-Gold) and Dark (Gold-Blue)
const BUBBLE_PALETTES = [
  {
    light: [[236, 72, 153], [244, 114, 182], [251, 191, 36]],  // Hot Magenta -> Soft Pink -> Bright Gold
    dark: [[255, 214, 10], [251, 191, 36], [56, 189, 248]],    // Kalceria Gold -> Warm Gold -> Electric Sky
  },
  {
    light: [[217, 70, 239], [236, 72, 153], [251, 113, 133]],  // Vivid Orchid -> Magenta -> Rose Coral
    dark: [[34, 211, 238], [56, 189, 248], [37, 99, 235]],     // Electric Cyan -> Sky -> Cobalt Blue
  },
  {
    light: [[245, 158, 11], [250, 204, 21], [251, 146, 60]],   // Amber Gold -> Luminous Gold -> Tangerine
    dark: [[253, 224, 71], [255, 214, 10], [245, 158, 11]],    // Bright Gold -> Kalceria Gold -> Amber
  },
  {
    light: [[219, 39, 119], [232, 121, 249], [245, 158, 11]],  // Deep Berry -> Fuchsia -> Amber Gold
    dark: [[56, 189, 248], [59, 130, 246], [79, 70, 229]],     // Sky Blue -> Azure -> Deep Indigo
  },
  {
    light: [[244, 63, 94], [236, 72, 153], [250, 204, 21]],    // Crimson Rose -> Magenta -> Sun Gold
    dark: [[45, 212, 191], [56, 189, 248], [255, 214, 10]],    // Mint Turquoise -> Sky -> Kalceria Gold
  },
  {
    light: [[192, 38, 211], [244, 114, 182], [253, 224, 71]],  // Orchid -> Rose Pink -> Lemon Gold
    dark: [[103, 232, 249], [37, 99, 235], [251, 191, 36]],    // Ice Cyan -> Royal Blue -> Warm Gold
  },
];

// Responsive calibration across all 5 Kalceria device families (-25% cleaner density)
const FAMILY_CONFIGS = {
  mobile: {
    count: 9,
    rMin: 6,
    rMax: 22,
    riseSpeedMin: 16,
    riseSpeedMax: 34,
    swayAmp: 12,
    safeRx: 0.34,
    safeRy: 0.24,
  },
  "mobile-landscape": {
    count: 8,
    rMin: 5,
    rMax: 18,
    riseSpeedMin: 14,
    riseSpeedMax: 28,
    swayAmp: 10,
    safeRx: 0.28,
    safeRy: 0.34,
  },
  tablet: {
    count: 12,
    rMin: 7,
    rMax: 28,
    riseSpeedMin: 18,
    riseSpeedMax: 38,
    swayAmp: 16,
    safeRx: 0.31,
    safeRy: 0.24,
  },
  half: {
    count: 13,
    rMin: 8,
    rMax: 30,
    riseSpeedMin: 18,
    riseSpeedMax: 40,
    swayAmp: 18,
    safeRx: 0.29,
    safeRy: 0.25,
  },
  desktop: {
    count: 15,
    rMin: 9,
    rMax: 36,
    riseSpeedMin: 20,
    riseSpeedMax: 44,
    swayAmp: 22,
    safeRx: 0.27,
    safeRy: 0.26,
  },
};

// Balanced peripheral zones (ordered around the viewport so spawns never clump)
const PERIPHERAL_ZONES = [
  { xMin: 0.04, xMax: 0.26, yMin: 0.14, yMax: 0.42 }, // Upper-left
  { xMin: 0.74, xMax: 0.96, yMin: 0.14, yMax: 0.42 }, // Upper-right
  { xMin: 0.04, xMax: 0.24, yMin: 0.46, yMax: 0.74 }, // Mid-left
  { xMin: 0.76, xMax: 0.96, yMin: 0.46, yMax: 0.74 }, // Mid-right
  { xMin: 0.08, xMax: 0.36, yMin: 0.74, yMax: 0.96 }, // Lower-left
  { xMin: 0.64, xMax: 0.92, yMin: 0.74, yMax: 0.96 }, // Lower-right
  { xMin: 0.28, xMax: 0.72, yMin: 0.06, yMax: 0.22 }, // Top arch
  { xMin: 0.28, xMax: 0.72, yMin: 0.80, yMax: 0.96 }, // Bottom arch
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutBack(t) {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function mixRgb(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

/**
 * Lightweight HTML5 Canvas rendering floating, playful multi-color bubbles
 * for the Map Intro:
 * - Buoyant upward drift with gentle organic sway and crisp pop-in / pop-out
 * - Mix of gradient-filled glossy bubbles, crisp translucent rim bubbles, and micro accent dots
 * - Dynamic TTL + balanced peripheral spawning avoiding the central HI PEEPS title
 * - Smooth 1400ms color transition (Light: Magenta-Gold -> Dark: Gold-Blue)
 * - Responsive across all 5 Kalceria device families with zero glow overhead
 */
export function StartupBubblesCanvas({
  isDark = false,
  profile = "desktop",
  active = true,
}) {
  const canvasRef = useRef(null);
  const isDarkRef = useRef(isDark);
  const profileRef = useRef(profile);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    if (!active) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let rafId = null;
    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 720;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("orientationchange", resizeCanvas);

    const bubbles = [];
    let zoneCursor = Math.floor(Math.random() * PERIPHERAL_ZONES.length);
    let paletteCursor = Math.floor(Math.random() * BUBBLE_PALETTES.length);

    const getConfig = () => FAMILY_CONFIGS[profileRef.current] || FAMILY_CONFIGS.desktop;

    const spawnBubble = (now, options = {}) => {
      const { isFirstWave = false, staggerDelayMs = 0 } = options;
      const cfg = getConfig();
      const zoneIdx = zoneCursor;
      zoneCursor = (zoneCursor + 1) % PERIPHERAL_ZONES.length;
      const zone = PERIPHERAL_ZONES[zoneIdx];

      // Pick normalized position in the peripheral zone, nudging outside center safe ellipse if needed
      let nx = zone.xMin + Math.random() * (zone.xMax - zone.xMin);
      let ny = zone.yMin + Math.random() * (zone.yMax - zone.yMin);
      const dxC = (nx - 0.5) / cfg.safeRx;
      const dyC = (ny - 0.5) / cfg.safeRy;
      const distSq = dxC * dxC + dyC * dyC;
      if (distSq < 1.0) {
        const angle = Math.atan2(dyC || 0.5, dxC || 0.5);
        nx = clamp01(0.5 + Math.cos(angle) * cfg.safeRx * 1.15);
        ny = clamp01(0.5 + Math.sin(angle) * cfg.safeRy * 1.15);
      }

      // Varied bubble tiers: 55% lush gradient bubble, 25% airy ringed bubble, 20% crisp micro dot
      const styleRoll = Math.random();
      let style = "gradient";
      let sizeRatio = 0.42 + Math.random() * 0.58;
      if (styleRoll > 0.80) {
        style = "micro";
        sizeRatio = Math.random() * 0.28;
      } else if (styleRoll > 0.55) {
        style = "ring";
        sizeRatio = 0.35 + Math.random() * 0.55;
      }

      const radius = lerp(cfg.rMin, cfg.rMax, sizeRatio);
      // First-wave bubbles enjoy a longer, more deliberate fade-in & lifespan so the intro feels atmospheric
      const ttlMs = isFirstWave
        ? 3000 + Math.random() * 1700
        : 2100 + Math.random() * 1700;
      const enterFrac = isFirstWave ? 0.38 : 0.16;
      const paletteIdx = paletteCursor;
      paletteCursor = (paletteCursor + 1) % BUBBLE_PALETTES.length;

      bubbles.push({
        nx,
        ny,
        radius,
        style,
        paletteIdx,
        bornAt: now + staggerDelayMs,
        ttlMs,
        enterFrac,
        riseSpeed: lerp(cfg.riseSpeedMin, cfg.riseSpeedMax, Math.random()),
        swayAmp: cfg.swayAmp * (0.45 + Math.random() * 0.75),
        swayFreq: 1.1 + Math.random() * 1.1,
        swayPhase: Math.random() * Math.PI * 2,
        gradAngle: -Math.PI * 0.25 + (Math.random() - 0.5) * 0.9,
        baseAlpha: style === "micro" ? 0.78 + Math.random() * 0.18 : 0.70 + Math.random() * 0.22,
      });
    };

    const startTime = performance.now();
    let lastTime = startTime;
    let themeMix = isDarkRef.current ? 1 : 0;

    // Seed first-wave bubbles starting cleanly from 0 opacity with gradual staggered entrance
    const initialCfg = getConfig();
    for (let i = 0; i < initialCfg.count; i++) {
      const staggerDelayMs = (i / Math.max(1, initialCfg.count)) * 950;
      spawnBubble(startTime, { isFirstWave: true, staggerDelayMs });
    }

    const drawFrame = (now) => {
      const dtSec = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      // Global slow fade-in veil over the first 1.95s so the initial bubble wave blooms softly with HI PEEPS
      const introVeil = prefersReducedMotion
        ? 1
        : smoothstep(0, 1950, now - startTime);

      // Synchronized 1400ms color crossfade matching CSS bg/logo/loading bar
      const targetTheme = isDarkRef.current ? 1 : 0;
      if (themeMix !== targetTheme) {
        const step = dtSec / 1.4;
        themeMix =
          targetTheme > themeMix
            ? Math.min(1, themeMix + step)
            : Math.max(0, themeMix - step);
      }

      const cfg = getConfig();

      // Recycle expired bubbles seamlessly
      for (let i = bubbles.length - 1; i >= 0; i--) {
        if (now - bubbles[i].bornAt >= bubbles[i].ttlMs) {
          bubbles.splice(i, 1);
        }
      }

      while (bubbles.length < cfg.count) {
        spawnBubble(now, { isFirstWave: false, staggerDelayMs: 0 });
      }
      if (bubbles.length > cfg.count) {
        bubbles.length = cfg.count;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const ageMs = now - b.bornAt;
        if (ageMs < 0) continue;

        const lifeT = clamp01(ageMs / b.ttlMs);
        const ageSec = ageMs / 1000;

        // Smooth gradual entrance (longer for first wave) and airy pop-out (last 18%)
        const enterT = smoothstep(0.0, b.enterFrac, lifeT);
        const exitT = smoothstep(0.82, 1.0, lifeT);
        const opacityEnv = prefersReducedMotion ? 0.85 : introVeil * enterT * (1 - exitT);
        if (opacityEnv <= 0.01) continue;

        const scaleIn = prefersReducedMotion
          ? 1
          : easeOutBack(clamp01(lifeT / Math.min(0.42, b.enterFrac + 0.04)));
        const popExpand = prefersReducedMotion ? 1 : 1 + exitT * 0.14;
        const breathe = prefersReducedMotion ? 1 : 1 + Math.sin(ageSec * 2.4 + b.swayPhase) * 0.035;
        const r = Math.max(1, b.radius * scaleIn * popExpand * breathe);

        // Gentle buoyant upward drift + organic lateral sway
        const moveSec = prefersReducedMotion ? 0 : ageSec;
        const px =
          b.nx * width +
          Math.sin(moveSec * b.swayFreq + b.swayPhase) * b.swayAmp;
        const py = b.ny * height - b.riseSpeed * moveSec;

        if (py < -r * 2 || py > height + r * 2) continue;

        const pal = BUBBLE_PALETTES[b.paletteIdx];
        const c0 = mixRgb(pal.light[0], pal.dark[0], themeMix);
        const c1 = mixRgb(pal.light[1], pal.dark[1], themeMix);
        const c2 = mixRgb(pal.light[2], pal.dark[2], themeMix);
        const alpha = b.baseAlpha * opacityEnv;

        if (b.style === "micro") {
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${c0[0]}, ${c0[1]}, ${c0[2]}, ${alpha.toFixed(3)})`;
          ctx.fill();
        } else if (b.style === "ring") {
          // Airy translucent bubble with crisp colored rim and specular dot
          const gx = Math.cos(b.gradAngle) * r;
          const gy = Math.sin(b.gradAngle) * r;
          const fillGrad = ctx.createLinearGradient(px - gx, py - gy, px + gx, py + gy);
          fillGrad.addColorStop(0, `rgba(${c0[0]}, ${c0[1]}, ${c0[2]}, ${(alpha * 0.24).toFixed(3)})`);
          fillGrad.addColorStop(1, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${(alpha * 0.12).toFixed(3)})`);

          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fillStyle = fillGrad;
          ctx.fill();

          const strokeGrad = ctx.createLinearGradient(px - gx, py - gy, px + gx, py + gy);
          strokeGrad.addColorStop(0, `rgba(${c0[0]}, ${c0[1]}, ${c0[2]}, ${(alpha * 0.85).toFixed(3)})`);
          strokeGrad.addColorStop(1, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${(alpha * 0.72).toFixed(3)})`);
          ctx.lineWidth = Math.max(1.3, r * 0.09);
          ctx.strokeStyle = strokeGrad;
          ctx.stroke();

          // Crisp upper-left bubble reflection dot
          ctx.beginPath();
          ctx.arc(px - r * 0.34, py - r * 0.34, Math.max(1.2, r * 0.13), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.78).toFixed(3)})`;
          ctx.fill();
        } else {
          // Lush 3-stop multi-color gradient bubble with delicate inner crescent sheen
          const gx = Math.cos(b.gradAngle) * r;
          const gy = Math.sin(b.gradAngle) * r;
          const grad = ctx.createLinearGradient(px - gx, py - gy, px + gx, py + gy);
          grad.addColorStop(0.0, `rgba(${c0[0]}, ${c0[1]}, ${c0[2]}, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.52, `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${(alpha * 0.92).toFixed(3)})`);
          grad.addColorStop(1.0, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${(alpha * 0.86).toFixed(3)})`);

          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();

          // Clean crescent reflection arc inside upper-left rim
          if (r >= 9) {
            ctx.beginPath();
            ctx.arc(px, py, r * 0.74, Math.PI * 1.12, Math.PI * 1.44);
            ctx.lineCap = "round";
            ctx.lineWidth = Math.max(1.4, r * 0.11);
            ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.55).toFixed(3)})`;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("orientationchange", resizeCanvas);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
}
