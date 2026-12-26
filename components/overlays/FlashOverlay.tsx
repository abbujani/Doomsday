"use client";

import { useRef } from "react";
import { signals } from "@/lib/signals";
import { useRaf } from "@/lib/useRaf";

export default function FlashOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  const prevRef = useRef(-1);

  useRaf(() => {
    const el = ref.current;
    if (!el) return;
    const o = signals.flash > 0.002 ? Math.min(0.34, signals.flash * 0.22) : 0;
    const quant = Math.round(o * 1000) / 1000;
    if (quant === prevRef.current) return;
    prevRef.current = quant;

    el.style.opacity = quant === 0 ? "0" : quant.toFixed(3);
    const vis = quant > 0 ? "visible" : "hidden";
    if (el.style.visibility !== vis) el.style.visibility = vis;
  });

  return (
    <div
      ref={ref}
      className="overlay no-select"
      aria-hidden
      style={{
        zIndex: 6,
        opacity: 0,
        visibility: "hidden",
        background:
          "radial-gradient(120% 90% at 50% 42%, rgba(220,255,240,0.9), rgba(0,255,156,0.35) 38%, rgba(0,40,28,0) 72%)",
        mixBlendMode: "screen",
        willChange: "opacity",
      }}
    />
  );
}
