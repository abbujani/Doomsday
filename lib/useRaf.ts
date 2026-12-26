"use client";

import { useEffect, useRef } from "react";
import { gsap } from "./gsap";

/**
 * One shared per-frame loop for every DOM-side overlay that reads `signals`.
 * Attached to `gsap.ticker` (running AFTER Lenis + ScrollTrigger update) so
 * every DOM overlay is 100% phase-locked with scrubbed videos and GSAP tweens
 * on the exact same frame — eliminating 1-frame transition jitter and avoiding
 * competing requestAnimationFrame loops.
 */
type Cb = (t: number) => void;
const callbacks = new Set<Cb>();
let attached = false;

function tick(time: number) {
  const ms = time * 1000;
  callbacks.forEach((cb) => cb(ms));
}

function ensure() {
  if (!attached && callbacks.size) {
    attached = true;
    gsap.ticker.add(tick);
  }
}

export function useRaf(cb: Cb) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    const fn: Cb = (t) => ref.current(t);
    callbacks.add(fn);
    ensure();
    return () => {
      callbacks.delete(fn);
      if (callbacks.size === 0 && attached) {
        gsap.ticker.remove(tick);
        attached = false;
      }
    };
  }, []);
}
