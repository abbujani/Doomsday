"use client";

import { useRef } from "react";
import { signals } from "@/lib/signals";
import { useRaf } from "@/lib/useRaf";
import styles from "./ui.module.css";

const NAV = ["Overview", "Universe", "Heroes", "Trailers", "Tickets"];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default function SiteHeader() {
  const ref = useRef<HTMLElement>(null);
  const prevRef = useRef(-1);

  useRaf(() => {
    const el = ref.current;
    if (!el) return;
    const h = signals.header * (1 - smoothstep(0.02, 0.14, signals.reel));
    const quant = h < 0.005 ? 0 : Math.round(h * 1000) / 1000;
    if (quant === prevRef.current) return;
    prevRef.current = quant;

    if (quant === 0) {
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
      el.style.visibility = "hidden";
      return;
    }

    el.style.visibility = "visible";
    el.style.opacity = quant.toFixed(3);
    el.style.transform = `translate3d(0, ${((1 - quant) * -18).toFixed(1)}px, 0)`;
    el.style.pointerEvents = quant > 0.6 ? "auto" : "none";
  });

  return (
    <header ref={ref} className={styles.header} style={{ opacity: 0, visibility: "hidden" }}>
      <div className={styles.brand}>
        <span className={styles.mark} aria-hidden />
        <span className={styles.brandText}>
          MARVEL<b>STUDIOS</b>
        </span>
      </div>
      <nav className={styles.nav}>
        {NAV.map((n) => (
          <a key={n} href="#" className={styles.navLink} onClick={(e) => e.preventDefault()}>
            {n}
          </a>
        ))}
      </nav>
      <button className={styles.cta} type="button">
        Get Tickets
      </button>
    </header>
  );
}
