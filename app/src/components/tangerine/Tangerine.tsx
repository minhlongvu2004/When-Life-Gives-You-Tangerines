"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { debtLevel } from "@/lib/tangerine";
import "./tangerine.css";

const SPOTS: [number, number, number, number][] = [
  [0.05, 30, 35, 5], [0.2, 66, 58, 7], [0.35, 42, 70, 6], [0.5, 72, 32, 5], [0.62, 24, 58, 8], [0.75, 52, 46, 9],
];
const MOLD: [number, string, string, string][] = [
  [0.45, "14%", "22%", "30%"], [0.6, "56%", "52%", "34%"], [0.75, "22%", "58%", "28%"], [0.88, "50%", "18%", "32%"],
];
const FLIES: [number, number, number, number][] = [
  [0.15, 0, 2.2, 0.62], [0.35, 120, 1.7, 0.7], [0.55, 240, 2.6, 0.56], [0.72, 60, 1.4, 0.78], [0.88, 200, 1.9, 0.66],
];
const STINK: [number, string, string | undefined][] = [[0.5, "26%", undefined], [0.68, "46%", "-38%"], [0.82, "64%", undefined]];

function Fly() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <ellipse className="w" cx="7.5" cy="8" rx="5.5" ry="3.4" transform="rotate(-25 7.5 8)" />
      <ellipse className="w" cx="16.5" cy="8" rx="5.5" ry="3.4" transform="rotate(25 16.5 8)" />
      <ellipse className="b" cx="12" cy="14" rx="3.6" ry="5.2" />
      <circle className="b" cx="12" cy="8.2" r="2.6" />
      <circle className="e" cx="10.8" cy="7.6" r="0.9" />
      <circle className="e" cx="13.2" cy="7.6" r="0.9" />
    </svg>
  );
}

/**
 * The tangerine. `fill` (0..1) is how much juice is left while they still have money.
 * `debt` > 0 switches to "Rot & flies": the more they owe (vs. their `savings`), the smaller and more rotten it gets.
 */
export function Tangerine({
  size, fill, debt, savings, value, unit, valueSize, label, className,
}: {
  size: number;
  fill: number;
  debt: number;
  savings: number;
  value?: string;
  unit?: string;
  valueSize?: number;
  label?: string;
  className?: string;
}) {
  const inDebt = debt > 0;
  const lv = debtLevel(debt, savings);
  const f = Number.isFinite(fill) ? Math.max(0, Math.min(1, fill)) : 1;
  const [hit, setHit] = useState(false);
  const was = useRef(inDebt);
  useEffect(() => {
    if (inDebt && !was.current) {
      setHit(true);
      const t = setTimeout(() => setHit(false), 800);
      was.current = inDebt;
      return () => clearTimeout(t);
    }
    was.current = inDebt;
  }, [inDebt]);

  const on = (t: number) => (inDebt && lv >= t ? " on" : "");
  const vs = valueSize ?? Math.round(size * 0.29);
  const numColor = inDebt ? (lv > 0.35 ? "#fff" : "var(--critical-text)") : f > 0.5 ? "#fff" : "var(--ink)";
  const numShadow = inDebt ? (lv > 0.35 ? "0 2px 8px #0005" : "none") : f > 0.5 ? "0 2px 10px #8a2e0566" : "none";

  return (
    <div
      className={`tg${inDebt ? " debt" : ""}${hit ? " hit" : ""}${className ? ` ${className}` : ""}`}
      style={{ "--ts": `${size}px`, "--lv": lv.toFixed(3) } as CSSProperties}
      role="img"
      aria-label={label ?? (value ? `${value} ${unit ?? ""}`.trim() : undefined)}
    >
      <div className="tg-sink">
        <div className="tg-sinker">
          <div className="tg-body">
            <div className="tg-peel">
              <div className="tg-juice" style={{ height: `${inDebt ? 0 : f * 100}%` }} />
            </div>
            <div className="tg-gloss" />
            <svg className="tg-svg tg-wrinkles" viewBox="0 0 100 100" aria-hidden>
              <path d="M20 42 q8 -7 15 1 q7 8 14 0" /><path d="M56 64 q8 -7 16 0" /><path d="M28 72 q6 -5 12 1" />
              <path d="M60 30 q5 5 11 -1" /><path d="M40 85 q6 -4 12 0" /><path d="M70 48 q6 6 12 0" /><path d="M14 60 q5 -4 10 2" />
            </svg>
            <svg className="tg-svg tg-spots" viewBox="0 0 100 100" aria-hidden>
              {SPOTS.map(([t, cx, cy, r]) => <circle key={t} data-t={t} className={on(t)} cx={cx} cy={cy} r={r} />)}
            </svg>
            {MOLD.map(([t, left, top, s]) => (
              <div key={t} data-t={t} className={`tg-mold${on(t)}`} style={{ left, top, width: s, height: s }} />
            ))}
          </div>
          <div className="tg-stem" />
          <div className="tg-leaf" />
        </div>
      </div>
      <div className="tg-fx">
        {STINK.map(([t, left, top]) => (
          <div key={t} data-t={t} className={`tg-stink${on(t)}`} style={{ left, top }}>
            <svg viewBox="0 0 20 40" aria-hidden><path d="M10 40 q-8 -7 0 -13 q8 -7 0 -13 q-8 -7 0 -13" /></svg>
          </div>
        ))}
        {FLIES.map(([t, a0, d, r0]) => (
          <div key={t} data-t={t} className={`tg-fly${on(t)}`} style={{ "--a0": `${a0}deg`, "--d": `${d}s`, "--r0": r0 } as CSSProperties}>
            <Fly />
          </div>
        ))}
      </div>
      {value !== undefined && (
        <div className="tg-num" style={{ color: numColor, textShadow: numShadow }}>
          <div>
            <b style={{ fontSize: inDebt ? Math.round(vs * 0.5) : vs }}>{value}</b>
            {unit && <small>{unit}</small>}
          </div>
        </div>
      )}
    </div>
  );
}
