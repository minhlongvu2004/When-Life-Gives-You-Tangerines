// Small shared pieces for the 3D tangerine: easing, canvas textures and glossy basic shapes.

import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export type V3 = [number, number, number];

export const COLOR = { ink: "#2A1710", cream: "#FFF6EE", brown: "#5B4638", gold: "#FFC04A", skin: "#F47A22", tear: "#8FD3F7", mouth: "#5A1C10" };

/** Frame-rate independent smoothing: how far to move towards a target this frame. */
export const damp = (dt: number, k: number) => 1 - Math.exp(-Math.min(dt, 0.05) * k);
/** 0..1 with a little overshoot, for things that pop in. */
export const back = (p: number) => (p >= 1 ? 1 : p <= 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);
/** One hump: 0 at both ends, 1 in the middle. */
export const bump = (q: number) => (q > 0 && q < 1 ? Math.sin(q * Math.PI) : 0);
/** Steady pseudo-random 0..1, so the skin looks the same every time. */
export const hash = (i: number, k = 0) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const Gloss = ({ color, rough = 0.28 }: { color: string; rough?: number }) => (
  <meshPhysicalMaterial color={color} roughness={rough} clearcoat={0.85} clearcoatRoughness={0.18} />
);

export const Box = ({ size, at, color, round = 0.06, turn }: { size: V3; at?: V3; color: string; round?: number; turn?: V3 }) => (
  <RoundedBox args={size} radius={Math.min(round, Math.min(...size) / 2.1)} smoothness={4} position={at} rotation={turn} castShadow>
    <Gloss color={color} />
  </RoundedBox>
);

/** A cylinder: [top radius, bottom radius, height]. */
export const Rod = ({ size, at, turn, color, sides = 34 }: { size: V3; at?: V3; turn?: V3; color: string; sides?: number }) => (
  <mesh position={at} rotation={turn} castShadow>
    <cylinderGeometry args={[...size, sides]} />
    <Gloss color={color} />
  </mesh>
);
