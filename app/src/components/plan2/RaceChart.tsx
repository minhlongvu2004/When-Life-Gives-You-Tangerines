"use client";

import { useEffect, useRef, useState } from "react";
import { k, monthsText } from "../format";

export type PlanKey = "nothing" | "short" | "long";
export interface RaceLine {
  key: PlanKey;
  values: number[]; // savings from the day the shock hits (index 0)
  runway: number | null | undefined;
  color: string;
  debt: boolean; // false when the plan makes it (a rounding-sized dip below $0 gets no red pill)
}

/** The three plans racing to "needs to last N months". Below $0 is the red "in debt" zone. */
export function RaceChart({ lines, duration, focus, height = 460 }: { lines: RaceLine[]; duration: number; focus: PlanKey | null; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(520);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 520));
    ro.observe(el);
    setW(el.clientWidth || 520);
    return () => ro.disconnect();
  }, []);

  const N = lines[0].values.length - 1;
  const all = lines.flatMap((l) => l.values).concat(0);
  let hi = Math.max(...all);
  let lo = Math.min(...all);
  const step = Math.max(10000, Math.ceil((hi - lo) / 5 / 10000) * 10000);
  hi = Math.ceil(hi / step) * step;
  lo = Math.floor(lo / step) * step;
  if (hi === lo) hi += step;
  const h = height;
  const L = 50;
  const X = (t: number) => L + ((w - L - 10) * t) / N;
  const Y = (v: number) => 10 + ((h - 40) * (hi - v)) / (hi - lo);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-6; t += step) ticks.push(t);
  const dur = Math.min(duration, N);
  const op = (key: PlanKey) => (focus && focus !== key ? 0.3 : 1);
  // runway labels on the $0 line: when two are close, put the later one above the line
  const crossings = lines
    .filter((l) => l.runway != null && l.runway > 0 && l.runway < duration)
    .map((l) => ({ key: l.key, x: X(l.runway as number) }))
    .sort((a, b) => a.x - b.x)
    .filter((c, i, arr) => i === 0 || Math.abs(c.x - arr[i - 1].x) > 1); // identical lines: one label
  const labelled = new Set(crossings.map((c) => c.key));
  const above = new Set<PlanKey>();
  crossings.forEach((c, i) => {
    const prev = crossings[i - 1];
    if (prev && c.x - prev.x < 56 && !above.has(prev.key)) above.add(c.key);
  });
  // debt pills: one per line that goes below $0, nudged apart when two would overlap
  const pills = lines
    .filter((l) => l.debt)
    .map((l) => {
      const span = l.values.slice(0, dur + 1);
      const low = Math.min(...span);
      return { key: l.key, low, at: span.indexOf(low) };
    })
    .filter((p, i, arr) => p.low < 0 && !arr.slice(0, i).some((q) => q.at === p.at && Math.abs(q.low - p.low) < 1))
    .map((p) => ({ ...p, x: X(p.at), y: Y(p.low), py: Y(p.low) }))
    .sort((a, b) => a.y - b.y);
  pills.forEach((p, i) => {
    const prev = pills[i - 1];
    if (prev && Math.abs(p.x - prev.x) < 140 && p.py - prev.py < 32) p.py = prev.py + 32;
  });

  return (
    <div ref={box} className="w-full" style={{ height: h }}>
      <svg width={w} height={h} className="block overflow-visible" role="img" aria-label="Savings for the three plans">
        <rect x={X(0)} y={10} width={X(dur) - X(0)} height={h - 40} rx={6} style={{ fill: "var(--accent)", opacity: 0.06 }} />
        {lo < 0 && (
          <>
            <rect x={L} y={Y(0)} width={w - L - 10} height={Y(lo) - Y(0)} style={{ fill: "var(--critical)", opacity: 0.07 }} />
            <text x={L + 10} y={Y(lo) - 10} textAnchor="start" fontSize={13} fontWeight={800} letterSpacing="0.12em" style={{ fill: "var(--critical)", opacity: 0.55 }}>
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
        <line x1={X(dur)} x2={X(dur)} y1={6} y2={h - 28} strokeWidth={1.5} strokeDasharray="4 5" style={{ stroke: "var(--ink)" }} />
        <text x={X(dur) + 6} y={20} fontSize={12} fontWeight={600} style={{ fill: "var(--ink)" }}>
          needs to last {duration} mo
        </text>
        {lines.map((l) => (
          <g key={l.key} style={{ opacity: op(l.key), transition: "opacity .3s" }}>
            <polyline
              points={l.values.map((v, t) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}
              fill="none"
              strokeWidth={focus === l.key ? 6 : 3.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              style={{ stroke: l.color, transition: "stroke-width .3s" }}
            />
            {l.runway === 0 ? null : l.runway != null && l.runway < duration ? (
              labelled.has(l.key) && (
              <>
                <circle cx={X(l.runway)} cy={Y(0)} r={6} stroke="#fff" strokeWidth={3} style={{ fill: l.color }} />
                <text x={X(l.runway)} y={above.has(l.key) ? Y(0) - 12 : Y(0) + 22} fontSize={12} fontWeight={700} textAnchor="middle" style={{ fill: l.color }}>
                  {monthsText(l.runway)} mo
                </text>
              </>
              )
            ) : (
              <text x={X(N) - 4} y={Y(l.values[N]) - 8} fontSize={12} fontWeight={700} textAnchor="end" style={{ fill: l.color }}>
                makes it ✓
              </text>
            )}
          </g>
        ))}
        {pills.map((p) => {
          const txt = `${k(p.low)} debt`;
          const tw = txt.length * 8.2 + 18;
          const left = p.x + 12 + tw > w;
          const rx = left ? p.x - 12 - tw : p.x + 12;
          return (
            <g key={`d-${p.key}`} style={{ opacity: op(p.key), transition: "opacity .3s" }}>
              <circle cx={p.x} cy={p.y} r={7} strokeWidth={3} style={{ fill: "var(--critical)", stroke: "var(--surface)" }} />
              <rect x={rx} y={p.py - 14} width={tw} height={28} rx={14} style={{ fill: "var(--critical)" }} />
              <text x={rx + tw / 2} y={p.py + 5} fontSize={14} fontWeight={800} textAnchor="middle" style={{ fill: "var(--surface)" }}>
                {txt}
              </text>
            </g>
          );
        })}
        {Array.from({ length: Math.floor(N / 3) + 1 }, (_, i) => i * 3).map((t) => (
          <text key={t} x={X(t)} y={h - 8} fontSize={11} textAnchor="middle" style={{ fill: "var(--muted)" }}>
            {t === 0 ? "shock hits" : `month ${t}`}
          </text>
        ))}
      </svg>
    </div>
  );
}
