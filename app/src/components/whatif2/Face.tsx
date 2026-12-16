// The tangerine's face in 3D: the same moods as the Engine page's character, plus "sad" for debt.

import { useMemo, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import type { Mood, Role } from "@/lib/whatifScreen";
import { Box, COLOR, type V3 } from "./kit";

/** Sits a feature on the peel at (x, y), facing outwards. */
export function OnPeel({ x, y, up = 0.01, children }: { x: number; y: number; up?: number; children: ReactNode }) {
  const [at, facing] = useMemo(() => {
    const z = Math.sqrt(Math.max(0, 1 - x * x - (y / 0.92) ** 2));
    const n = new THREE.Vector3(x, y / 0.92 ** 2, z).normalize();
    return [new THREE.Vector3(x, y, z).addScaledVector(n, up), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)];
  }, [x, y, up]);
  return (
    <group position={at} quaternion={facing}>
      {children}
    </group>
  );
}

const grin = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0);
  s.quadraticCurveTo(0, 0.045, 0.2, 0);
  s.bezierCurveTo(0.19, -0.2, 0.08, -0.25, 0, -0.25);
  s.bezierCurveTo(-0.08, -0.25, -0.19, -0.2, -0.2, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 24 });
})();

const Line = ({ length, at, turn }: { length: number; at?: V3; turn: number }) => (
  <mesh position={at} rotation={[0, 0, turn]}>
    <capsuleGeometry args={[0.024, length, 8, 14]} />
    <meshStandardMaterial color={COLOR.ink} />
  </mesh>
);

const Curve = ({ r, sweep, down }: { r: number; sweep: number; down?: boolean }) => (
  <mesh rotation={[0, 0, (down ? Math.PI / 2 : -Math.PI / 2) - sweep / 2]}>
    <torusGeometry args={[r, 0.026, 14, 30, sweep]} />
    <meshStandardMaterial color={COLOR.ink} roughness={0.4} />
  </mesh>
);

const Drop = ({ size }: { size: number }) => (
  <group scale={[size, size, size * 0.7]}>
    <mesh>
      <sphereGeometry args={[1, 24, 18]} />
      <meshPhysicalMaterial color={COLOR.tear} roughness={0.05} clearcoat={1} />
    </mesh>
    <mesh position={[0, 1.05, 0]}>
      <coneGeometry args={[0.8, 1.6, 24]} />
      <meshPhysicalMaterial color={COLOR.tear} roughness={0.05} clearcoat={1} />
    </mesh>
  </group>
);

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case "happy":
      return (
        <>
          <mesh geometry={grin}>
            <meshStandardMaterial color={COLOR.mouth} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.175, 0.022]} scale={[0.105, 0.06, 0.012]}>
            <sphereGeometry args={[1, 24, 16]} />
            <meshStandardMaterial color="#FF7B6B" roughness={0.45} />
          </mesh>
        </>
      );
    case "ok":
      return (
        <group position={[0, 0.12, 0.01]}>
          <Curve r={0.16} sweep={1.8} />
        </group>
      );
    case "cool":
      return (
        <group position={[0.02, 0.1, 0.01]} rotation={[0, 0, 0.16]}>
          <Curve r={0.15} sweep={1.5} />
        </group>
      );
    case "worried":
      return <Line length={0.17} at={[0, 0.02, 0.01]} turn={Math.PI / 2 + 0.12} />;
    case "sad":
      return (
        <group position={[0, -0.12, 0.01]}>
          <Curve r={0.14} sweep={2.1} down />
        </group>
      );
    default: // panic
      return (
        <mesh position={[0, -0.04, 0]} scale={[0.1, 0.14, 0.03]}>
          <sphereGeometry args={[1, 28, 20]} />
          <meshStandardMaterial color={COLOR.mouth} roughness={0.5} />
        </mesh>
      );
  }
}

const Sunglasses = () => (
  <group position={[0, 0.2, 0.98]}>
    {[-1, 1].map((s) => (
      <group key={s} position={[s * 0.32, 0, -0.03]} rotation={[0, s * 0.32, 0]}>
        <Box size={[0.42, 0.26, 0.06]} color="#1F1A17" round={0.1} />
        <Box size={[0.12, 0.025, 0.01]} at={[-0.08, 0.06, 0.035]} color="#FFFFFF" round={0.01} />
      </group>
    ))}
    <Box size={[0.26, 0.05, 0.05]} at={[0, 0.04, 0.02]} color="#1F1A17" round={0.02} />
  </group>
);

/** `eyes` is moved by the caller to look around; each eye's first child is squashed to blink. */
export function Face({ mood, kind, eyes, blush }: { mood: Mood; kind: Role; eyes: RefObject<THREE.Group | null>; blush: THREE.Texture }) {
  const brows = mood === "sad" || mood === "worried" || mood === "panic";
  return (
    <>
      <group ref={eyes}>
        {[-1, 1].map((s) => (
          <OnPeel key={s} x={s * 0.33} y={0.2} up={0}>
            <group visible={mood !== "cool"} scale={mood === "panic" ? 1.28 : 1}>
              <mesh scale={[0.125, 0.165, 0.06]}>
                <sphereGeometry args={[1, 34, 26]} />
                <meshPhysicalMaterial color={COLOR.ink} roughness={0.08} clearcoat={1} />
              </mesh>
              <mesh position={[0.04, 0.065, 0.052]} scale={[0.042, 0.048, 0.014]}>
                <sphereGeometry args={[1, 18, 14]} />
                <meshBasicMaterial color="#fff" />
              </mesh>
              <mesh position={[-0.042, -0.06, 0.054]} scale={[0.02, 0.022, 0.01]}>
                <sphereGeometry args={[1, 14, 10]} />
                <meshBasicMaterial color="#fff" />
              </mesh>
            </group>
          </OnPeel>
        ))}
      </group>
      {[-1, 1].map((s) => (
        <OnPeel key={s} x={s * 0.57} y={-0.03} up={0.025}>
          <mesh scale={[1.15, 0.8, 1]}>
            <circleGeometry args={[0.17, 36]} />
            <meshBasicMaterial map={blush} transparent depthWrite={false} />
          </mesh>
        </OnPeel>
      ))}
      {brows &&
        [-1, 1].map((s) => (
          <OnPeel key={s} x={s * 0.33} y={mood === "panic" ? 0.52 : 0.45} up={0.015}>
            <Line length={0.15} turn={Math.PI / 2 - s * 0.34} />
          </OnPeel>
        ))}
      {/* in the car the smile sits a touch higher, clear of the steering wheel */}
      <OnPeel x={0} y={(mood === "happy" ? 0.03 : -0.06) + (kind === "car" ? 0.05 : 0)} up={0.012}>
        <Mouth mood={mood} />
      </OnPeel>
      {mood === "cool" && <Sunglasses />}
      {(mood === "worried" || mood === "panic") && (
        <OnPeel x={0.68} y={0.4} up={0.03}>
          <Drop size={0.07} />
        </OnPeel>
      )}
      {mood === "sad" && (
        <OnPeel x={0.46} y={0} up={0.03}>
          <Drop size={0.065} />
        </OnPeel>
      )}
    </>
  );
}
