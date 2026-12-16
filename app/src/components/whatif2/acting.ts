// How the tangerine acts each choice out. `a` is seconds since its cue, `T` is the running clock for small loops.
// What differs between the two futures is read from the simulator: how late the good news is, and how much of it arrives.

import type { Object3D, Vector3 } from "three";
import { clamp, ease, type Role } from "@/lib/whatifScreen";
import { back, bump, type V3 } from "./kit";

/** Whole-body movement for this frame. The props and hands are moved in place. */
export interface Pose {
  /** sideways, from its spot */
  off: number;
  lift: number;
  yaw: number;
  roll: number;
  nod: number;
  /** walking: phase, and how much (0..1) */
  step: number;
  walk: number;
  /** eyes up (+) or down (−) */
  look: number;
}

export interface Cast {
  /** −1 comes in from the left, 1 from the right */
  dir: number;
  /** 0 fine .. 1 in debt */
  sad: number;
  /** share of the expected gain that arrives (1 = all) */
  share: number;
  /** the course finishes inside the timeframe */
  graduates: boolean;
  /** how far away is off screen */
  far: number;
  left: Vector3;
  right: Vector3;
  rightRest: V3;
  part: (name: string) => Object3D | undefined;
}

/** Where the hands rest for each choice. */
export const HANDS: Record<Role, [V3, V3]> = {
  normal: [[-1.22, -0.25, 0.42], [1.22, -0.25, 0.42]],
  job: [[-1.28, 0.16, 0.42], [1.26, -0.2, 0.45]],
  move: [[-0.5, -0.5, 1.2], [0.5, -0.5, 1.2]],
  car: [[-0.25, -0.43, 1.17], [0.25, -0.43, 1.17]],
  house: [[-1.22, -0.28, 0.4], [1.24, 0.12, 0.6]],
  school: [[-1.22, -0.25, 0.42], [1.12, -0.36, 0.72]],
  side: [[-1.22, -0.25, 0.42], [1.2, 0.02, 0.62]],
  save: [[-0.56, -0.56, 1.22], [0.56, -0.56, 1.22]],
  spend: [[-0.76, -0.42, 1.08], [0.6, -0.5, 1.18]],
  custom: [[-1.22, -0.25, 0.42], [1.24, 0.02, 0.5]],
};

/** These come in from off screen; the others hop on the spot. */
export const ENTERS: Role[] = ["job", "move", "car"];
/** These start late in the bad future, because the good news does. */
export const WAITS: Role[] = ["job", "school", "side", "save", "spend", "custom"];

const easeOut = (q: number) => 1 - (1 - clamp(q, 0, 1)) ** 3;
const mix = (a: number, b: number, q: number) => a + (b - a) * q;

function nudge(o: Object3D | undefined, x: number, y: number, z = 0) {
  if (!o) return;
  o.position.x += x;
  o.position.y += y;
  o.position.z += z;
}

export function act(kind: Role, a: number, T: number, c: Cast): Pose {
  const p: Pose = { off: 0, lift: 0, yaw: 0, roll: 0, nod: 0, step: 0, walk: 0, look: 0 };
  const { part, left, right, sad, dir } = c;
  const glad = 1 - sad;
  /** keep a held thing in the right hand */
  const hold = (o: Object3D | undefined) => nudge(o, right.x - c.rightRest[0], right.y - c.rightRest[1], right.z - c.rightRest[2]);
  const walkIn = (secs: number) => {
    const w = clamp(a / secs, 0, 1);
    const e = w < 0.75 ? w * 1.18 : 0.885 + 0.115 * easeOut((w - 0.75) / 0.25);
    p.off = dir * c.far * (1 - Math.min(1, e));
    p.walk = a < 0 ? 0 : 1 - ease(0.86, 1, w);
    p.step = a * 12;
    p.yaw = -dir * 0.75 * p.walk;
    p.roll = Math.sin(p.step) * 0.075 * p.walk;
    p.lift = Math.abs(Math.sin(p.step)) * 0.09 * p.walk;
  };

  switch (kind) {
    case "normal":
      break;

    case "job": {
      // walks in to work and waves; in debt it stops waving and the briefcase hangs
      walkIn(2.1);
      const wave = a > 2.1 && (a < 4 || T % 5 < 1.3) ? glad : 0;
      left.x += Math.sin(a * 13) * 0.11 * wave;
      left.y += 0.3 * wave - 0.5 * sad - 0.3 * p.walk;
      left.z += Math.sin(p.step) * 0.3 * p.walk;
      right.y -= 0.12 * sad;
      right.z -= Math.sin(p.step) * 0.22 * p.walk;
      const o = part("case");
      hold(o);
      if (o) o.rotation.z += Math.sin(p.step + 0.6) * 0.2 * p.walk + Math.sin(T * 1.7) * 0.04;
      break;
    }

    case "move": {
      // carries the box in, then gives it a little toss
      walkIn(2.3);
      const q = a > 2.4 ? ((a - 2.4) % 3.6) / 0.75 : 0;
      const up = bump(q) * 0.42 * glad + Math.abs(Math.sin(p.step)) * 0.05 * p.walk - sad * 0.05;
      const o = part("box");
      nudge(o, 0, up);
      if (o) o.rotation.z += bump(q) * 0.16 * glad;
      left.y += Math.min(up, 0.16);
      right.y += Math.min(up, 0.16);
      p.lift += bump(q) * 0.03;
      break;
    }

    case "car": {
      // drives in, brakes and keeps the engine running; short of money, it sputters
      const w = clamp(a / 1.7, 0, 1);
      const speed = a < 0 ? 0 : (1 - w) ** 2;
      p.off = dir * c.far * (1 - easeOut(w));
      p.yaw = -dir * ease(0, 0.35, speed);
      p.roll = dir * 0.1 * bump((a - 1.1) / 0.8);
      p.lift = Math.abs(Math.sin(T * 19)) * 0.018 + bump(((T % 2.4) - 0.1) / 0.28) * 0.11 * clamp(sad * 2.2, 0, 1);
      const turn = -dir * speed * 1.4 + Math.sin(T * 1.3) * 0.32 * (1 - speed);
      const o = part("wheel");
      if (o) o.rotation.z += turn;
      left.y += turn * 0.22;
      right.y -= turn * 0.22;
      break;
    }

    case "house": {
      // tosses the key and catches it; in debt it just holds on
      const q = a > 0.8 ? ((a - 0.8) % 3.2) / 0.95 : 0;
      const up = bump(q) * glad;
      const key = part("key");
      const tag = part("tag");
      right.y += -0.32 * sad + bump(q * 4) * 0.12 * glad;
      hold(key);
      if (key) {
        key.position.y += up * 0.95;
        if (q > 0 && q < 1 && sad < 0.5) key.rotation.z += ease(0, 1, q) * Math.PI * 4;
      }
      if (tag) tag.rotation.z += Math.sin(T * 2.4) * 0.16;
      p.look = up;
      p.lift = up * 0.04;
      break;
    }

    case "school": {
      // studies; the cap only flies once the course is finished
      const read = 0.5 + 0.5 * Math.sin(a * 2.1);
      right.x -= 0.2;
      right.y += 0.04 + read * 0.07;
      right.z += 0.16;
      const book = part("book");
      hold(book);
      if (book) book.rotation.y -= 0.12 * read;
      const q = c.graduates && a > 2.6 ? ((a - 2.6) % 3.8) / 1.15 : 0;
      const up = bump(q);
      const cap = part("cap");
      if (cap) {
        cap.position.y += up * 1.05;
        if (q > 0 && q < 1) cap.rotation.y += ease(0, 1, q) * Math.PI * 4;
      }
      left.y += up * 0.75;
      p.look = up - (c.graduates ? 0 : 0.7);
      p.nod = c.graduates ? 0 : 0.05 + Math.sin(a * 2.1) * 0.05;
      p.lift = up * 0.12;
      break;
    }

    case "side": {
      // drinks its own juice, glass after glass; fewer sales means slower
      const per = 2.7 / Math.max(0.35, c.share);
      const q = a > 0.6 ? ((a - 0.6) % per) / 2.1 : 0;
      const sip = ease(0, 0.28, q) * (1 - ease(0.72, 1, q));
      right.x -= 1.04 * sip;
      right.y -= 0.76 * sip;
      right.z += 0.46 * sip;
      const glass = part("glass");
      hold(glass);
      if (glass) glass.rotation.z += 0.52 * sip;
      const juice = part("juice");
      if (juice) juice.scale.y = q < 1 ? 1 - 0.8 * ease(0.28, 0.72, q) : mix(0.2, 1, ease(1, 1.22, q));
      p.nod = -0.06 * sip;
      p.lift = bump((q - 1) / 0.25) * 0.1;
      break;
    }

    case "save": {
      // one coin at a time; the share they keep up with sets the pace
      const per = 1.15 / Math.max(0.3, c.share);
      const on = a > 0.6;
      const secs = Math.max(0, a - 0.6) % per;
      const fall = clamp(secs / 0.62, 0, 1);
      const coin = part("coin");
      if (coin) {
        coin.visible = on && fall < 1;
        coin.position.y += (1 - fall * fall) * 1.55;
        coin.rotation.y = fall * 9;
      }
      const hit = secs - 0.62;
      const squash = on && hit > 0 ? Math.exp(-hit * 7) * Math.sin(hit * 24) * 0.16 : 0;
      const fat = 1 + 0.16 * c.share * ease(0.5, 4, a);
      part("pig")?.scale.set(fat * (1 + squash), fat * (1 - squash), fat * (1 + squash));
      p.look = on ? 1 - fall * 1.7 : 0;
      break;
    }

    case "spend": {
      // snip, the rest of the bill drops, next bill
      const per = 1.9 / Math.max(0.3, c.share);
      const q = a > 0.7 ? ((a - 0.7) % per) / 1.9 : 0;
      const open = q < 0.3 ? 0.06 + 0.3 * Math.abs(Math.cos((q / 0.3) * Math.PI * 1.5)) : 0.34;
      const up = part("up");
      const down = part("down");
      if (up) up.rotation.z = -open;
      if (down) down.rotation.z = open;
      const off = part("off");
      const fall = clamp((q - 0.3) / 0.4, 0, 1);
      const next = clamp((q - 0.76) / 0.2, 0, 1);
      if (off && next === 0) {
        off.position.x -= fall * 0.16;
        off.position.y -= fall * fall * 1.1;
        off.rotation.z = fall * 1.5;
      }
      if (off) off.visible = fall < 1 || next > 0;
      part("bill")?.scale.setScalar(next > 0 ? Math.max(0.001, back(next)) : 1);
      const away = 0.2 * ease(0.3, 0.45, q) * (1 - ease(0.85, 1, q));
      nudge(part("scissors"), away, 0);
      right.x += away;
      p.look = -0.5;
      break;
    }

    case "custom": {
      const q = a > 0.7 ? (a - 0.7) % 3 : 0;
      const sign = part("sign");
      if (sign) {
        sign.rotation.y += ease(0, 1, q) * Math.PI * 2;
        sign.position.y += bump(q) * 0.12;
      }
      right.y += bump(q) * 0.12;
      p.roll = Math.sin(T * 1.6) * 0.03;
      break;
    }
  }
  return p;
}
