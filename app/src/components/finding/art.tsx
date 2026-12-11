// Illustrations for the Finding page, drawn in the house style of the Shock tangerine:
// peach peel, glossy juice with a lighter juice surface, a soft shine and a soft shadow.

import { useId } from "react";
import "./finding.css";

/** Gradients shared by every drawing on the page. Render once, before the charts. */
export function FindingDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <radialGradient id="fd-peel" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFF3EA" />
          <stop offset=".7" stopColor="#FBDCC6" />
          <stop offset="1" stopColor="#F5C9AC" />
        </radialGradient>
        <radialGradient id="fd-juice" cx="38%" cy="20%" r="90%">
          <stop offset="0" stopColor="#FFB067" />
          <stop offset=".55" stopColor="#F26B1D" />
          <stop offset="1" stopColor="#C94A0A" />
        </radialGradient>
        <radialGradient id="fd-gloss" cx="32%" cy="24%" r="40%">
          <stop offset="0" stopColor="#fff" stopOpacity=".7" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fd-glass" cx="35%" cy="25%" r="85%">
          <stop offset="0" stopColor="#FFFBF7" />
          <stop offset=".65" stopColor="#FCEADC" />
          <stop offset="1" stopColor="#F6D6BF" />
        </radialGradient>
        <linearGradient id="fd-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EFE6DF" />
          <stop offset="1" stopColor="#CDBFB4" />
        </linearGradient>
        <linearGradient id="fd-seg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFB067" />
          <stop offset="1" stopColor="#EE6A1C" />
        </linearGradient>
        <linearGradient id="fd-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6CC070" />
          <stop offset="1" stopColor="#2F8A3E" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** An id that is safe inside url(#…). */
export function useSvgId(): string {
  return useId().replace(/[^a-zA-Z0-9_-]/g, "");
}

/** Where the juice surface sits in a jar between yTop and yBot when `frac` full. */
export const jarLevel = (yTop: number, yBot: number, frac: number) => {
  const top0 = yTop + 14;
  return yBot - (yBot - top0) * Math.max(0, Math.min(1, frac));
};

/** A savings jar filled with juice to `frac` (0..1). Centred on cx, from yTop to yBot. */
export function Jar({ id, cx, bw, yTop, yBot, frac }: { id: string; cx: number; bw: number; yTop: number; yBot: number; frac: number }) {
  const x = cx - bw / 2;
  const d =
    `M${x + bw * 0.16},${yTop} H${x + bw * 0.84} V${yTop + 10} q${bw * 0.16},4 ${bw * 0.16},18 V${yBot - 12} q0,12 -12,12 H${x + 12} ` +
    `q-12,0 -12,-12 V${yTop + 28} q0,-14 ${bw * 0.16},-18 z`;
  const top0 = yTop + 14;
  const ly = jarLevel(yTop, yBot, frac);
  return (
    <g>
      <ellipse cx={cx} cy={yBot + 4} rx={bw * 0.5} ry={4} fill="#3a281e" opacity={0.08} />
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill="url(#fd-glass)" stroke="#F0D5C1" strokeWidth={1.3} />
      <g clipPath={`url(#${id})`}>
        {frac > 0 && (
          <>
            <rect x={x - 10} y={ly} width={bw + 20} height={yBot - ly + 4} fill="url(#fd-juice)" />
            <ellipse cx={cx} cy={ly} rx={bw / 2} ry={Math.min(5, bw * 0.08)} fill="#FF9A55" />
          </>
        )}
        <rect x={x + bw * 0.16} y={top0 + 8} width={Math.max(3, bw * 0.09)} height={(yBot - top0) * 0.55} rx={3} fill="#fff" opacity={0.7} />
      </g>
      <rect x={x + bw * 0.12} y={yTop - 8} width={bw * 0.76} height={12} rx={3} fill="url(#fd-lid)" />
      <line x1={x + bw * 0.12} x2={x + bw * 0.88} y1={yTop - 2} y2={yTop - 2} stroke="#BFAFA2" strokeWidth={1} />
    </g>
  );
}

const SPOTS: [number, number, number][] = [
  [-0.35, -0.2, 0.22], [0.3, 0.15, 0.18], [-0.05, 0.45, 0.2], [0.42, -0.38, 0.14], [-0.48, 0.3, 0.13], [0.1, -0.5, 0.12], [0.05, 0.05, 0.16],
];

/**
 * The big tangerine in the two-customer race. `frac` is the juice left (starts at 1 for everyone);
 * once they run out, `rot` (0..1) browns it, adds spots and brings in the flies.
 */
export function RaceTangerine({ r, frac, rot, label }: { r: number; frac: number; rot: number; label: string }) {
  const id = useSvgId();
  const pad = 22;
  const W = 2 * r + 2 * pad;
  const cx = W / 2;
  const cy = r + pad;
  const h = 2 * r * Math.max(0, Math.min(1, frac));
  const flies = Math.round(rot * 5);
  return (
    <svg width={W} height={2 * r + pad + 8} style={{ display: "block", overflow: "visible" }} role="img" aria-label={label}>
      <clipPath id={id}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <ellipse cx={cx} cy={cy + r + 4} rx={r * 0.8} ry={r * 0.09} fill="#3a281e" opacity={0.1} />
      <circle cx={cx} cy={cy} r={r} fill="url(#fd-peel)" />
      <g clipPath={`url(#${id})`}>
        <rect x={cx - r} y={cy + r - h} width={2 * r} height={h} fill="url(#fd-juice)" />
        {h > 2 && h < 2 * r - 2 && <ellipse cx={cx} cy={cy + r - h} rx={r * 1.1} ry={r * 0.07} fill="#FF9A55" />}
        {rot > 0 && (
          <>
            <circle cx={cx} cy={cy} r={r} fill="#6B4A2B" opacity={rot * 0.38} />
            {SPOTS.slice(0, Math.round(rot * SPOTS.length)).map(([dx, dy, sr], i) => (
              <circle key={i} cx={cx + dx * r} cy={cy + dy * r} r={sr * r} fill={i % 3 === 2 ? "#7E8F5A" : "#5A3A1E"} opacity={0.75} />
            ))}
          </>
        )}
      </g>
      <circle cx={cx} cy={cy} r={r} fill="url(#fd-gloss)" />
      <rect x={cx - r * 0.05} y={cy - r - r * 0.14} width={r * 0.1} height={r * 0.18} rx={2} fill="#5B3A1E" />
      <path
        d={`M${cx + r * 0.02},${cy - r * 0.98} q${r * 0.25},${-r * 0.42} ${r * 0.52},${-r * 0.3} q${-r * 0.1},${r * 0.34} ${-r * 0.52},${r * 0.3}z`}
        fill="url(#fd-leaf)"
      />
      {Array.from({ length: flies }, (_, f) => {
        const a = f * 1.3 + 0.4;
        const fx = cx + Math.cos(a) * (r + 12);
        const fy = cy - r * 0.3 + Math.sin(a) * (r * 0.7);
        return (
          <g key={f} className="fd-fly" style={{ animationDelay: `${f * 0.27}s` }}>
            <ellipse cx={fx - 3} cy={fy - 3} rx={3} ry={2} fill="#cfd8dc" opacity={0.8} />
            <ellipse cx={fx + 3} cy={fy - 3} rx={3} ry={2} fill="#cfd8dc" opacity={0.8} />
            <circle cx={fx} cy={fy} r={2.6} fill="#222" />
          </g>
        );
      })}
    </svg>
  );
}
