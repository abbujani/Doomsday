"use client";

import { useRef } from "react";
import { signals } from "@/lib/signals";
import { TIMELINE_UNITS } from "@/lib/constants";
import { useRaf } from "@/lib/useRaf";
import styles from "./cinematic.module.css";

type Variant = "rise" | "chroma" | "loom" | "metallic";
interface Beat {
  id: string;
  lines: string[];
  startU: number;
  endU: number;
  variant: Variant;
  kicker?: string;
}

const BEATS: Beat[] = [
  // ── Section 1 · storm + portal ──
  { id: "unravel", lines: ["REALITY IS UNRAVELING"], startU: 0.35, endU: 1.2, variant: "rise" },
  { id: "rift", lines: ["THE RIFT OPENS"], startU: 3.92, endU: 4.68, variant: "chroma" },
  // ── Hero · text sequence before the Doom trailer ──
  { id: "threat", lines: ["A NEW THREAT"], startU: 5.3, endU: 5.98, variant: "rise", kicker: "I" },
  { id: "multiverse", lines: ["THE MULTIVERSE", "IS BREAKING"], startU: 6.02, endU: 6.68, variant: "chroma", kicker: "II" },
  { id: "coming", lines: ["THEY ARE COMING"], startU: 6.72, endU: 7.24, variant: "loom", kicker: "III" },
  { id: "legends", lines: ["ONLY LEGENDS REMAIN"], startU: 7.28, endU: 7.76, variant: "metallic", kicker: "IV" },
  // ── Hero · trailer climax ──
  { id: "end", lines: ["THE END BEGINS"], startU: 10.6, endU: 11.15, variant: "rise" },
  // ── Section 5 · the battle (Thor → Doom → Captain America) ──
  { id: "thor", lines: ["THOR ENTERS", "THE FRAY"], startU: 31.95, endU: 33.3, variant: "loom" },
  { id: "thunder", lines: ["THE GOD OF THUNDER"], startU: 35.8, endU: 36.8, variant: "metallic" },
  { id: "cap", lines: ["THE FIRST", "AVENGER RETURNS"], startU: 37.5, endU: 38.35, variant: "rise" },
];

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default function CinematicText() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const prevScrollRef = useRef(-1);

  useRaf(() => {
    const s = signals.scroll;
    if (Math.abs(s - prevScrollRef.current) < 1e-5) return;
    prevScrollRef.current = s;

    for (let i = 0; i < BEATS.length; i++) {
      const el = refs.current[i];
      if (!el) continue;
      const b = BEATS[i];
      const start = b.startU / TIMELINE_UNITS;
      const end = b.endU / TIMELINE_UNITS;
      if (s < start - 0.015 || s > end + 0.015) {
        if (el.style.visibility !== "hidden") {
          el.style.opacity = "0";
          el.style.visibility = "hidden";
        }
        continue;
      }

      const t = Math.max(0, Math.min(1, (s - start) / (end - start)));
      const enter = smoothstep(0, 0.24, t);
      const leave = smoothstep(0.72, 1, t);
      const opacity = enter * (1 - leave);

      if (opacity < 0.005) {
        if (el.style.visibility !== "hidden") {
          el.style.opacity = "0";
          el.style.visibility = "hidden";
        }
        continue;
      }

      const y = (1 - enter) * 34 + leave * -28;
      // Pure GPU-composited scale + translate3d + opacity (no expensive per-frame filter: blur)
      const scale =
        b.variant === "loom"
          ? 1.24 - 0.24 * enter - 0.04 * leave
          : 0.94 + 0.06 * enter + 0.04 * leave;

      if (el.style.visibility !== "visible") el.style.visibility = "visible";
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate3d(-50%, calc(-50% + ${y.toFixed(1)}px), 0) scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1)`;
    }
  });

  return (
    <div className={styles.wrap} aria-hidden>
      {BEATS.map((b, i) => {
        const small = b.lines.length > 1;
        return (
          <div
            key={b.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={styles.beat}
            style={{ opacity: 0, visibility: "hidden" }}
          >
            {b.kicker && <span className={styles.kicker}>{b.kicker}</span>}
            {b.lines.map((line, li) => {
              if (b.variant === "chroma") {
                return (
                  <span
                    key={li}
                    className={`${styles.line} ${styles.glow} ${small ? styles.small : ""} ${styles.chroma}`}
                    data-text={line}
                  >
                    {line}
                  </span>
                );
              }
              return (
                <span
                  key={li}
                  className={`${styles.line} ${styles.glow} ${small ? styles.small : ""} ${
                    b.variant === "metallic" ? styles.metallic : ""
                  }`}
                >
                  {line}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
