"use client";

import { useRef } from "react";
import { signals } from "@/lib/signals";
import { VIDEO } from "@/lib/constants";
import { useRaf } from "@/lib/useRaf";
import styles from "./ui.module.css";

export default function HeroOverlay() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef({ op: -1, p: -1 });

  useRaf(() => {
    const el = wrapRef.current;
    if (!el) return;
    const h = signals.heroOp < 0.005 ? 0 : Math.round(signals.heroOp * 1000) / 1000;
    const p = h === 0 ? 0 : Math.round(Math.min(1, Math.max(0, signals.heroT / VIDEO.heroDur)) * 1000) / 1000;
    const prev = prevRef.current;

    if (h === prev.op && p === prev.p) return;

    if (h !== prev.op) {
      prev.op = h;
      el.style.opacity = h === 0 ? "0" : h.toFixed(3);
      const vis = h === 0 ? "hidden" : "visible";
      if (el.style.visibility !== vis) el.style.visibility = vis;
    }
    if (h > 0 && p !== prev.p && barRef.current) {
      prev.p = p;
      barRef.current.style.transform = `scaleX(${p.toFixed(3)})`;
    }
  });

  return (
    <div ref={wrapRef} className={styles.heroUi} style={{ opacity: 0, visibility: "hidden" }} aria-hidden>
      <div className={styles.heroText}>
        <span className={styles.heroKicker}>Phase 01 · Marvel Studios</span>
      </div>
      <div className={styles.heroScrub}>
        <span className={styles.heroScrubLabel}>Scroll to play the trailer</span>
        <span className={styles.scrubTrack}>
          <span ref={barRef} className={styles.scrubFill} />
        </span>
      </div>
    </div>
  );
}
