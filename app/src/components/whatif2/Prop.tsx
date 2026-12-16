// What the tangerine wears, holds or drives for each choice. Named groups are the parts acting.ts moves.

import type { ReactNode } from "react";
import * as THREE from "three";
import type { Role } from "@/lib/whatifScreen";
import { Box, canvasTexture, COLOR, Gloss, Rod } from "./kit";

const { ink: INK, gold: GOLD, cream: CREAM, brown: BROWN } = COLOR;

let made: { sign: THREE.Texture; bill: THREE.Texture; tie: THREE.BufferGeometry } | null = null;
/** Built once, in the browser, and shared by both tangerines. */
function artwork() {
  if (made) return made;
  const sign = canvasTexture(128, 128, (c) => {
    c.fillStyle = "#fff";
    c.font = "900 104px Inter,'Segoe UI',sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("?", 64, 70);
  });
  const bill = canvasTexture(128, 192, (c) => {
    c.fillStyle = "#FFFDF9";
    c.fillRect(0, 0, 128, 192);
    c.fillStyle = "#E7B493";
    for (let i = 0; i < 6; i++) c.fillRect(18, 24 + i * 23, i % 2 ? 58 : 92, 9);
    c.fillStyle = "#D93B2A";
    c.fillRect(66, 164, 44, 14);
  });
  const s = new THREE.Shape();
  s.moveTo(-0.065, 0);
  s.lineTo(0.065, 0);
  s.lineTo(0.12, -0.34);
  s.lineTo(0, -0.47);
  s.lineTo(-0.12, -0.34);
  s.closePath();
  const tie = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 });
  return (made = { sign, bill, tie });
}

export function Prop({ kind }: { kind: Role }): ReactNode {
  switch (kind) {
    case "normal":
      return null;

    case "job":
      return (
        <>
          <group position={[0, -0.4, 0.96]} rotation={[0.42, 0, 0]}>
            <mesh geometry={artwork().tie} castShadow>
              <Gloss color="#2F4A6B" />
            </mesh>
            <Box size={[0.17, 0.13, 0.08]} at={[0, 0.04, 0.02]} color="#3C5D86" round={0.035} />
          </group>
          <group name="case" position={[1.3, -0.62, 0.5]} rotation={[0, -0.25, 0]}>
            <Box size={[0.84, 0.58, 0.24]} color="#8A5230" round={0.07} />
            <Box size={[0.86, 0.07, 0.26]} at={[0, 0.06, 0]} color="#6B3D22" round={0.03} />
            <Box size={[0.14, 0.13, 0.28]} at={[0, 0.05, 0]} color={GOLD} round={0.03} />
            <mesh position={[0, 0.3, 0]}>
              <torusGeometry args={[0.14, 0.035, 12, 26, Math.PI]} />
              <Gloss color="#6B3D22" />
            </mesh>
          </group>
        </>
      );

    case "move":
      return (
        <group name="box" position={[0, -0.64, 1.16]}>
          <Box size={[0.86, 0.6, 0.56]} color="#DCA36B" round={0.03} />
          <Box size={[0.14, 0.615, 0.575]} color="#F4DAB8" round={0.02} />
          <Box size={[0.22, 0.05, 0.02]} at={[0.24, -0.1, 0.29]} color="#B97C46" round={0.01} />
        </group>
      );

    case "car":
      return (
        <group position={[0, -0.68, 0.78]}>
          <Box size={[2.5, 0.46, 1.15]} at={[0, -0.02, 0]} color="#2F7FB8" round={0.22} />
          <Box size={[2.3, 0.14, 0.2]} at={[0, -0.2, 0.55]} color="#E9EEF1" round={0.06} />
          <Box size={[0.5, 0.12, 0.05]} at={[0, -0.02, 0.58]} color="#1E5A86" round={0.04} />
          {[-0.9, 0.9].map((x) => (
            <group key={x}>
              <mesh position={[x, 0.04, 0.56]} scale={[1, 1, 0.45]}>
                <sphereGeometry args={[0.16, 28, 20]} />
                <meshPhysicalMaterial color="#FFF4CF" emissive="#FFDF8A" emissiveIntensity={0.5} roughness={0.1} clearcoat={1} />
              </mesh>
              <Rod size={[0.27, 0.27, 0.3]} at={[x, -0.14, 0.14]} turn={[0, 0, Math.PI / 2]} color="#2B2522" />
            </group>
          ))}
          <group position={[0, 0.2, 0.38]} rotation={[-0.5, 0, 0]}>
            <group name="wheel">
              <mesh castShadow>
                <torusGeometry args={[0.22, 0.04, 16, 44]} />
                <Gloss color={INK} />
              </mesh>
              <Box size={[0.4, 0.055, 0.05]} color={INK} round={0.02} />
              <mesh>
                <sphereGeometry args={[0.075, 20, 16]} />
                <Gloss color={GOLD} />
              </mesh>
            </group>
          </group>
        </group>
      );

    case "house":
      return (
        <group name="key" position={[1.28, 0.2, 0.68]} rotation={[0, -0.2, 0.18]}>
          <mesh position={[0, 0.62, 0]} castShadow>
            <torusGeometry args={[0.19, 0.07, 16, 36]} />
            <Gloss color={GOLD} />
          </mesh>
          <Rod size={[0.06, 0.06, 0.62]} at={[0, 0.17, 0]} color={GOLD} />
          <Box size={[0.2, 0.08, 0.08]} at={[0.12, -0.02, 0]} color={GOLD} round={0.02} />
          <Box size={[0.15, 0.08, 0.08]} at={[0.1, 0.12, 0]} color={GOLD} round={0.02} />
          <group name="tag" position={[-0.02, -0.5, 0.02]} rotation={[0, 0, -0.18]}>
            <Box size={[0.46, 0.36, 0.14]} color={CREAM} round={0.04} />
            <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, Math.PI, 0]} scale={[1, 1, 0.75]} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 0.2, 3]} />
              <Gloss color="#D94A32" />
            </mesh>
            <Box size={[0.12, 0.2, 0.03]} at={[0, -0.07, 0.08]} color={BROWN} round={0.02} />
          </group>
        </group>
      );

    case "school":
      return (
        <>
          <group name="cap" position={[0, 0.9, 0.03]} rotation={[0.1, 0.35, 0.04]}>
            <Rod size={[0.47, 0.5, 0.26]} color="#2B2A33" />
            <Box size={[1.22, 0.06, 1.22]} at={[0, 0.16, 0]} color="#34333F" round={0.02} />
            <Rod size={[0.012, 0.012, 0.42]} at={[0.56, -0.02, 0.5]} color={GOLD} sides={8} />
            <mesh position={[0.56, -0.28, 0.5]}>
              <coneGeometry args={[0.06, 0.17, 16]} />
              <Gloss color={GOLD} />
            </mesh>
          </group>
          <group name="book" position={[1.16, -0.34, 0.86]} rotation={[0.1, -0.35, 0.12]}>
            <Box size={[0.56, 0.72, 0.17]} color="#3F8F63" round={0.03} />
            <Box size={[0.52, 0.67, 0.13]} at={[0.035, 0, 0]} color="#FFFBF3" round={0.01} />
            <Box size={[0.3, 0.07, 0.02]} at={[0, 0.16, 0.09]} color={GOLD} round={0.01} />
          </group>
        </>
      );

    case "side":
      return (
        <>
          <group position={[0, -0.43, 0.96]} rotation={[0.42, 0, 0]}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.15, 0, 0]} rotation={[0, 0, (s * Math.PI) / 2]} scale={[1, 1, 0.5]} castShadow>
                <coneGeometry args={[0.13, 0.26, 26]} />
                <Gloss color="#D93B2A" />
              </mesh>
            ))}
            <mesh>
              <sphereGeometry args={[0.06, 18, 14]} />
              <Gloss color="#B52C1E" />
            </mesh>
          </group>
          <group name="glass" position={[1.26, 0.14, 0.82]} rotation={[0, 0, -0.06]}>
            <mesh renderOrder={2}>
              <cylinderGeometry args={[0.24, 0.18, 0.62, 36, 1, true]} />
              <meshPhysicalMaterial color="#F2FAFD" transparent opacity={0.38} roughness={0.03} clearcoat={1} side={THREE.DoubleSide} />
            </mesh>
            <group name="juice" position={[0, -0.29, 0]}>
              <Rod size={[0.215, 0.17, 0.44]} at={[0, 0.22, 0]} color="#FF9A1F" />
            </group>
            <Rod size={[0.022, 0.022, 0.8]} at={[0.05, 0.2, 0]} turn={[0, 0, -0.2]} color="#E4483A" sides={12} />
            <mesh position={[-0.2, 0.3, 0]} rotation={[0, 0.3, 0]}>
              <torusGeometry args={[0.1, 0.035, 12, 24]} />
              <Gloss color="#FF8420" />
            </mesh>
          </group>
        </>
      );

    case "save":
      return (
        <>
          <group name="pig" position={[0, -0.64, 1.2]}>
            <mesh scale={[0.5, 0.37, 0.36]} castShadow>
              <sphereGeometry args={[1, 44, 34]} />
              <Gloss color="#FF9DB0" />
            </mesh>
            <Rod size={[0.12, 0.13, 0.12]} at={[0, -0.02, 0.36]} turn={[Math.PI / 2, 0, 0]} color="#F47E97" sides={28} />
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh position={[s * 0.04, -0.02, 0.425]}>
                  <sphereGeometry args={[0.02, 10, 8]} />
                  <Gloss color={BROWN} />
                </mesh>
                <mesh position={[s * 0.17, 0.1, 0.3]}>
                  <sphereGeometry args={[0.035, 14, 12]} />
                  <Gloss color={INK} />
                </mesh>
                <mesh position={[s * 0.27, 0.3, 0.1]} rotation={[0.2, 0, -s * 0.5]}>
                  <coneGeometry args={[0.1, 0.2, 18]} />
                  <Gloss color="#F47E97" />
                </mesh>
              </group>
            ))}
          </group>
          <group name="coin" position={[0, -0.28, 1.2]}>
            <Rod size={[0.15, 0.15, 0.045]} turn={[Math.PI / 2, 0, 0]} color={GOLD} />
          </group>
        </>
      );

    case "spend":
      return (
        <>
          <group name="bill" position={[-0.52, -0.5, 1.16]} rotation={[0, 0.1, 0.05]}>
            <mesh position={[0, 0.16, 0]} castShadow>
              <boxGeometry args={[0.5, 0.32, 0.015]} />
              <meshStandardMaterial map={artwork().bill} roughness={0.8} />
            </mesh>
            <group name="off" position={[0, -0.16, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.5, 0.32, 0.015]} />
                <meshStandardMaterial map={artwork().bill} roughness={0.8} />
              </mesh>
            </group>
          </group>
          <group name="scissors" position={[0.34, -0.5, 1.26]} rotation={[0, 0, Math.PI / 2]}>
            {[1, -1].map((s) => (
              <group key={s} name={s > 0 ? "up" : "down"}>
                <mesh position={[s * 0.03, 0.4, s * 0.02]} castShadow>
                  <boxGeometry args={[0.1, 0.8, 0.03]} />
                  <meshPhysicalMaterial color="#DDE3E6" metalness={0.5} roughness={0.2} clearcoat={1} />
                </mesh>
                <mesh position={[-s * 0.12, -0.24, 0]} castShadow>
                  <torusGeometry args={[0.13, 0.045, 14, 30]} />
                  <Gloss color="#D93B2A" />
                </mesh>
              </group>
            ))}
            <mesh>
              <sphereGeometry args={[0.05, 14, 12]} />
              <Gloss color={GOLD} />
            </mesh>
          </group>
        </>
      );

    case "custom":
      return (
        <group name="sign" position={[1.28, 0.28, 0.56]} rotation={[0, -0.15, -0.06]}>
          <Rod size={[0.035, 0.035, 1]} at={[0, -0.16, 0]} color="#C98B52" sides={14} />
          <Rod size={[0.38, 0.38, 0.09]} at={[0, 0.5, 0]} turn={[Math.PI / 2, 0, 0]} color="#3F8F63" />
          {[0, Math.PI].map((turn) => (
            <mesh key={turn} position={[0, 0.5, turn ? -0.052 : 0.052]} rotation={[0, turn, 0]}>
              <planeGeometry args={[0.56, 0.56]} />
              <meshBasicMaterial map={artwork().sign} transparent depthWrite={false} />
            </mesh>
          ))}
        </group>
      );
  }
}
