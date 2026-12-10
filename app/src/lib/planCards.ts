// The three cards on step 3 (Do nothing / Short term / Long term), as data.
// Every number comes from the judges' runway formula via scenario(); StepPlan only renders this.

import { balancePath, goalPlan, money, NO_LEVERS, NO_SHOCK, scenario, type Levers, type Metrics, type Mode, type Shock } from "./engine";
import { isShock } from "./shocks";

/** Today's StepPlan default when no twist was picked: a layoff on 55% EI for 6 months. */
export const DEFAULT_PLAN_SHOCK: Shock = { ...NO_SHOCK, jobLoss: true, incomePct: 0.55, durationMonths: 6 };
export const effectiveShock = (s: Shock): Shock => (isShock(s) ? s : DEFAULT_PLAN_SHOCK);

export const LEAN_CUT_MIN = 0.1;
/** A bill too big for their savings is spread over this many months. */
export const SPREAD_MONTHS = 12;
export const LEAN_CUT_MAX = 0.5;

/** Share of flexible spending to cut: back to the customer's own lean month, kept between 10% and 50%. */
export function leanCut(m: Metrics): number {
  if (m.disc <= 0) return 0;
  return Math.min(LEAN_CUT_MAX, Math.max(LEAN_CUT_MIN, 1 - m.lean / m.disc));
}

/** Fund sizes: $57.3K. Small amounts stay whole dollars. */
export const compact = (x: number) => (x >= 1000 ? `$${(x / 1000).toFixed(1)}K` : money(x));

/** When the shock hits in the long-term plan: after 6 months, 1 year or 2 years of auto-saving. */
export type HitIn = 6 | 12 | 24;
export const HIT_INS: HitIn[] = [6, 12, 24];
export const hitInText = (h: HitIn) => (h === 24 ? "2 years" : h === 12 ? "1 year" : "6 months");

/** What the sliders on the Plan screen set. Missing values fall back to the plan's own defaults. */
export interface PlanOptions {
  cut?: number; // share of flexible spending cut, 0.1..0.5 (default: their lean month)
  save?: number; // $/month auto-saved before the shock (default: the amount that just makes it)
  hitIn?: HitIn; // months of saving before the shock hits (default 12)
}

/** The smallest monthly saving (rounded up to $10) that lets savings outlast the shock if it hits in `hitIn` months. */
export function justMakesItSave(m: Metrics, shock: Shock, mode: Mode, hitIn: HitIn): number {
  const sc = scenario(m, shock, mode);
  // already makes it by the judges' (rounded) runway: same test as the green "Makes it" pill
  if (sc.bufferLeft > 0 && (sc.runway === null || sc.runway >= shock.durationMonths)) return 0;
  const need = Math.max(sc.gap, 0) * shock.durationMonths + sc.oneOff - m.B;
  return need <= 0 ? 0 : Math.ceil(need / hitIn / 10) * 10;
}

/** What they could put aside each month: what's left over today, plus cutting flexible spending by the 50% cap. */
export function freeable(m: Metrics): { surplus: number; fromCut: number; total: number } {
  const left = m.I - m.S;
  const surplus = Math.max(0, left);
  const fromCut = Math.max(0, LEAN_CUT_MAX * Math.max(0, m.disc) + Math.min(0, left));
  return { surplus, fromCut, total: surplus + fromCut };
}

export type CardState = "ok" | "mid" | "bad" | "blocked";
export type ActionIcon = "cut" | "loan" | "save" | "trim" | "receipt" | "card";
export interface CardAction {
  icon: ActionIcon;
  text: string; // "{amount}" marks where the highlighted amount goes
  amount?: string;
}
export interface PlanCard {
  timing: string;
  timingNote?: string;
  actions: CardAction[];
  empty?: string;
  runway: number | null | undefined; // undefined = blocked ("Can't save yet")
  state: CardState;
  pill?: string;
}
export interface PlanCards {
  durationMonths: number;
  income: number;
  incomeNote: string;
  oneOff: number;
  nothing: PlanCard;
  short: PlanCard;
  long: PlanCard;
  facts: {
    safe: boolean;
    wiped: boolean;
    capped: boolean;
    leanCut: number;
    fund: ReturnType<typeof goalPlan>;
    cut: number;
    save: number;
    hitIn: HitIn;
    makesItSave: number;
    savedAtHit: number;
    fundTarget: number;
    fundMonths: number | null; // months of saving `save` to fill the fund; 0 = already full; null = never
    freeable: ReturnType<typeof freeable>;
    split: { fromSurplus: number; fromCut: number };
    tooMuch: boolean;
    longWiped: boolean; // the one-off is bigger than their savings even after saving
    overspend: number; // how much more they spend than earn each month (0 if they don't)
    longState: "covered" | "blocked" | "saving";
  };
}

/** State and pill for a runway against the shock's duration. Never a green pill. */
function grade(runway: number | null, dur: number, wiped = false): Pick<PlanCard, "state" | "pill"> {
  if (wiped) return { state: "bad", pill: "Can't cover the bill" };
  if (runway === null || runway >= dur) return { state: "ok" };
  return { state: runway >= dur * 0.5 ? "mid" : "bad", pill: `${(dur - runway).toFixed(1)} months short` };
}

export function planCards(m: Metrics, shock: Shock, mode: Mode, opts: PlanOptions = {}): PlanCards {
  const dur = shock.durationMonths;
  const base = scenario(m, shock, mode);
  const oneOff = base.oneOff;
  const wiped = oneOff > 0 && base.bufferLeft <= 0;
  const safe = !wiped && (base.runway === null || base.runway >= dur);
  const cut = m.disc > 0 ? clampCut(opts.cut ?? leanCut(m)) : 0;
  const capped = m.disc > 0 && 1 - m.lean / m.disc > LEAN_CUT_MAX;
  const ongoing = shock.incomePct < 1 || shock.jobLoss || shock.billsPct !== 0 || shock.extraMonthly > 0;

  const nothing: PlanCard = {
    timing: "Hits today",
    actions: [],
    empty: "Nothing. Spending stays the same.",
    runway: base.runway,
    ...grade(base.runway, dur, wiped),
  };

  // ---- Short term: one plan, every lever at once ----
  const cutActions: CardAction[] = [];
  if (m.P > 0) cutActions.push({ icon: "loan", text: "Pause the {amount} loan payment", amount: money(m.P) });
  if (m.disc > 0)
    cutActions.push({ icon: "cut", text: "Cut card & cash spending to {amount}/mo", amount: money(m.disc * (1 - cut)) });
  const levers = shortLevers(m, cut);
  let short: PlanCard;
  if (safe) {
    short = {
      timing: "Hits today",
      timingNote: "no cuts needed",
      actions: [],
      empty: `Nothing to do. Their savings already outlast the ${dur} months.`,
      runway: base.runway,
      ...grade(base.runway, dur),
    };
  } else if (wiped) {
    const spreadShock = { ...shock, oneOffMult: 0, oneOffAbs: 0, extraMonthly: shock.extraMonthly + oneOff / 12 };
    const runway = scenario(m, spreadShock, mode, ongoing ? levers : undefined).runway;
    short = {
      timing: "Hits today",
      timingNote: "they act fast",
      actions: [
        { icon: "receipt", text: "Spread the bill over a {amount}", amount: "12-month plan" },
        { icon: "card", text: "Pay {amount} a month", amount: money(oneOff / 12) },
        ...(ongoing ? cutActions : []),
      ],
      runway,
      ...grade(runway, dur),
    };
  } else {
    const runway = scenario(m, shock, mode, levers).runway;
    short = {
      timing: "Hits today",
      timingNote: "they act fast",
      actions: cutActions,
      empty: cutActions.length ? undefined : "No flexible spending or loan payment to cut.",
      runway,
      ...grade(runway, dur),
    };
  }

  // ---- Long term: auto-save every month, then the shock hits in 6 months, 1 year or 2 years ----
  const hitIn: HitIn = HIT_INS.includes(opts.hitIn as HitIn) ? (opts.hitIn as HitIn) : 12;
  const makesItSave = justMakesItSave(m, shock, mode, hitIn);
  const free = freeable(m);
  const overspend = Math.max(0, m.S - m.I);
  const covered = makesItSave === 0;
  const blocked = !covered && free.total <= 0;
  const longState = covered ? "covered" : blocked ? "blocked" : "saving";
  const saveRaw = opts.save ?? (blocked ? 0 : makesItSave);
  const save = Number.isFinite(saveRaw) ? Math.max(0, saveRaw) : 0;
  const savedAtHit = m.B + save * hitIn;
  const g = goalPlan(m, mode, 0.5);
  const fundMonths = g.shortfall === 0 ? 0 : save > 0 ? Math.ceil(g.shortfall / save) : null;
  const tooMuch = save > free.total + 1e-9;
  const split = { fromSurplus: Math.min(save, free.surplus), fromCut: Math.max(0, Math.min(save - free.surplus, free.fromCut)) };
  const longSc = scenario({ ...m, B: savedAtHit }, shock, mode);
  const longWiped = longSc.oneOff > 0 && longSc.bufferLeft <= 0;
  const hit = hitInText(hitIn);
  let long: PlanCard;
  if (blocked && save === 0) {
    long = {
      timing: `Hits in ${hitIn} months`,
      timingNote: "after saving",
      actions: [],
      empty: `They spend ${money(overspend)} a month more than they earn. Fix that first.`,
      runway: longSc.runway,
      state: "blocked",
    };
  } else {
    const fundLine: CardAction =
      fundMonths === 0
        ? { icon: "save", text: "Their {amount} fund is already full", amount: compact(g.target) }
        : fundMonths === null
          ? { icon: "save", text: "Without saving, the {amount} fund never fills", amount: compact(g.target) }
          : {
              icon: "save",
              text: `Full {amount} fund in ${fundMonths} months${fundMonths <= hitIn ? " ✓ full in time" : ", so not full yet"}`,
              amount: compact(g.target),
            };
    const actions: CardAction[] = [
      { icon: "save", text: `After ${hit} they have {amount} saved`, amount: compact(savedAtHit) },
      fundLine,
      covered ? { icon: "save", text: "No saving needed" } : { icon: "save", text: "Makes it from {amount}/mo", amount: money(makesItSave) },
    ];
    if (tooMuch)
      actions.push({ icon: "trim", text: free.total <= 0 ? "They have nothing to free up yet" : hitIn < 24 ? "More than they can free up: try 2 years" : "More than they can free up" });
    long = {
      timing: `Hits in ${hitIn} months`,
      timingNote: "they saved first",
      actions,
      runway: longSc.runway,
      ...grade(longSc.runway, dur, longWiped),
    };
  }

  return {
    durationMonths: dur,
    income: base.income,
    incomeNote: base.incomeNote,
    oneOff,
    nothing,
    short,
    long,
    facts: {
      safe, wiped, capped, leanCut: cut, fund: g, cut, save, hitIn, makesItSave, savedAtHit,
      fundTarget: g.target, fundMonths, freeable: free, split, tooMuch, longWiped, overspend, longState,
    },
  };
}

function clampCut(x: number): number {
  return Number.isFinite(x) ? Math.min(LEAN_CUT_MAX, Math.max(LEAN_CUT_MIN, x)) : LEAN_CUT_MIN;
}

/** Levers of the short-term plan. */
function shortLevers(m: Metrics, cut: number): Levers {
  return { discCut: m.disc > 0 ? cut : 0, pauseLoan: m.P > 0 };
}

/**
 * Month-by-month savings from the day the shock hits (index 0) for the three plans, plus each plan's lowest
 * point while the shock lasts (negative = in debt).
 */
export function planPaths(m: Metrics, shock: Shock, mode: Mode, opts: PlanOptions, horizon: number) {
  const c = planCards(m, shock, mode, opts);
  const bal = (pts: { balance: number }[]) => pts.map((p) => p.balance);
  const nothing = bal(balancePath(m, shock, mode, NO_LEVERS, horizon));
  let short: number[];
  if (c.facts.safe) short = nothing;
  else if (c.facts.wiped) {
    const ongoing = shock.incomePct < 1 || shock.jobLoss || shock.billsPct !== 0 || shock.extraMonthly > 0;
    const spread = { ...shock, oneOffMult: 0, oneOffAbs: 0, extraMonthly: shock.extraMonthly + c.oneOff / 12 };
    short = bal(balancePath(m, spread, mode, ongoing ? shortLevers(m, c.facts.cut) : NO_LEVERS, horizon));
    // the instalments run for the whole 12-month plan, even when the shock itself is shorter
    const inst = c.oneOff / SPREAD_MONTHS;
    short = short.map((v, t) => (t > shock.durationMonths ? v - inst * Math.max(0, Math.min(t, SPREAD_MONTHS) - shock.durationMonths) : v));
  } else short = bal(balancePath(m, shock, mode, shortLevers(m, c.facts.cut), horizon));
  const long = bal(balancePath({ ...m, B: c.facts.savedAtHit }, shock, mode, NO_LEVERS, horizon));
  const dur = Math.min(shock.durationMonths, horizon);
  const low = (p: number[]) => Math.min(...p.slice(0, dur + 1));
  /** Money at the end of the shock, for each card: debt (0 when the card makes it), when, and whether it's the bill. */
  const endOf = (k: "nothing" | "short" | "long", p: number[]) => {
    const span = p.slice(0, dur + 1);
    const lo = Math.min(...span);
    const at = span.indexOf(lo);
    const ok = c[k].state === "ok";
    const debt = ok ? 0 : Math.max(0, -lo);
    const billPlan = k === "nothing" ? c.facts.wiped : k === "long" ? c.facts.longWiped : false;
    return {
      debt,
      left: ok ? Math.max(0, p[dur]) : p[dur],
      fromNow: at + (k === "long" ? c.facts.hitIn : 0), // months from today; the long plan saves first
      bill: debt > 0 && at === 0 && billPlan,
    };
  };
  return {
    nothing,
    short,
    long,
    low: { nothing: low(nothing), short: low(short), long: low(long) },
    end: { nothing: endOf("nothing", nothing), short: endOf("short", short), long: endOf("long", long) },
  };
}
