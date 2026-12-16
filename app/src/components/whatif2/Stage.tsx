"use client";

// The 3D stage: one tangerine for today, or two acting out a choice. The camera never moves.

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type { Future } from "@/lib/whatif/simulate";
import { balanceAt, clamp, ease, monthAt, moodAt, type Mood, type Role } from "@/lib/whatifScreen";
import { act, ENTERS, HANDS, WAITS } from "./acting";
import { Face, OnPeel } from "./Face";
import { groundY, spread, unitOf, type Frame } from "./frame";
import { back, bump, canvasTexture, COLOR, damp, Gloss, hash, type V3 } from "./kit";
import { Prop } from "./Prop";

/** `t` is seconds since the act began. `month` follows it while playing, or stays where the time bar was dragged. */
export type Clock = RefObject<{ t: number; month: number; playing: boolean }>;

const FOV = 22;
const FEET = 1.48; // the body's centre sits this far above the ground

/* ------------------------------------------------ skin, built once */

interface Skin {
  peel: THREE.BufferGeometry;
  leaf: THREE.BufferGeometry;
  pores: THREE.Texture;
  blush: THREE.Texture;
  spot: THREE.Texture;
}
let skin: Skin | null = null;

function getSkin(): Skin {
  if (skin) return skin;
  const peel = new THREE.SphereGeometry(1, 120, 90);
  const pos = peel.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color("#FFA94F");
  const mid = new THREE.Color("#FF8424");
  const low = new THREE.Color("#EE6410");
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const th = Math.acos(clamp(v.y, -1, 1));
    // dimples at the stem and the base
    const k = 1 - 0.075 * Math.exp(-(th * th) / 0.03) - 0.04 * Math.exp(-((Math.PI - th) ** 2) / 0.06);
    pos.setXYZ(i, v.x * k, v.y * k * 0.92, v.z * k);
    c.lerpColors(mid, v.y > 0 ? top : low, Math.abs(v.y)).toArray(colors, i * 3);
  }
  peel.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  peel.computeVertexNormals();

  // a curved leaf with a fold down the middle
  const leaf = new THREE.PlaneGeometry(1, 1, 36, 14);
  const lp = leaf.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const u = lp.getX(i) + 0.5;
    const w = lp.getY(i) * 2;
    const half = 0.2 * Math.sin(Math.PI * Math.pow(u, 0.72));
    lp.setXYZ(i, u * 0.74, w * half + 0.1 * Math.sin(u * Math.PI), 0.16 * Math.sin(u * Math.PI) + Math.abs(w) * half * 0.35);
  }
  leaf.computeVertexNormals();

  const pores = canvasTexture(
    1024,
    512,
    (x) => {
      x.fillStyle = "#999";
      x.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 5200; i++) {
        x.fillStyle = `rgba(60,60,60,${0.2 + hash(i, 4) * 0.3})`;
        x.beginPath();
        x.arc(hash(i, 1) * 1024, hash(i, 2) * 512, 1 + hash(i, 3) * 1.8, 0, 7);
        x.fill();
      }
    },
    false,
  );
  const soft = (rgb: string, alpha: number) =>
    canvasTexture(128, 128, (x) => {
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, `rgba(${rgb},${alpha})`);
      g.addColorStop(0.45, `rgba(${rgb},${alpha})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    });
  return (skin = { peel, leaf, pores, blush: soft("255,78,70", 0.62), spot: soft("86,56,22", 0.8) });
}

/* ------------------------------------------------ the tangerine */

/** One bendy arm from the body to wherever the hand is this frame. */
function Arm({ side, to }: { side: -1 | 1; to: THREE.Vector3 }) {
  const hand = useRef<THREE.Mesh>(null);
  const last = useRef(new THREE.Vector3(99, 0, 0));
  const build = () => {
    const from = new THREE.Vector3(side * 0.86, -0.22, 0.32);
    const bend = from.clone().lerp(to, 0.5);
    bend.x += side * 0.16;
    bend.y -= 0.08;
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, bend, to.clone()]), 20, 0.075, 12);
  };
  const tube = useMemo(build, []); // eslint-disable-line react-hooks/exhaustive-deps -- reshaped in place below
  useEffect(() => () => tube.dispose(), [tube]);
  useFrame(() => {
    if (last.current.distanceToSquared(to) < 1e-7) return;
    last.current.copy(to);
    const next = build();
    for (const name of ["position", "normal"] as const) {
      const a = tube.attributes[name] as THREE.BufferAttribute;
      a.copyArray(next.attributes[name].array);
      a.needsUpdate = true;
    }
    next.dispose();
    hand.current?.position.copy(to);
  });
  return (
    <>
      <mesh geometry={tube} castShadow frustumCulled={false}>
        <meshPhysicalMaterial color={COLOR.skin} roughness={0.4} clearcoat={0.5} />
      </mesh>
      <mesh ref={hand} castShadow>
        <sphereGeometry args={[0.135, 28, 22]} />
        <meshPhysicalMaterial color={COLOR.skin} roughness={0.35} clearcoat={0.6} />
      </mesh>
    </>
  );
}

const FRESH = new THREE.Color("#ffffff");
const ROTTEN = new THREE.Color("#B08A62");
const LEAF = new THREE.Color("#45A552");
const WILTED = new THREE.Color("#8F8A45");
/** Rot spots: x, y, radius. */
const ROT: V3[] = [[-0.55, -0.42, 0.2], [0.62, 0.36, 0.17], [0.46, -0.6, 0.14], [-0.5, 0.56, 0.12], [-0.8, 0.12, 0.13], [0.82, -0.2, 0.12]];

interface Rest {
  o: THREE.Object3D;
  p: THREE.Vector3;
  r: THREE.Euler;
  s: THREE.Vector3;
}

interface TangyProps {
  f: Future;
  h: number;
  kind: Role;
  /** −1 left, 0 alone in the middle, 1 right */
  side: -1 | 0 | 1;
  /** months the good news is late, and the share of it that arrives */
  late: number;
  share: number;
  clock: Clock;
  still: boolean;
  frame: Frame;
  onReplay: () => void;
}

function Tangy({ f, h, kind, side, late, share, clock, still, frame, onReplay }: TangyProps) {
  const look = getSkin();
  const canvas = useThree((s) => s.size);
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const feet = useRef<THREE.Group>(null);
  const prop = useRef<THREE.Group>(null);
  const leaf = useRef<THREE.Group>(null);
  const spots = useRef<THREE.Group>(null);
  const peelMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const leafMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const [left, right] = useMemo(() => HANDS[kind].map((v) => new THREE.Vector3(...v)), [kind]);

  const m = f.input.m;
  const [mood, setMood] = useState<Mood>(() => moodAt(m, m.B, 0));
  const live = useRef({ mood, squish: 0, speed: 0, sad: 0, hopping: false });
  const event = f.input.compiled.events[0]?.at;
  const graduates = kind === "school" && event !== undefined && event <= h;

  // remember where every moving part rests, so each frame starts from there
  const parts = useRef(new Map<string, Rest>());
  useEffect(() => {
    const found = new Map<string, Rest>();
    prop.current?.traverse((o) => {
      if (o.name) found.set(o.name, { o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() });
    });
    parts.current = found;
  }, [kind]);
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );

  useFrame((state, raw) => {
    const dt = Math.min(raw, 0.04);
    const q = live.current;
    const T = still ? 0 : state.clock.elapsedTime + (side > 0 ? 1.3 : 0);
    const now = clock.current.t;
    const cue = now - (WAITS.includes(kind) ? Math.min(1.5, late * 0.5) : 0);

    // the face follows the counting dollars
    const month = kind === "normal" ? 0 : Math.min(h, clock.current.month);
    const next = moodAt(m, balanceAt(f, month), month);
    if (next !== q.mood) {
      q.mood = next;
      setMood(next);
      if (now > 0.1 && !still) q.speed -= 1.6;
    }
    q.speed += (-q.squish * 190 - q.speed * 11) * dt;
    q.squish += q.speed * dt;
    const blue = next === "sad" ? 1 : next === "worried" && month > 0 ? 0.3 : 0;
    q.sad += (blue - q.sad) * (now < 0.05 || still ? 1 : damp(dt, 4));

    // act it out, starting from where everything rests
    parts.current.forEach(({ o, p, r, s }) => {
      o.position.copy(p);
      o.rotation.copy(r);
      o.scale.copy(s);
    });
    left.set(...HANDS[kind][0]);
    right.set(...HANDS[kind][1]);
    const x = side * spread(frame);
    const pose = act(kind, cue, T, {
      dir: side || 1,
      sad: q.sad,
      share,
      graduates,
      far: Math.max(7.6, canvas.width / unitOf(frame) / 2 - Math.abs(x) + 2.3),
      left,
      right,
      rightRest: HANDS[kind][1],
      part: (name) => parts.current.get(name)?.o,
    });

    const enters = ENTERS.includes(kind);
    const hq = enters || still ? 1 : now / 0.55;
    const hop = bump(hq) * 0.5;
    if (hq < 1) q.hopping = true;
    else if (q.hopping) {
      q.hopping = false;
      q.speed -= 3;
    }
    const breath = still ? 0 : Math.sin(T * 1.9) * 0.012;
    const big = (kind === "normal" ? 1.62 : 1.42) * (1 - 0.13 * q.sad);
    const tall = 1 + q.squish * 0.5 + breath + hop * 0.05;
    const wide = big * (1 - (tall - 1) * 0.6);
    const r = root.current!;
    r.position.set(x + pose.off, groundY(canvas.height, frame) + FEET - (kind === "normal" ? 0.04 : 0) + hop + pose.lift * 1.42, 0);
    r.rotation.set(0, pose.yaw, pose.roll);
    r.scale.set(wide, big * tall, wide);
    feet.current!.children.forEach((o, i) => {
      const phase = pose.step + (i ? Math.PI : 0);
      const y = -0.94 - (pose.lift + hop / 1.42) * 0.5 + Math.max(0, Math.sin(phase)) * 0.16 * pose.walk;
      o.position.set(i ? 0.36 : -0.36, y, 0.3 + Math.cos(phase) * 0.22 * pose.walk);
    });

    // look at the cursor
    const px = state.pointer.x;
    const py = state.pointer.y;
    const b = body.current!.rotation;
    b.y += (px * 0.2 - x * 0.035 - b.y) * damp(dt, 5);
    b.x += (-py * 0.08 + 0.07 * q.sad + pose.nod - pose.look * 0.09 - b.x) * damp(dt, 5);
    eyes.current!.position.set(px * 0.025, py * 0.018 - q.sad * 0.012 + clamp(pose.look, -1, 1) * 0.03, 0);
    const lid = (!still && T % 3.9 < 0.12 ? 0.08 : 1) * (q.mood === "panic" ? 1.28 : 1);
    eyes.current!.children.forEach((eye) => {
      eye.children[0].scale.y = lid;
    });

    prop.current!.scale.setScalar(enters ? 1 : Math.max(0.001, back(clamp((now - 0.1) / 0.45, 0, 1))));
    leaf.current!.rotation.z = 0.28 - q.sad * 0.85 + breath * 4 - q.squish * 0.6;
    peelMat.current!.color.lerpColors(FRESH, ROTTEN, q.sad * 0.9);
    peelMat.current!.clearcoat = 1 - q.sad * 0.75;
    leafMat.current!.color.lerpColors(LEAF, WILTED, q.sad);
    spots.current!.visible = q.sad > 0.4;
    spots.current!.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (mat) mat.opacity = ease(0.4, 1, q.sad);
    });
  });

  return (
    <group
      ref={root}
      onClick={() => {
        live.current.speed -= 4;
        onReplay();
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      {/* on the Engine page it has no arms or feet, so today it doesn't either */}
      <group ref={feet} visible={kind !== "normal"}>
        {[0, 1].map((i) => (
          <mesh key={i} scale={[0.25, 0.13, 0.34]} castShadow>
            <sphereGeometry args={[1, 30, 22]} />
            <meshPhysicalMaterial color={COLOR.skin} roughness={0.4} clearcoat={0.5} />
          </mesh>
        ))}
      </group>
      <group ref={body}>
        <mesh geometry={look.peel} castShadow>
          <meshPhysicalMaterial
            ref={peelMat}
            vertexColors
            bumpMap={look.pores}
            bumpScale={0.9}
            roughness={0.34}
            clearcoat={1}
            clearcoatRoughness={0.16}
            emissive="#FF5A00"
            emissiveIntensity={0.1}
          />
        </mesh>
        <group ref={spots} visible={false}>
          {ROT.map(([x, y, r]) => (
            <OnPeel key={x} x={x} y={y} up={0.022}>
              <mesh>
                <circleGeometry args={[r, 32]} />
                <meshBasicMaterial map={look.spot} transparent depthWrite={false} />
              </mesh>
            </OnPeel>
          ))}
        </group>
        <Face mood={mood} kind={kind} eyes={eyes} blush={look.blush} />
        {kind !== "school" && (
          <mesh position={[0, 0.89, 0]} rotation={[0, 0, -0.1]} castShadow>
            <cylinderGeometry args={[0.035, 0.06, 0.2, 14]} />
            <Gloss color="#7A5230" />
          </mesh>
        )}
        {/* under the graduation cap, the leaf pokes out at the side */}
        <group ref={leaf} position={kind === "school" ? [0.38, 0.78, 0.2] : [0.01, 0.94, 0]}>
          <mesh geometry={look.leaf} rotation={[-0.5, -0.1, 0]} castShadow>
            <meshPhysicalMaterial ref={leafMat} color="#45A552" roughness={0.35} clearcoat={0.6} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <group ref={prop}>
          <Prop key={kind} kind={kind} />
        </group>
        {kind !== "normal" && (
          <>
            <Arm key={`l${kind}`} side={-1} to={left} />
            <Arm key={`r${kind}`} side={1} to={right} />
          </>
        )}
      </group>
    </group>
  );
}

/* ------------------------------------------------ the stage */

function Camera({ frame }: { frame: Frame }) {
  const camera = useThree((s) => s.camera);
  const height = useThree((s) => s.size.height);
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.fov = FOV;
    c.near = 1;
    c.far = 200;
    c.position.set(0, 0.5, height / unitOf(frame) / (2 * Math.tan((FOV * Math.PI) / 360)));
    c.lookAt(0, 0, 0);
    c.updateProjectionMatrix();
  }, [camera, height, frame]);
  return null;
}

function Ground({ frame }: { frame: Frame }) {
  const height = useThree((s) => s.size.height);
  return (
    <group position={[0, groundY(height, frame), 0]}>
      <ContactShadows resolution={768} scale={[22, 6]} blur={2.2} far={4} opacity={0.42} color="#8A3E12" />
    </group>
  );
}

function Ticker({ clock, h, still, onTick }: { clock: Clock; h: number; still: boolean; onTick: () => void }) {
  useFrame((_, dt) => {
    const c = clock.current;
    if (!still) c.t += Math.min(dt, 0.05);
    if (c.playing) {
      c.month = monthAt(c.t, h);
      c.playing = c.month < h;
    }
    onTick();
  }, -2);
  return null;
}

export interface StageProps {
  well: Future;
  bad: Future;
  h: number;
  kind: Role;
  clock: Clock;
  still: boolean;
  frame: Frame;
  onTick: () => void;
  onReplay: () => void;
}

export default function Stage({ well, bad, h, kind, clock, still, frame, onTick, onReplay }: StageProps) {
  const shared = { h, kind, clock, still, frame, onReplay };
  const late = Math.max(0, bad.input.a.delayMonths - well.input.a.delayMonths);
  return (
    <Canvas shadows dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, toneMapping: THREE.NoToneMapping }} aria-hidden>
      <Camera frame={frame} />
      <Ticker clock={clock} h={h} still={still} onTick={onTick} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[-4, 8, 9]}
        intensity={1.7}
        color="#FFF4E6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-radius={6}
      />
      <directionalLight position={[6, 3, -6]} intensity={0.9} color="#FFC07A" />
      <Environment resolution={256} frames={1} environmentIntensity={0.55}>
        <color attach="background" args={["#ffeede"]} />
        <Lightformer form="rect" intensity={4} position={[-4, 5, 5]} scale={[4, 2.4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} position={[6, 1, 3]} scale={[1, 5, 1]} target={[0, 0, 0]} />
      </Environment>
      {kind === "normal" ? (
        <Tangy key={`today-${well.input.m.id}`} {...shared} f={well} side={0} late={0} share={1} />
      ) : (
        <>
          <Tangy key={`well-${well.input.m.id}`} {...shared} f={well} side={-1} late={0} share={well.input.a.upsidePct / 100} />
          <Tangy key={`bad-${well.input.m.id}`} {...shared} f={bad} side={1} late={late} share={bad.input.a.upsidePct / 100} />
        </>
      )}
      <Ground frame={frame} />
    </Canvas>
  );
}
