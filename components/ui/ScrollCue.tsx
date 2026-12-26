"use client";

import { useRef } from "react";
import { signals } from "@/lib/signals";
import { useRaf } from "@/lib/useRaf";
import styles from "./ui.module.css";

export default function ScrollCue() {
  const ref = useRef<HTMLDivElement>(null);
  const prevRef = useRef(-1);

  useRaf(() => {
    const el = ref.current;
    if (!el) return;
    const raw = Math.max(0, 1 - signals.scroll * 34);
    const o = raw < 0.005 ? 0 : Math.round(raw * 1000) / 1000;
    if (o === prevRef.current) return;
    prevRef.current = o;

    el.style.opacity = o === 0 ? "0" : o.toFixed(3);
    const vis = o === 0 ? "hidden" : "visible";
    if (el.style.visibility !== vis) el.style.visibility = vis;
  });

  return (
    <div ref={ref} className={`${styles.corner} ${styles.scrollCue}`} aria-hidden>
      <span className={styles.label}>Scroll to begin</span>
      <div className={styles.mouse} />
    </div>
  );
}
