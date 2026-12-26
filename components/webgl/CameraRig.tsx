"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { signals } from "@/lib/signals";

const target = new THREE.Vector3();

/**
 * Cinematic camera with frame-rate-independent exponential damping so camera
 * motion feels equally smooth on 60Hz, 120Hz, and variable-refresh displays.
 */
export default function CameraRig() {
  useFrame((state, dt) => {
    const d = Math.min(dt, 1 / 20);
    const cam = state.camera;
    const t = signals.time;
    const shake = signals.shake;

    const sx = (Math.sin(t * 54.0) + Math.sin(t * 97.3)) * 0.5 * shake * 0.4;
    const sy = (Math.cos(t * 61.0) + Math.sin(t * 88.7)) * 0.5 * shake * 0.4;

    // Section 2 (showcase): smooth fade out via showcaseOut so camera glides back cleanly
    const sc = signals.showcase * (1 - signals.showcaseOut);
    const driftX = Math.sin(t * 0.17) * 0.5 * sc;
    const driftY = Math.cos(t * 0.13) * 0.26 * sc;

    // Section 4 (reel) & Section 5 (finale)
    const fin = signals.finale;
    const reelAmt = signals.reel * (1 - fin);
    const reelPan = Math.sin(t * 0.12) * 0.35 * reelAmt;
    const finFloatX = Math.sin(t * 0.09) * 0.18 * fin;
    const finFloatY = Math.cos(t * 0.11) * 0.12 * fin;

    const tx = signals.mx * (0.7 + sc * 0.5 + reelAmt * 0.2) + sx + driftX + reelPan + finFloatX;
    const ty = signals.my * (0.5 + sc * 0.3) + sy + driftY + sc * 0.12 + finFloatY;
    const tz = 6 - signals.dolly * 1.7 - sc * 1.1 - fin * 0.7;

    const dampXY = 1 - Math.exp(-d * 4.2);
    const dampZ = 1 - Math.exp(-d * 4.8);
    cam.position.x += (tx - cam.position.x) * dampXY;
    cam.position.y += (ty - cam.position.y) * dampXY;
    cam.position.z += (tz - cam.position.z) * dampZ;

    target.set(signals.mx * -0.22 + driftX * 0.5, signals.my * -0.16 + sc * 0.08, 0);
    cam.lookAt(target);

    if (shake > 0.0005) {
      const roll = shake * Math.sin(t * 40.0) * 0.03;
      cam.rotateZ(roll);
    }
  });

  return null;
}
