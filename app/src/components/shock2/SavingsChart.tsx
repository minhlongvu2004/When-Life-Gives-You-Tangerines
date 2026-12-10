"use client";

import { useEffect, useRef, useState } from "react";
import { balancePath, NO_LEVERS, scenario, type Metrics, type Mode, type Shock } from "@/lib/engine";
import { monthLabel } from "@/lib/shockScreen";
import type { YM } from "@/lib/whatif/scenarios";
import { k } from "../format";

export const CHART_MONTHS = 18;
const L = 46; // left gutter for the $ labels

/** Savings over 18 months from the day the shock hits, with the no-shock path dashed. Hover to travel in time. */
export function SavingsChart({
  m, shock, mode, now, scrub, onScrub, height = 215,
}: {
  m: Metrics;
  shock: Shock;
  mode: Mode;
  now: YM;
  scrub: number | null;
  onScrub: (month: number | null) => void;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(700);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 700));
    ro.observe(el);
    setW(el.clientWidth || 700);
    return () => ro.disconnect();
  }, []);

  const N = CHART_MONTHS;
  const pts = balancePath(m, shock, mode, NO_LEVERS, N);
  const sc = scenario(m, shock, mode);
  const vals = pts.map((p) => p.balance);
  const base = pts.map((p) => p.baseline);
  const all = [...vals, ...base, 0, m.B];
  let hi = Math.max(...all);
  let lo = Math.min(...all);
  const step = Math.max(5000, Math.ceil((hi - lo) / 4 / 5000) * 5000);
  hi = Math.ceil(hi / step) * step;
  lo = Math.floor(lo / step) * step;
  if (hi === lo) hi += step;
  const h = height;
  const X = (t: number) => L + ((w - L - 10) * t) / N;
  const Y = (v: number) => 10 + ((h - 36) * (hi - v)) / (hi - lo);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-6; t += step) ticks.push(t);
  const line = (arr: number[]) => arr.map((v, t) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const z = Y(Math.max(lo, Math.min(hi, 0)));
  const dur = Math.min(shock.durationMonths, N);
  const wiped = sc.bufferLeft <= 0 && sc.oneOff > 0;
  const runsOut = !wiped && sc.runway !== null && sc.runway < shock.durationMonths && sc.runway <= N;
  const lowest = Math.min(...vals);
  const lowAt = vals.indexOf(lowest);

  const move = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * w;
    onScrub(Math.max(0, Math.min(N, Math.round(((x - L) / (w - L - 10)) * N))));
  };

  return (
    <div ref={box} onMouseMove={move} onMouseLeave={() => onScrub(null)} className="cursor-crosshair select-none" style={{ height: h }}>
      <svg width={w} height={h} className="block overflow-visible" role="img" aria-label={`Savings over ${N} months`}>
        <defs>
          <linearGradient id="sv-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--accent)", stopOpacity: 0.22 }} />
            <stop offset="1" style={{ stopColor: "var(--accent)", stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <rect x={X(0)} y={10} width={X(dur) - X(0)} height={h - 36} rx={6} style={{ fill: "var(--accent)", opacity: 0.07 }} />
        {lo < 0 && (
          <>
            <rect x={L} y={Y(0)} width={w - L - 10} height={Y(lo) - Y(0)} style={{ fill: "var(--critical)", opacity: 0.07 }} />
            <text x={w - 14} y={Y(lo) - 8} textAnchor="end" fontSize={12} fontWeight={800} letterSpacing="0.12em" style={{ fill: "var(--critical)", opacity: 0.6 }}>
              IN DEBT
            </text>
          </>
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={w - 10} y1={Y(t)} y2={Y(t)} strokeWidth={t === 0 ? 1.5 : 1} style={{ stroke: t === 0 ? "var(--critical)" : "var(--grid)" }} />
            <text x={L - 8} y={Y(t) + 4} fontSize={11} textAnchor="end" style={{ fill: "var(--muted)" }}>
              {t === 0 ? "$0" : k(t).replace(".0K", "K")}
            </text>
          </g>
        ))}
        <polygon points={`${X(0)},${z} ${line(vals)} ${X(N)},${z}`} fill="url(#sv-fill)" />
        <polyline points={line(base)} fill="none" strokeWidth={2} strokeDasharray="6 6" style={{ stroke: "var(--muted)" }} />
        <polyline points={line(vals)} fill="none" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: "var(--accent)" }} />
        {runsOut && (
          <g>
            <circle cx={X(sc.runway!)} cy={Y(0)} r={7} stroke="#fff" strokeWidth={3} style={{ fill: "var(--critical)" }} />
            <text x={X(sc.runway!) + 12} y={Y(0) - 10} fontSize={13} fontWeight={700} style={{ fill: "var(--critical-text)" }}>
              $0 · {monthLabel(Math.ceil(sc.runway!) - 1, now)}
            </text>
          </g>
        )}
        {lowest < 0 && (
          <g>
            <circle cx={X(lowAt)} cy={Y(lowest)} r={6} stroke="#fff" strokeWidth={3} style={{ fill: "var(--critical)" }} />
            <rect x={X(lowAt) + (lowAt > N - 4 ? -118 : 12)} y={Y(lowest) - 13} width={106} height={26} rx={13} style={{ fill: "var(--critical)" }} />
            <text x={X(lowAt) + (lowAt > N - 4 ? -65 : 65)} y={Y(lowest) + 5} textAnchor="middle" fontSize={13} fontWeight={800} style={{ fill: "var(--surface)" }}>
              {k(lowest)} debt
            </text>
          </g>
        )}
        {scrub !== null && (
          <g>
            <line x1={X(scrub)} x2={X(scrub)} y1={10} y2={h - 26} strokeWidth={1.5} strokeDasharray="3 4" style={{ stroke: "var(--ink)" }} />
            <circle cx={X(scrub)} cy={Y(vals[scrub])} r={8} strokeWidth={4} style={{ fill: "var(--surface)", stroke: "var(--accent)" }} />
          </g>
        )}
        {Array.from({ length: N / 3 + 1 }, (_, i) => i * 3).map((t) => (
          <text key={t} x={X(t)} y={h - 6} fontSize={11} textAnchor="middle" style={{ fill: "var(--muted)" }}>
            {t === 0 ? "now" : monthLabel(t - 1, now).replace(" 20", " '")}
          </text>
        ))}
      </svg>
    </div>
  );
}
