// Pure logic behind the Shock screen (step 2). Every number comes from engine.ts.
import { balancePath, NO_LEVERS, NO_SHOCK, scenario, type Metrics, type Mode, type Shock } from "./engine";
import { isShock, sameShock, SHOCK_PRESETS, ymLabel } from "./shocks";
import { addMonths, type YM } from "./whatif/scenarios";

export const SHOCK_CHIPS: { key: string; label: string; icon: string }[] = [
  { key: "job", label: "Job loss", icon: "💼" },
  { key: "cut-25", label: "Pay cut", icon: "✂️" },
  { key: "rent", label: "Rent up", icon: "🏠" },
  { key: "utilities-25", label: "Bills up", icon: "⚡" },
  { key: "furnace", label: "Furnace", icon: "🔧" },
  { key: "medical", label: "Medical", icon: "🏥" },
  { key: "car", label: "Car", icon: "🚗" },
  { key: "combo", label: "Job + bills", icon: "⚠️" },
];

export function chipShock(key: string, m: Metrics): Shock {
  const p = SHOCK_PRESETS.find((x) => x.key === key);
  if (!p) throw new Error(`unknown shock chip ${key}`);
  return p.build(m);
}

/** The chip whose preset is exactly this shock, or null (a typed twist, or edited sliders). */
export function activeChip(m: Metrics, s: Shock): string | null {
  for (const c of SHOCK_CHIPS) if (sameShock(chipShock(c.key, m), s)) return c.key;
  return null;
}

export type HeadlineKind = "none" | "wiped" | "covered" | "survives" | "runsOut";

export function shockHeadline(m: Metrics, s: Shock, mode: Mode): { kind: HeadlineKind; month?: number } {
  if (!isShock(s)) return { kind: "none" };
  const sc = scenario(m, s, mode);
  if (sc.oneOff > 0 && sc.bufferLeft <= 0) return { kind: "wiped" };
  if (sc.runway === null) return { kind: "covered" };
  if (sc.runway >= s.durationMonths) return { kind: "survives" };
  return { kind: "runsOut", month: Math.max(1, Math.ceil(sc.runway)) };
}

export type Phase = "before" | "shock" | "after";

/** Where they are `month` months after the shock hits (0 = the day it hits). */
export function scrubAt(m: Metrics, s: Shock, mode: Mode, month: number) {
  const path = balancePath(m, s, mode, NO_LEVERS, Math.max(month, 1));
  const phase: Phase = month <= 0 ? "before" : month > s.durationMonths ? "after" : "shock";
  const sc = phase === "shock" ? scenario(m, s, mode) : scenario(m, NO_SHOCK, mode);
  return { balance: path[Math.max(0, month)].balance, income: sc.income, spending: sc.spending, phase };
}

/** "Feb 2027" for offset 2 from Dec 2026. */
export function monthLabel(offset: number, now: YM): string {
  return ymLabel(addMonths(now, offset));
}
