// Pure helpers for the What If screen: the answer line, the tangerine's face and the counting dollars.
// Every number comes from the simulator in lib/whatif; nothing here changes how it works.

import type { Metrics } from "./engine";
import { moodOf as engineMood, runway, type Mood as EngineMood } from "./landing";
import { monthName, type FieldDef, type ScenarioKind, type YM } from "./whatif/scenarios";
import { simulate, type Future } from "./whatif/simulate";

/** "normal" is the customer today, with no choice made: the same tangerine as on the Engine page. */
export type Role = ScenarioKind | "normal";
export type Mood = EngineMood | "sad";

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Smooth 0..1 ramp as `v` goes from a to b. */
export const ease = (a: number, b: number, v: number) => {
  const q = clamp((v - a) / (b - a), 0, 1);
  return q * q * (3 - 2 * q);
};

/** Seconds into the act when the dollars start and stop counting. */
export const COUNT = { from: 1, to: 6.6 } as const;
/** Months pass at a steady pace, so the time bar is easy to follow. */
export const monthAt = (seconds: number, h: number) => h * clamp((seconds - COUNT.from) / (COUNT.to - COUNT.from), 0, 1);

/** Savings at a fractional month, so the dollars can count smoothly. */
export function balanceAt(f: Future, t: number): number {
  const i = Math.floor(t);
  const a = f.points[i].balance;
  const b = f.points[Math.min(f.points.length - 1, i + 1)].balance;
  return a + (b - a) * (t - i);
}

/** Today it's the Engine page's own rule. After a choice: better or worse than today, and tears in debt. */
export function moodAt(m: Metrics, balance: number, month: number): Mood {
  if (month < 0.02) return engineMood(runway(m));
  if (balance < 0) return "sad";
  if (balance < m.B * 0.5) return "worried";
  return balance < m.B * 0.995 ? "ok" : "happy";
}

const minus = (v: number) => (v < -0.5 ? "−" : "");
/** $57.4K, −$31.8K, $124K */
export function short(v: number): string {
  const a = Math.abs(Math.round(v));
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1e5 ? `${Math.round(a / 1e3)}K` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : String(a);
  return `${minus(v)}$${s}`;
}
export const full = (v: number) => `${minus(v)}$${Math.round(Math.abs(v)).toLocaleString("en-CA")}`;
/** Today, then "Apr '28". */
export const monthLabel = (now: YM, t: number) => (t === 0 ? "Today" : monthName(now, t, true).replace(" ", " '"));

/** The first month savings are below $0, up to month h. Null if they never are, or if they start that way. */
export function firstDebt(f: Future, h: number): number | null {
  const i = f.points.findIndex((p) => p.balance < 0);
  return i > 0 && i <= h ? i : null;
}

const lowest = (f: Future, h: number) => Math.min(...f.points.slice(0, h + 1).map((p) => p.balance));

/** Savings to add today so neither future goes below $0 by month h. 0 when none is needed, or when it wouldn't be enough. */
export function cushionNeeded(well: Future, bad: Future, h: number): number {
  const low = Math.min(lowest(well, h), lowest(bad, h));
  if (low >= 0) return 0;
  const enough = [well, bad].every((f) => lowest(simulate({ ...f.input, m: { ...f.input.m, B: f.input.m.B - low } }), h) >= -1);
  return enough ? -low : 0;
}

/** The one-line answer. `tip` is the headline of the first "prepare for the bad future" tip from lib/whatif/story. */
export function answer({ m, well, bad, h, now, tip }: { m: Metrics; well: Future; bad: Future; h: number; now: YM; tip?: string }): { head: string; sub: string } {
  const low = lowest(bad, h);
  const firstDebt = bad.points.findIndex((p) => p.balance < 0);
  if (low < 0) {
    const need = cushionNeeded(well, bad, h);
    const spare = m.I - m.S;
    const head = tip ?? `Build a ${full(-low)} cushion first`;
    if (need <= 0) return { head, sub: `If it goes badly, savings run out in ${monthLabel(now, firstDebt)}.` };
    if (spare <= 0) return { head, sub: "They spend more than they earn, so it has to come from cutting costs." };
    const months = Math.ceil(need / spare);
    if (months > 120) return { head, sub: `At ${full(spare)} a month, that takes ${Math.round(months / 12)} years. Not realistic right now.` };
    const time = months < 24 ? `${months} month${months === 1 ? "" : "s"}` : `${(months / 12).toFixed(1).replace(".0", "")} years`;
    return { head, sub: `At ${full(spare)} a month, that takes ${time}.` };
  }
  if (firstDebt > 0) return { head: `Safe until ${monthLabel(now, firstDebt)}`, sub: "That's when savings run out if it goes badly." };
  return { head: "Safe either way", sub: `Even if it goes badly, they keep at least ${full(lowest(bad, bad.points.length - 1))} for the next 5 years.` };
}

/** The one number each choice puts on the main screen. Everything else is under Adjust. */
export const MAIN_FIELD: Record<ScenarioKind, { key: string; label: string }> = {
  job: { key: "salary", label: "New pay a month" },
  move: { key: "rent", label: "New rent" },
  car: { key: "price", label: "Price" },
  house: { key: "price", label: "Price" },
  school: { key: "tuition", label: "Tuition a year" },
  side: { key: "income", label: "Side income a month" },
  save: { key: "amount", label: "Extra saved a month" },
  spend: { key: "flexCut", label: "Cut flexible spending" },
  custom: { key: "incomeChange", label: "Income change" },
};

/** Slider range: wide enough to explore, anchored on the starting value so it doesn't shift while dragging. */
export function sliderRange(f: FieldDef, start: number): { min: number; max: number } {
  const money = f.kind === "money" || f.kind === "monthly" || f.kind === "monthlySigned";
  const top = f.max ?? 100;
  const max = money ? Math.min(top, Math.max(Math.ceil((Math.abs(start) * 2.5) / 500) * 500, 500)) : top;
  const min = f.kind === "monthlySigned" ? Math.max(f.min ?? 0, -max) : (f.min ?? 0);
  // a few customers start outside the field's own limits (a very high salary, say)
  return { min: Math.min(min, start), max: Math.max(max, start) };
}
