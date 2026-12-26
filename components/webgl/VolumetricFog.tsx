"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLSL_SIMPLEX, GLSL_FBM2 } from "@/lib/glsl";
import { signals } from "@/lib/signals";

type LayerCfg = {
  z: number;
  w: number;
  h: number;
  scale: number;
  speed: number;
  opacity: number;
  color: string;
  color2: string;
  seed: number;
};

// Two balanced additive haze layers (down from 3) using 2-octave fbm2 —
// preserves the exact toxic-green volumetric depth at less than half the GPU fill cost.
const LAYERS: LayerCfg[] = [
  { z: -6.5, w: 44, h: 27, scale: 2.2, speed: 0.55, opacity: 0.24, color: "#063a27", color2: "#108256", seed: 0.0 },
  { z: -2.2, w: 32, h: 20, scale: 3.0, speed: 1.05, opacity: 0.19, color: "#0a6240", color2: "#2bd694", seed: 4.7 },
];

export default function VolumetricFog() {
  const { group, materials } = useMemo(() => {
    const g = new THREE.Group();
    const mats: THREE.ShaderMaterial[] = [];

    for (const cfg of LAYERS) {
      const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 1, 1);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uEnergy: { value: 0 },
          uFlash: { value: 0 },
          uCollapse: { value: 0 },
          uOpacity: { value: cfg.opacity },
          uScale: { value: cfg.scale },
          uSpeed: { value: cfg.speed },
          uSeed: { value: cfg.seed },
          uColor: { value: new THREE.Color(cfg.color) },
          uColor2: { value: new THREE.Color(cfg.color2) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
        `,
        fragmentShader: /* glsl */ `
          precision mediump float;
          varying vec2 vUv;
          uniform float uTime, uEnergy, uFlash, uCollapse, uOpacity, uScale, uSpeed, uSeed;
          uniform vec3 uColor, uColor2;
          ${GLSL_SIMPLEX}
          ${GLSL_FBM2}
          void main(){
            vec2 c = vUv - 0.5;
            float dist = length(c);
            if (dist > 0.6) discard;
            float fall = smoothstep(0.6, 0.08, dist);

            float t = uTime * 0.06 * uSpeed;
            vec3 p = vec3(vUv * uScale, uSeed + t);
            p.x += t * 0.6;
            float n = fbm2(p) * 0.5 + 0.5;
            float wisp = n * sqrt(max(n, 0.0));

            float bright = 0.12 + uEnergy * 0.42 + uFlash * 0.55 + uCollapse * 0.32;
            vec3 col = mix(uColor, uColor2, n) * bright;

            float a = wisp * fall * uOpacity * (0.42 + uEnergy * 0.32 + uFlash * 0.5);
            gl_FragColor = vec4(col, max(a, 0.0));
          }
        `,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.z = cfg.z;
      mesh.renderOrder = 2;
      g.add(mesh);
      mats.push(mat);
    }
    return { group: g, materials: mats };
  }, []);

  useEffect(() => {
    return () => {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
      materials.forEach((m) => m.dispose());
    };
  }, [group, materials]);

  useFrame(() => {
    const time = signals.time;
    const energy = signals.energy;
    const flash = signals.flash;
    const collapse = signals.collapse;
    for (let i = 0; i < materials.length; i++) {
      const u = materials[i].uniforms;
      u.uTime.value = time;
      u.uEnergy.value = energy;
      u.uFlash.value = flash;
      u.uCollapse.value = collapse;
    }
  });

  return <primitive object={group} />;
}
