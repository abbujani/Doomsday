"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "./gsap";
import { useExperience } from "./store";

/**
 * Smooth-scroll spine. Lenis provides the single buttery inertia curve and
 * drives ScrollTrigger synchronously inside GSAP's ticker (with ScrollTrigger
 * scrub: true so there is zero double-smoothing lag). Scroll is paused while
 * the initial loader covers the viewport and unlocked immediately on entry.
 */
export function useLenis() {
  const ref = useRef<Lenis | null>(null);
  const ready = useExperience((s) => s.ready);

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.3,
      syncTouch: true,
      syncTouchLerp: 0.08,
    });
    ref.current = lenis;

    if (!useExperience.getState().ready) {
      lenis.stop();
    }

    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__lenis = lenis;
    }

    lenis.on("scroll", ScrollTrigger.update);

    const raf = (time: number) => lenis.raf(time * 1000);
    // Run Lenis BEFORE default GSAP tweens & useRaf overlay callbacks so every
    // layer reads the exact same scroll position on the same frame.
    gsap.ticker.add(raf, false, true);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      ref.current = null;
    };
  }, []);

  useEffect(() => {
    const lenis = ref.current;
    if (!lenis) return;
    if (ready) {
      lenis.start();
      ScrollTrigger.refresh();
    } else {
      lenis.stop();
    }
  }, [ready]);

  return ref;
}
