"use client";

import { useEffect, useRef } from "react";
import { signals } from "@/lib/signals";
import { useRaf } from "@/lib/useRaf";
import styles from "./reel.module.css";

interface Scene {
  n: string;
  slug: string;
  timecode: string;
  accent: string;
}

const SCENES: Scene[] = [
  { n: "01", slug: "doom", timecode: "00:01:12:04", accent: "#00ff9c" },
  { n: "02", slug: "blackpanther", timecode: "00:04:38:21", accent: "#38ffb2" },
  { n: "03", slug: "cyclops", timecode: "00:07:55:09", accent: "#00d884" },
  { n: "04", slug: "mystique", timecode: "00:11:20:16", accent: "#9dffd6" },
];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface LayoutCache {
  vw: number;
  maxShift: number;
  frameCenters: number[];
}

export default function HorizontalReel() {
  const layerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const progressRef = useRef<HTMLSpanElement>(null);
  const layoutRef = useRef<LayoutCache>({ vw: 1280, maxShift: 0, frameCenters: [] });
  const prevReelRef = useRef(-1);

  useEffect(() => {
    videoRefs.current.forEach((v) => {
      if (!v) return;
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
    });
  }, []);

  // Measure layout ONCE and on resize (zero forced reflows inside the rAF loop).
  useEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      if (!track) return;
      const vw = window.innerWidth;
      const maxShift = Math.max(0, track.scrollWidth - vw);
      const frameCenters = SCENES.map((_, i) => {
        const f = frameRefs.current[i];
        return f ? f.offsetLeft + f.offsetWidth * 0.5 : vw * 0.5;
      });
      layoutRef.current = { vw, maxShift, frameCenters };
      prevReelRef.current = -1; // force one repaint at new size
    };

    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && trackRef.current) ro.observe(trackRef.current);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useRaf(() => {
    const reel = signals.reel;
    const layer = layerRef.current;
    if (!layer) return;

    if (reel <= 0.0008 || reel >= 0.9992) {
      if (layer.style.visibility !== "hidden") {
        layer.style.visibility = "hidden";
        layer.style.opacity = "0";
        for (const v of videoRefs.current) {
          if (v && !v.paused) v.pause();
        }
      }
      prevReelRef.current = reel;
      return;
    }

    // Skip redundant DOM writes when scroll hasn't moved
    if (Math.abs(reel - prevReelRef.current) < 1e-5) return;
    prevReelRef.current = reel;

    if (layer.style.visibility !== "visible") layer.style.visibility = "visible";

    const intro = smoothstep(0, 0.09, reel);
    const outro = smoothstep(0.89, 1.0, reel);
    layer.style.opacity = (intro * (1 - outro)).toFixed(3);

    const stage = stageRef.current;
    if (stage) {
      const sc = (0.93 + 0.07 * intro) * (1 - 0.05 * outro);
      stage.style.transform = `scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`;
    }

    const track = trackRef.current;
    if (!track) return;

    const { vw, maxShift, frameCenters } = layoutRef.current;
    const travel = clamp01((reel - 0.08) / (0.9 - 0.08));
    const x = -travel * maxShift;
    track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;

    if (progressRef.current) {
      progressRef.current.style.transform = `scaleX(${travel.toFixed(4)})`;
    }

    const cx = vw * 0.5;
    const invRange = 1 / (vw * 0.62);

    for (let i = 0; i < SCENES.length; i++) {
      const f = frameRefs.current[i];
      if (!f) continue;

      // Exact screen-space center computed purely mathematically — ZERO DOM reads!
      const fc = (frameCenters[i] ?? cx) + x;
      const off = fc - cx;
      const absOff = Math.abs(off);
      const close = 1 - clamp01(absOff * invRange);

      // Only decode/play videos that are near or inside the viewport
      const v = videoRefs.current[i];
      if (v) {
        const nearScreen = absOff < vw * 1.05;
        if (nearScreen && v.paused) v.play().catch(() => {});
        else if (!nearScreen && !v.paused) v.pause();
      }

      const scl = 0.84 + close * 0.18;
      const rot = clamp01((off / vw + 1) * 0.5) * 2 - 1;
      f.style.transform = `perspective(1600px) rotateY(${(-rot * 7).toFixed(2)}deg) scale3d(${scl.toFixed(3)}, ${scl.toFixed(3)}, 1)`;
      f.style.opacity = (0.34 + close * 0.66).toFixed(3);
      f.style.zIndex = String(100 + Math.round(close * 100));

      const inner = innerRefs.current[i];
      if (inner) {
        inner.style.transform = `translate3d(${(-off * 0.04).toFixed(1)}px, 0, 0)`;
      }
    }
  });

  return (
    <div className="reel-layer" ref={layerRef} style={{ opacity: 0, visibility: "hidden" }} aria-hidden>
      <div className={styles.stage} ref={stageRef}>
        <div className={styles.track} ref={trackRef}>
          {SCENES.map((s, i) => (
            <div
              key={s.n}
              className={styles.frame}
              ref={(el) => {
                frameRefs.current[i] = el;
              }}
              style={{ "--accent": s.accent } as React.CSSProperties}
            >
              <div
                className={styles.inner}
                ref={(el) => {
                  innerRefs.current[i] = el;
                }}
              >
                <div className={styles.screen}>
                  <video
                    ref={(el) => {
                      if (el) {
                        el.muted = true;
                        el.playsInline = true;
                      }
                      videoRefs.current[i] = el;
                    }}
                    className={styles.video}
                    src={`/videos/char-${s.slug}.mp4`}
                    poster={`/videos/char-${s.slug}-poster.jpg`}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    disablePictureInPicture
                  />
                  <span className={styles.scrim} />
                  <span className={`${styles.bracket} ${styles.tl}`} />
                  <span className={`${styles.bracket} ${styles.tr}`} />
                  <span className={`${styles.bracket} ${styles.bl}`} />
                  <span className={`${styles.bracket} ${styles.br}`} />
                  <div className={styles.status}>
                    <span className={styles.dot} />
                    <span>Scene {s.n}</span>
                  </div>
                  <div className={styles.timecode}>{s.timecode}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.label}>
        <div className={styles.labelKicker}>Section 04</div>
        <div className={styles.labelTitle}>The Cinematic Timeline</div>
      </div>
      <div className={styles.progress}>
        <span className={styles.progressFill} ref={progressRef} />
      </div>
    </div>
  );
}
