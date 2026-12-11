// Pure helpers for the Engine landing: the customer machine and the shelf of picked tangerines.

export type Mood = "cool" | "happy" | "ok" | "worried" | "panic" | "rotten";

/** Months their savings cover their usual spending. No spending means effectively forever. */
export function runway(m: { B: number; S: number }): number {
  return m.S > 0 ? Math.max(0, m.B / m.S) : 99;
}

/** The face a customer pulls, from how many months their savings last. */
export function moodOf(months: number): Mood {
  if (months >= 9) return "cool";
  if (months >= 6) return "happy";
  if (months >= 3) return "ok";
  if (months >= 1) return "worried";
  return "panic";
}

/** On the shelf, anyone with barely two weeks of savings has gone off: rotten, with flies. */
export function shelfMood(months: number, settled: boolean): Mood {
  return settled && months < 0.6 ? "rotten" : moodOf(months);
}

/** Colour band, matching the judges' six-month target. */
export function toneOf(months: number): "good" | "warn" | "bad" {
  return months >= 6 ? "good" : months >= 3 ? "warn" : "bad";
}

export const monthsLabel = (m: number): string => (m >= 99 ? "99+ months" : `${m.toFixed(1)} ${m.toFixed(1) === "1.0" ? "month" : "months"}`);

/** What the tangerine says about itself. */
export function quip(months: number): string {
  const m = monthsLabel(months);
  if (months < 1) return `${m}. Oof.`;
  if (months < 3) return `${m}. Sweating.`;
  if (months >= 9) return `${m}. Chill.`;
  return `${m}. Not bad.`;
}

/** The five reel digits for an account id. */
export function reelDigits(id: number): number[] {
  return String(Math.abs(Math.trunc(id))).padStart(5, "0").slice(-5).split("").map(Number);
}

/**
 * A new pick lands in slot 0. Whoever sits in slot 0 is pushed one slot along, and so on until
 * the first gap. Anyone pushed past the last slot falls off the end of the shelf.
 */
export function pushAlong<T extends { slot: number }>(items: T[], slots: number): { stay: T[]; fall: T[]; moved: boolean } {
  const byslot = [...items].sort((a, b) => a.slot - b.slot);
  const next = new Map<T, number>();
  let k = 0;
  for (const it of byslot) {
    if (it.slot !== k) break;
    next.set(it, k + 1);
    k++;
  }
  const out = items.map((it) => (next.has(it) ? { ...it, slot: next.get(it)! } : it));
  return { stay: out.filter((it) => it.slot < slots), fall: out.filter((it) => it.slot >= slots), moved: out.some((it, i) => it.slot !== items[i].slot && it.slot < slots) };
}
