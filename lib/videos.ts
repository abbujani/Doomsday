"use client";

import { ASSETS } from "./constants";

/**
 * Video helpers for the DOM-rendered trailers. The trailers are REAL fullscreen
 * `<video>` elements (see components/overlays/VideoLayer) — never WebGL textures
 * — so they are guaranteed to display. They are never played: scroll sets
 * `currentTime` (all-intra encoding makes every seek instant).
 */

export const VIDEO_META = {
  marvel: { src: ASSETS.marvelVideo, poster: ASSETS.marvelPoster, aspect: 1180 / 490 },
  hero: { src: ASSETS.heroVideo, poster: ASSETS.heroPoster, aspect: 1770 / 742 },
  finale: { src: ASSETS.finaleVideo, poster: ASSETS.finalePoster, aspect: 1180 / 486 },
} as const;

type Which = "marvel" | "hero" | "finale";
const els: Record<Which, HTMLVideoElement | null> = { marvel: null, hero: null, finale: null };

interface ScrubState {
  pending: number | null;
  lastRequested: number;
  boundEl: HTMLVideoElement | null;
  onSeeked: (() => void) | null;
}

const scrubStates = new WeakMap<HTMLVideoElement, ScrubState>();

// ~half a 30fps frame — skips sub-frame redundant seeks that thrash the decoder
const SEEK_EPS = 0.016;

function getScrubState(el: HTMLVideoElement): ScrubState {
  let st = scrubStates.get(el);
  if (!st) {
    st = {
      pending: null,
      lastRequested: -1,
      boundEl: el,
      onSeeked: null,
    };
    const stateRef = st;
    const onSeeked = () => {
      if (stateRef.pending === null) return;
      const next = stateRef.pending;
      stateRef.pending = null;
      if (Math.abs(el.currentTime - next) > SEEK_EPS) {
        stateRef.lastRequested = next;
        el.currentTime = next;
      }
    };
    stateRef.onSeeked = onSeeked;
    el.addEventListener("seeked", onSeeked);
    scrubStates.set(el, stateRef);
  }
  return st;
}

export function setVideoEl(which: Which, el: HTMLVideoElement | null) {
  const prev = els[which];
  if (prev && prev !== el) {
    const st = scrubStates.get(prev);
    if (st?.onSeeked) prev.removeEventListener("seeked", st.onSeeked);
    scrubStates.delete(prev);
  }
  els[which] = el;
  if (el) getScrubState(el);
}

export function getVideoEl(which: Which) {
  return els[which];
}

/** Warm the decoder with a muted play→pause so the first seeked frame paints. */
export function primeElement(el: HTMLVideoElement | null) {
  if (!el) return;
  try {
    el.muted = true;
    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        el.pause();
      }).catch(() => {});
    } else {
      el.pause();
    }
  } catch {
    /* noop */
  }
}

/** Prime all three scroll-scrubbed videos (call inside a user gesture). */
export function primeAllVideos() {
  primeElement(els.marvel);
  primeElement(els.hero);
  primeElement(els.finale);
}

/**
 * Coalesced video scrubber: never cancels an in-flight decode by overwriting
 * `currentTime` while `el.seeking` is true. Instead, queues the latest target
 * time and flushes it the instant `seeked` fires.
 */
export function scrubEl(el: HTMLVideoElement | null, t: number) {
  if (!el || el.readyState < 1) return;
  const dur = el.duration || 1;
  const clamped = Math.max(0, Math.min(dur - 0.03, t));
  const st = getScrubState(el);

  if (el.seeking) {
    st.pending = clamped;
    return;
  }

  if (Math.abs(el.currentTime - clamped) > SEEK_EPS && Math.abs(st.lastRequested - clamped) > SEEK_EPS * 0.5) {
    st.pending = null;
    st.lastRequested = clamped;
    el.currentTime = clamped;
  }
}

/** Pre-decode large story & timeline images off the hot scroll path. */
export function predecodeStoryImages() {
  if (typeof window === "undefined") return;
  const urls = [
    "/story/panel-1.jpg",
    "/story/panel-2.jpg",
    "/story/panel-3.jpg",
    "/story/panel-4.jpg",
    "/story/panel-5.jpg",
    "/story/panel-6.jpg?v=2",
    ASSETS.timelineImg,
  ];
  for (const src of urls) {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    if (typeof img.decode === "function") {
      img.decode().catch(() => {});
    }
  }
}

async function fetchVideoWithProgress(
  url: string,
  onProgress: (loaded: number) => void
): Promise<string> {
  const response = await fetch(url);
  if (!response.body) throw new Error("No response body");

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.length;
      onProgress(loaded);
    }
  }

  const blob = new Blob(chunks as BlobPart[], { type: "video/mp4" });
  return URL.createObjectURL(blob);
}

export async function preloadVideos(
  setBlobUrl: (which: Which, url: string) => void,
  setLoadProgress: (p: number) => void
) {
  const SIZES = {
    marvel: 3771848,
    hero: 12042708,
    finale: 9939153,
  };
  const TOTAL_SIZE = SIZES.marvel + SIZES.hero + SIZES.finale;

  const loaded = {
    marvel: 0,
    hero: 0,
    finale: 0,
  };

  let lastPct = -1;
  const update = (which: Which, bytes: number) => {
    loaded[which] = bytes;
    const total = loaded.marvel + loaded.hero + loaded.finale;
    const pct = Math.min(100, Math.round((total / TOTAL_SIZE) * 100));
    if (pct !== lastPct) {
      lastPct = pct;
      setLoadProgress(pct);
    }
  };

  const pMarvel = fetchVideoWithProgress(ASSETS.marvelVideo, (b) => update("marvel", b))
    .then((url) => setBlobUrl("marvel", url));

  const pHero = fetchVideoWithProgress(ASSETS.heroVideo, (b) => update("hero", b))
    .then((url) => setBlobUrl("hero", url));

  const pFinale = fetchVideoWithProgress(ASSETS.finaleVideo, (b) => update("finale", b))
    .then((url) => setBlobUrl("finale", url));

  await Promise.all([pMarvel, pHero, pFinale]);
  setLoadProgress(100);
  // Warm story & timeline images once the main video downloads complete
  predecodeStoryImages();
}
