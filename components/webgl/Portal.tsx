"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLSL_SIMPLEX, GLSL_FBM2 } from "@/lib/glsl";
import { signals } from "@/lib/signals";

/**
 * The rift. Polar-coordinate energy tunnel driven by `signals.portal` (0→1 dive in)
 * and `signals.portalOut` (0→1 smooth pass-through dissolve).
 * Uses early-out radial discard + 2-octave fbm2 so full-screen portal peaks stay
 * locked at 60fps even on integrated GPUs.
 */
export default function Portal() {
  const mesh = useMemo(() => {
    const geo = new THREE.PlaneGeometry(6, 6, 1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uDive: { value: 0 },
        uFade: { value: 1 },
        uColorDeep: { value: new THREE.Color("#06120d") },
        uColorMid: { value: new THREE.Color("#0aa76a") },
        uColorBright: { value: new THREE.Color("#7dffc4") },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        varying vec2 vUv;
        uniform float uTime, uOpen, uDive, uFade;
        uniform vec3 uColorDeep, uColorMid, uColorBright;
        ${GLSL_SIMPLEX}
        ${GLSL_FBM2}
        void main(){
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          // Early discard OUTSIDE the disk before any trig or simplex noise
          if (r > 1.03) discard;

          float rimFade = smoothstep(1.02, 0.45, r);
          float flash = smoothstep(0.62, 0.0, r) * uDive;

          // Fast path when fully whited-out at center during peak dive
          if (flash > 0.94) {
            float a = clamp(flash * rimFade * uOpen * uFade, 0.0, 1.0);
            if (a < 0.004) discard;
            gl_FragColor = vec4(vec3(0.86, 1.0, 0.94), a);
            return;
          }

          float ang = atan(c.y, c.x);
          float swirl = ang * 3.0 + (1.0 - r) * 5.5 - uTime * 1.6;
          vec3 sp = vec3(cos(swirl) * r * 2.1, sin(swirl) * r * 2.1, uTime * 0.35);
          float fil = fbm2(sp) * 0.5 + 0.5;
          fil = fil * fil;

          float ring = smoothstep(0.17, 0.0, abs(r - 0.54)) * 1.55;
          float eye = smoothstep(0.34, 0.0, r);
          float body = fil * rimFade * (1.0 - eye * 0.7);

          vec3 col = mix(uColorDeep, uColorMid, body);
          col = mix(col, uColorBright, clamp(ring + body * 0.35, 0.0, 1.0));
          col += flash * vec3(0.92, 1.0, 0.96);

          float alpha = (ring + body + flash) * rimFade * uOpen * uFade;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.z = -1.0;
    m.renderOrder = 4;
    m.visible = false;
    return m;
  }, []);

  useEffect(() => {
    const m = mesh;
    return () => {
      m.geometry.dispose();
      (m.material as THREE.ShaderMaterial).dispose();
    };
  }, [mesh]);

  useFrame(() => {
    const portal = signals.portal;
    const portalOut = signals.portalOut;
    const active = portal > 0.001 && portalOut < 0.998;
    mesh.visible = active;
    if (!active) return;

    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    u.uTime.value = signals.time;
    u.uOpen.value = THREE.MathUtils.clamp(portal / 0.16, 0, 1);
    u.uDive.value = THREE.MathUtils.smoothstep(portal, 0.52, 1.0);
    // Smooth pass-through dissolve instead of reversing/shrinking back
    u.uFade.value = 1 - THREE.MathUtils.smoothstep(portalOut, 0, 1);
    const baseScale = 0.25 + Math.pow(portal, 2.2) * 14.5 + portalOut * 3.0;
    mesh.scale.setScalar(baseScale);
  });

  return <primitive object={mesh} />;
}
