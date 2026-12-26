"use client";

import { useEffect, useRef } from "react";
import { signals } from "@/lib/signals";
import { useRaf } from "@/lib/useRaf";
import styles from "./orbit.module.css";

interface Character {
  slug: string;
  name: string;
  desc: string;
}

const CHARACTERS: Character[] = [
  {
    slug: "doom",
    name: "Doctor Doom",
    desc: "The iron-willed sovereign of Latveria — master of science and sorcery, bending every reality to his design.",
  },
  {
    slug: "blackpanther",
    name: "Black Panther",
    desc: "Wakanda's fearless protector, striking with the speed, precision, and fury of the panther goddess.",
  },
  {
    slug: "cyclops",
    name: "Cyclops",
    desc: "Field leader of the X-Men, unleashing devastating optic force with unshakable discipline and resolve.",
  },
  {
    slug: "mystique",
    name: "Mystique",
    desc: "The shape-shifting infiltrator who can wear any face — trusted by none, lethal in every form she takes.",
  },
  {
    slug: "gambit",
    name: "Gambit",
    desc: "The Ragin' Cajun — charging every card with explosive kinetic energy and every fight with reckless charm.",
  },
  {
    slug: "namor",
    name: "Namor",
    desc: "The winged sovereign of Talokan — as ancient as the deep and as merciless as the tide he commands.",
  },
];

const TAU = Math.PI * 2;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default function CharacterOrbit() {
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const glowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const veilRefs = useRef<(HTMLDivElement | null)[]>([]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const vpRef = useRef({ vw: 1280, vh: 720 });
  const hiddenAllRef = useRef(true);

  useEffect(() => {
    videoRefs.current.forEach((v) => {
      if (!v) return;
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
    });

    const onResize = () => {
      vpRef.current.vw = window.innerWidth;
      vpRef.current.vh = window.innerHeight;
    };
    onResize();
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useRaf(() => {
    const s = signals.showcase;
    const exit = signals.showcaseOut;
    const t = signals.time;

    const sectionActive = s > 0.002 && exit < 0.995;

    if (!sectionActive) {
      if (!hiddenAllRef.current) {
        hiddenAllRef.current = true;
        for (let i = 0; i < CHARACTERS.length; i++) {
          const card = cardRefs.current[i];
          if (card && card.style.visibility !== "hidden") {
            card.style.visibility = "hidden";
          }
          const vid = videoRefs.current[i];
          if (vid && !vid.paused) vid.pause();
        }
      }
      return;
    }

    hiddenAllRef.current = false;
    const { vw, vh } = vpRef.current;

    const isMobile = vw < 640;
    const isTablet = vw >= 640 && vw < 1024;
    const Rx = isMobile ? vw * 0.38 : isTablet ? vw * 0.32 : vw * 0.3;
    const Ry = isMobile ? vh * 0.08 : isTablet ? vh * 0.12 : vh * 0.15;

    // Gentle forward drift continues during exit (never snaps or spins backwards!)
    const base = s * TAU * 0.85 + exit * 0.35 + t * 0.045;
    const N = CHARACTERS.length;
    const exitFade = 1 - smoothstep(0, 0.88, exit);
    const exitLiftY = -smoothstep(0, 1, exit) * vh * 0.08;
    const exitScale = 1 - smoothstep(0, 1, exit) * 0.08;

    for (let i = 0; i < N; i++) {
      const card = cardRefs.current[i];
      if (!card) continue;

      const theta = base + i * (TAU / N);
      const d = Math.cos(theta); // 1 = front, -1 = behind model
      const depth01 = (d + 1) * 0.5;

      const enterAt = 0.04 + i * 0.05;
      const enter = smoothstep(enterAt, enterAt + 0.15, s);
      const cardOpacity = lerp(0.36, 1, depth01) * enter * exitFade;

      const vid = videoRefs.current[i];
      if (cardOpacity <= 0.004) {
        if (card.style.visibility !== "hidden") card.style.visibility = "hidden";
        if (vid && !vid.paused) vid.pause();
        continue;
      }

      if (card.style.visibility !== "visible") card.style.visibility = "visible";
      if (vid && vid.paused) vid.play().catch(() => {});

      const x = Math.sin(theta) * Rx;
      const y = d * Ry + exitLiftY;

      const scaleMin = isMobile ? 0.38 : isTablet ? 0.52 : 0.6;
      const scaleMax = isMobile ? 0.72 : isTablet ? 0.92 : 1.06;
      const scale = lerp(scaleMin, scaleMax, depth01) * lerp(0.55, 1, enter) * exitScale;

      const rotY = -Math.sin(theta) * 12;
      const enterX = (1 - enter) * (vw * 0.52);

      // Pure GPU-composited properties only: transform + opacity + zIndex
      card.style.transform =
        `translate3d(calc(-50% + ${(x + enterX).toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0)` +
        ` perspective(1100px) rotateY(${rotY.toFixed(2)}deg) scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1)`;
      card.style.opacity = cardOpacity.toFixed(3);
      const nextZ = d > 0 ? "4" : "2";
      if (card.style.zIndex !== nextZ) card.style.zIndex = nextZ;

      // Active green glow animated via pure opacity (zero box-shadow repaints!)
      const glowEl = glowRefs.current[i];
      if (glowEl) {
        glowEl.style.opacity = smoothstep(0.55, 1, depth01).toFixed(3);
      }

      // Depth recession via cheap dark veil opacity (replaces costly per-frame filter: blur)
      const veilEl = veilRefs.current[i];
      if (veilEl) {
        const backAmt = d < 0 ? -d * 0.48 : 0;
        veilEl.style.opacity = backAmt.toFixed(3);
      }
    }
  });

  return (
    <div className={styles.layer} aria-hidden>
      {CHARACTERS.map((c, i) => (
        <div
          key={c.slug}
          className={styles.card}
          ref={(el) => {
            cardRefs.current[i] = el;
          }}
          style={{ visibility: "hidden" }}
        >
          <video
            ref={(el) => {
              if (el) {
                el.muted = true;
                el.playsInline = true;
              }
              videoRefs.current[i] = el;
            }}
            className={styles.video}
            src={`/videos/char-${c.slug}.mp4`}
            poster={`/videos/char-${c.slug}-poster.jpg`}
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
          />
          <div className={styles.grad} />
          <div className={styles.frame} />
          <div
            className={styles.activeGlow}
            ref={(el) => {
              glowRefs.current[i] = el;
            }}
          />
          <div
            className={styles.depthVeil}
            ref={(el) => {
              veilRefs.current[i] = el;
            }}
          />
          <div className={styles.tick}>
            <span className={styles.dot} />
            {`0${i + 1} · Doomsday`}
          </div>
          <div className={styles.info}>
            <div className={styles.name}>{c.name}</div>
            <div className={styles.desc}>{c.desc}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
