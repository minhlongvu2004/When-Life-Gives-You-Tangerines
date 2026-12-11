"use client";

// The two linked charts on "All customers": eaten tangerine slices (share of each paycheque kept)
// and savings jars (months of spending saved). Both share the same 10 columns, so hovering one
// highlights the same income tenth in the other.

import type { MouseEvent } from "react";
import type { GroupStat } from "@/lib/data";
import { keptShare, runwayTone, wedgePath } from "@/lib/finding";
import { k } from "../format";
import { Jar, jarLevel, useSvgId } from "./art";

const W = 740;
const L = 36;
const SLOT = (W - L) / 10;
const X = (i: number) => L + SLOT * (i + 0.5);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const HALO = { stroke: "var(--surface)", strokeWidth: 3.5, paintOrder: "stroke" } as const;

export interface HoverProps {
  groups: GroupStat[];
  /** highlighted column: the hovered one, or the selected one when nothing is hovered */
  hl: number;
  /** the hovered column, or null */
  hov: number | null;
  onHover: (i: number | null) => void;
  onPick: (i: number) => void;
}

function ChartSvg({ h, hl, onHover, onPick, hov, label, children }: { h: number; label: string; children: React.ReactNode } & Omit<HoverProps, "groups">) {
  const at = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    return Math.max(0, Math.min(9, Math.floor((x - L) / SLOT)));
  };
  return (
    <svg
      viewBox={`0 0 ${W} ${h}`}
      width="100%"
      style={{ display: "block", overflow: "visible", cursor: "pointer" }}
      role="img"
      aria-label={label}
      onMouseMove={(e) => {
        const i = at(e);
        if (i !== hov) onHover(i);
      }}
      onMouseLeave={() => onHover(null)}
      onClick={(e) => onPick(at(e))}
    >
      <rect x={L + SLOT * hl + 3} y={2} width={SLOT - 6} height={h - 4} rx={14} fill="var(--accent-soft)" opacity={0.75} />
      {children}
    </svg>
  );
}

/** Each paycheque is a tangerine; only the slice they keep is left, with the eaten part dotted. */
export function SliceChart({ groups, hl, hov, onHover, onPick }: HoverProps) {
  const h = 205;
  const Y = (q: number) => 30 + (h - 62) * (1 - q);
  const r = Math.min(40, SLOT * 0.46);
  const cy = (Y(0) + Y(1)) / 2 + 12;
  return (
    <ChartSvg h={h} hl={hl} hov={hov} onHover={onHover} onPick={onPick} label="Share of each paycheque kept, by income tenth">
      {groups.map((g, i) => {
        const kp = keptShare(g);
        const cx = X(i);
        const a = kp * 2 * Math.PI;
        const em = hov === null ? i === 0 || i === 9 : i === hov;
        const on = hl === i;
        return (
          <g key={g.group}>
            <circle cx={cx} cy={cy} r={r + 4} fill="none" stroke="#EADBCF" strokeWidth={1.4} strokeDasharray="3 4" />
            <path d={wedgePath(cx, cy, r + 4, kp)} fill="url(#fd-juice)" />
            <path d={wedgePath(cx, cy, r + 1, kp)} fill="#FFF4EA" />
            <path d={wedgePath(cx, cy, r, kp)} fill="url(#fd-seg)" />
            {Array.from({ length: 10 }, (_, s) => (s * Math.PI) / 5)
              .filter((an) => an <= a + 0.01)
              .map((an) => (
                <line key={an} x1={cx} y1={cy} x2={cx + r * Math.sin(an)} y2={cy - r * Math.cos(an)} stroke="#fff" strokeWidth={1.6} />
              ))}
            <text
              x={cx}
              y={cy - r - 10}
              fontSize={em ? 17 : 15}
              fontWeight={800}
              fill={em ? "var(--accent-ink)" : "var(--accent)"}
              textAnchor="middle"
              letterSpacing="-.02em"
              {...HALO}
            >
              {pct(kp)}
            </text>
            <text x={cx} y={h - 4} fontSize={13} fontWeight={on ? 800 : 700} fill={on ? "var(--ink)" : "var(--ink-2)"} textAnchor="middle">
              {k(g.medianIncome)}
              <tspan fontSize={10.5} fontWeight={500} fill="var(--muted)">
                /mo
              </tspan>
            </text>
          </g>
        );
      })}
    </ChartSvg>
  );
}

const TONE = { good: "var(--good-text)", warn: "var(--accent-ink)", bad: "var(--critical-text)" } as const;

/** Each income tenth's savings jar: juice level = months of spending saved, out of 10. */
export function JarChart({ groups, hl, hov, onHover, onPick }: HoverProps) {
  const h = 268;
  const Y = (v: number) => 26 + (h - 54) * (1 - v / 10);
  const jw = Math.min(58, SLOT * 0.62);
  const base = useSvgId();
  return (
    <ChartSvg h={h} hl={hl} hov={hov} onHover={onHover} onPick={onPick} label="Months of spending saved, by income tenth">
      {[0, 3, 6, 9].map((t) => (
        <text key={t} x={L - 8} y={Y(t) + 4} fontSize={10.5} fill="var(--axis)" textAnchor="end">
          {t}
        </text>
      ))}
      {groups.map((g, i) => {
        const m = g.bufferMonths;
        const cx = X(i);
        const ly = jarLevel(Y(10), Y(0), m / 10);
        const show = hov === null ? i === 0 || i === 9 : i === hov;
        const on = hl === i;
        return (
          <g key={g.group}>
            <Jar id={`${base}-j${i}`} cx={cx} bw={jw} yTop={Y(10)} yBot={Y(0)} frac={m / 10} />
            <text x={cx} y={ly - 8} fontSize={show ? 15 : 13.5} fontWeight={800} fill={TONE[runwayTone(m)]} textAnchor="middle" {...HALO}>
              {m.toFixed(1)}
              <tspan fontSize={10} fontWeight={600}>
                {" "}
                mo
              </tspan>
            </text>
            <text x={cx} y={h - 6} fontSize={11} fontWeight={on ? 700 : 400} fill={on ? "var(--ink)" : "var(--axis)"} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        );
      })}
      <line x1={L} x2={W} y1={Y(6)} y2={Y(6)} stroke="var(--critical)" strokeDasharray="4 6" strokeWidth={1.4} opacity={0.75} />
      <text x={W} y={Y(6) - 7} fontSize={11.5} fontWeight={650} fill="var(--critical)" textAnchor="end" stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">
        6 months: the judges&apos; target
      </text>
    </ChartSvg>
  );
}
