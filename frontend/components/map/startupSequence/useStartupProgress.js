"use client";

import { useState, useEffect, useRef } from "react";
import {
  activeStartupProgress,
  activeStartupIsDark,
  activeStartupDarkTimestamp,
  setActiveStartupProgress,
  setActiveStartupIsDark,
  setActiveStartupDarkTimestamp,
  resetActiveStartupSession,
} from "./startupConstants";

export function useStartupProgress({
  showStartup,
  titleFadeComplete = false,
  authReady = false,
  mapEngineReady = false,
  isReady = false,
  onComplete,
  barFillRef,
}) {
  const [isDark, setIsDark] = useState(() => activeStartupIsDark);
  const isDarkRef = useRef(activeStartupIsDark);
  const titleFadeCompleteRef = useRef(titleFadeComplete);
  const authReadyRef = useRef(authReady);
  const mapEngineReadyRef = useRef(mapEngineReady);
  const isReadyRef = useRef(isReady);
  const onCompleteRef = useRef(onComplete);
  const progressValRef = useRef(activeStartupProgress);
  const completedRef = useRef(false);

  // Keep refs synchronized without tearing down or resetting the progress loop
  useEffect(() => {
    titleFadeCompleteRef.current = titleFadeComplete;
  }, [titleFadeComplete]);

  useEffect(() => {
    authReadyRef.current = authReady;
  }, [authReady]);

  useEffect(() => {
    mapEngineReadyRef.current = mapEngineReady;
  }, [mapEngineReady]);

  useEffect(() => {
    isReadyRef.current = isReady;
  }, [isReady]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Precision Monotonic Progress Engine (White -> Title 100% Fade-In -> Concurrent Black + White Title -> 100% Map Entry)
  useEffect(() => {
    if (!showStartup) {
      resetActiveStartupSession();
      progressValRef.current = 0;
      isDarkRef.current = false;
      const id = requestAnimationFrame(() => setIsDark(false));
      return () => cancelAnimationFrame(id);
    }

    let rafId = null;
    let completionTimer = null;
    const mountTime = performance.now();
    let lastTime = mountTime;
    let finalSweepStartTime = null;
    let progressAtFinalSweep = 0;
    completedRef.current = false;

    progressValRef.current = activeStartupProgress;
    isDarkRef.current = activeStartupIsDark;
    if (activeStartupIsDark) {
      requestAnimationFrame(() => setIsDark(true));
    }

    const initialRatio = Math.min(1, Math.max(0, progressValRef.current / 100));
    if (barFillRef.current) {
      barFillRef.current.style.transform = `scaleX(${initialRatio})`;
    }

    const tick = (now) => {
      if (completedRef.current) return;
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      const current = progressValRef.current;
      const hasAuth = authReadyRef.current;
      const hasMapEngine = mapEngineReadyRef.current;
      const ready = isReadyRef.current;

      // Trigger white->black + black-logo->white-logo transition right when Title reaches 100% fade-in
      // (with a 2450ms wall-clock safety fallback if animation callback is ever skipped under reduced-motion)
      const fadeCompleted = titleFadeCompleteRef.current || now - mountTime >= 2450;
      if (fadeCompleted && !isDarkRef.current) {
        isDarkRef.current = true;
        setActiveStartupIsDark(true);
        if (activeStartupDarkTimestamp === null) {
          setActiveStartupDarkTimestamp(now);
        }
        setIsDark(true);
      }

      const darkElapsed =
        activeStartupDarkTimestamp !== null
          ? now - activeStartupDarkTimestamp
          : 0;

      let computedNext = current;

      if (ready && isDarkRef.current && darkElapsed >= 650 && current >= 62) {
        if (finalSweepStartTime === null) {
          finalSweepStartTime = now;
          progressAtFinalSweep = current;
        }
        const elapsed = (now - finalSweepStartTime) / 1000;
        const sweepDuration = 0.85;
        const t = Math.min(1, elapsed / sweepDuration);
        const eased = 1 - Math.pow(1 - t, 2.2);
        computedNext = Math.min(
          100,
          progressAtFinalSweep + (100 - progressAtFinalSweep) * eased
        );
        if (computedNext < current + 18 * dt) {
          computedNext = Math.min(100, current + 18 * dt);
        }
      } else {
        let speed;
        if (!isDarkRef.current) {
          // Smooth, unhurried climb during initial 2.15s white fade-in phase (0 -> ~46%)
          speed = current < 38 ? 20 : 8;
        } else if (current < 72) {
          speed = hasAuth || hasMapEngine ? 30 : 22;
        } else if (current < 86) {
          speed = ready ? 26 : 12;
        } else {
          // Hold gracefully around ~89.5% while waiting for backend/map readiness
          speed = Math.max(0.2, (89.5 - current) * 0.75);
        }
        const stageCeiling = !isDarkRef.current ? 48 : ready ? 95 : 89.5;
        computedNext = Math.min(stageCeiling, current + speed * dt);
      }

      const next = Math.min(100, Math.max(current, computedNext));
      progressValRef.current = next;
      setActiveStartupProgress(next);

      if (barFillRef.current) {
        barFillRef.current.style.transform = `scaleX(${Math.min(1, next / 100)})`;
      }

      if (ready && isDarkRef.current && darkElapsed >= 1450 && next >= 99.8) {
        completedRef.current = true;
        if (barFillRef.current) barFillRef.current.style.transform = "scaleX(1)";
        completionTimer = setTimeout(() => {
          resetActiveStartupSession();
          onCompleteRef.current?.();
        }, 120);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (completionTimer) clearTimeout(completionTimer);
    };
  }, [showStartup, barFillRef]);

  return { isDark, progressValRef };
}
