// Pure maths for the Finding page (charts and the two-customer race). No React here.

import type { GroupStat } from "./data";

/** Share of each paycheque that is left after spending (0..1, never below 0). */
export const keptShare = (g: Pick<GroupStat, "medianIncome" | "medianSpending">): number =>
  g.medianIncome > 0 ? Math.max(0, 1 - g.medianSpending / g.medianIncome) : 0;

/** "Bottom tenth", "2nd tenth" … "Top tenth" for index 0..9. */
export function tenthName(i: number): string {
  if (i === 0) return "Bottom tenth";
  if (i === 9) return "Top tenth";
  const n = i + 1;
  return `${n}${n === 2 ? "nd" : n === 3 ? "rd" : "th"} tenth`;
}

/** SVG path of a pie wedge starting at 12 o'clock and going clockwise for `share` of a full turn. */
export function wedgePath(cx: number, cy: number, r: number, share: number): string {
  const s = Math.max(0, Math.min(0.9999, share));
  const a = s * 2 * Math.PI;
  const ex = cx + r * Math.sin(a);
  const ey = cy - r * Math.cos(a);
  return `M${cx},${cy} L${cx},${cy - r} A${r},${r} 0 ${a > Math.PI ? 1 : 0} 1 ${ex.toFixed(2)},${ey.toFixed(2)} Z`;
}

/** Colour class for a savings runway: 6+ months good, 3–6 warn, under 3 bad. */
export const runwayTone = (months: number): "good" | "warn" | "bad" => (months >= 6 ? "good" : months >= 3 ? "warn" : "bad");

/** Where one customer stands `t` months after both lose their job. */
export function raceState(months: number, t: number): { left: number; frac: number; gone: boolean; rot: number } {
  const left = Math.max(0, months - t);
  const gone = t > 0 && left <= 0;
  return {
    left,
    frac: months > 0 ? left / months : 0,
    gone,
    rot: gone ? Math.min(1, (t - months) / 3) : 0,
  };
}

/** How long the race runs: until the longer-lasting customer is out, plus a short pause. */
export const raceEnd = (a: number, b: number): number => Math.max(a, b) + 1.5;

/** Headline for A vs B, e.g. "B earns 16× more. Lasts 5.5× shorter." */
export function raceTitle(a: Pick<GroupStat, "medianIncome" | "bufferMonths">, b: Pick<GroupStat, "medianIncome" | "bufferMonths">) {
  const ri = b.medianIncome / a.medianIncome;
  const rm = a.bufferMonths / b.bufferMonths;
  if (ri > 1 && rm > 1) return { kind: "paradox" as const, more: `${ri < 10 ? ri.toFixed(1) : Math.round(ri)}× more`, shorter: `${rm.toFixed(1)}× shorter` };
  if (ri > 1) return { kind: "exception" as const };
  return { kind: "pick" as const };
}

/** Lowest and highest share spent among the given tenths, as whole percents. */
export function spendRange(groups: GroupStat[]): [number, number] {
  const p = groups.map((g) => Math.round((g.medianSpending / g.medianIncome) * 100));
  return [Math.min(...p), Math.max(...p)];
}
