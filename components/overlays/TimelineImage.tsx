"use client";

import { useEffect, useRef } from "react";
import { signals } from "@/lib/signals";
import { ASSETS } from "@/lib/constants";
import { useRaf } from "@/lib/useRaf";
import styles from "./timeline.module.css";

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const IMG_ASPECT = 3354 / 700;

export default function TimelineImage() {
  const layerRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const distRef = useRef(0);
  const prevMcuRef = useRef(-1);

  // Cache pan distance on load & resize (zero offsetHeight reads in rAF)
  useEffect(() => {
    const measure = () => {
      const imgH = imgRef.current?.offsetHeight || window.innerWidth * IMG_ASPECT;
      distRef.current = Math.max(0, imgH - window.innerHeight);
      prevMcuRef.current = -1;
    };
    measure();
    const img = imgRef.current;
    img?.addEventListener("load", measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && img) ro.observe(img);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      img?.removeEventListener("load", measure);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useRaf(() => {
    const m = signals.mcu;
    const layer = layerRef.current;
    if (!layer) return;

    if (Math.abs(m - prevMcuRef.current) < 1e-5) return;
    prevMcuRef.current = m;

    if (m <= 0.0008 || m >= 0.9996) {
      if (layer.style.visibility !== "hidden") {
        layer.style.visibility = "hidden";
        layer.style.opacity = "0";
      }
      return;
    }

    if (layer.style.visibility !== "visible") layer.style.visibility = "visible";
    layer.style.opacity = (smoothstep(0, 0.06, m) * (1 - smoothstep(0.92, 1.0, m))).toFixed(3);

    const pan = panRef.current;
    if (pan) {
      pan.style.transform = `translate3d(0, ${(-m * distRef.current).toFixed(1)}px, 0)`;
    }
  });

  return (
    <div className="mcu-layer" ref={layerRef} style={{ opacity: 0, visibility: "hidden" }} aria-hidden>
      <div className={styles.pan} ref={panRef}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.img}
          ref={imgRef}
          src={ASSETS.timelineImg}
          alt=""
          draggable={false}
          decoding="async"
        />
      </div>
      <span className={styles.fade} />
      <span className={styles.scrim} />
      <span className={styles.glow} />

      <div className={styles.content}>
        <span className={styles.kicker}>The Infinity Saga &amp; Beyond</span>
        <h2 className={styles.title}>
          <span className={styles.titleLine}>The Road</span>
          <span className={styles.titleLine}>to Doomsday</span>
        </h2>
        <span className={styles.rule} />
        <p className={styles.desc}>
          Every hero, every world, every sacrifice — eighteen years of saga have been building to this.
        </p>
      </div>
    </div>
  );
}
