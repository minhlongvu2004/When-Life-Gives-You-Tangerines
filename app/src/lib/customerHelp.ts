// Facts behind the "?" popovers on the Customer step. Pure: every number is derived from the
// customer's own metrics and monthly rows, so nothing here is specific to one account.

import { NO_SHOCK, scenario, type Metrics, type Mode, type Scenario } from "./engine";
import { SHOCK_PRESETS } from "./shocks";
import type { MonthRow } from "./data";

/** The judges' definitions, quoted word for word from TANGERINE.md (a test checks this). */
export const BRIEF = {
  I: { term: "**Typical monthly money in** (I)", def: "Median of `money_in`" },
  F: {
    term: "**Typical fixed costs** (F)",
    def: "Median of `household_bills + insurance + loan_payments` (shown in part 1, not used in runway)",
  },
  S: { term: "**Typical monthly spending** (S)", def: "Median of `money_out`" },
  B: { term: "**Buffer** (B)", def: "Mean of `avg_daily_balance` over the account's last 6 rows, sorted by month" },
  R: {
    term: "**Runway** (months) = buffer left after one-off costs ÷ monthly shortfall:",
    def: [
      "buffer_left = B - one_off_costs",
      "gap         = spending_after_shock - income_after_shock",
      "if buffer_left <= 0:  runway = 0",
      'elif gap <= 0:        runway = "no shortfall (120+)"',
      "else:                 runway = min(buffer_left / gap, 120)",
    ].join("\n"),
  },
} as const;

/** Strip the markdown bold the brief uses, for display. */
export const plain = (s: string) => s.replace(/\*\*/g, "");

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2021-10" → "Oct 2021" */
export const monthName = (ym: string) => `${MON[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

export interface MonthPoint {
  month: string;
  value: number;
}

export interface CustomerHelp {
  cushion: { months: number; peer: number | null; peerN: number | null; lasts: string; inDebt: boolean };
  in: { median: number; n: number; sorted: number[]; bigCut: number; bigMonths: number; last3: MonthPoint[] };
  fixed: { F: number; bills: number; ins: number; loan: number; flexible: number; per100: number };
  out: { median: number; n: number; sorted: number[]; overspend: number; biggest: MonthPoint | null };
  sav: { last6: MonthPoint[]; mean: number; hi: MonthPoint; lo: MonthPoint } | null;
  run: { kind: "wiped" | "never" | "drains"; base: Scenario; left: number; job: Scenario };
  io: { n: number; overspend: number; worst: { month: string; in: number; out: number; gap: number } | null };
}

/** A month counts as a "big" money-in month (bonus, one-off) when it is 25% above the middle month. */
export const BIG_MONTH = 1.25;

export function customerHelp(m: Metrics, rows: MonthRow[], peers: { median: number; n: number } | null, mode: Mode): CustomerHelp {
  const ins = rows.map((r) => r.money_in);
  const outs = rows.map((r) => r.money_out);
  const sortNum = (a: number[]) => [...a].sort((x, y) => x - y);
  const overspend = rows.filter((r) => r.money_out > r.money_in).length;

  const months = m.S > 0 ? m.B / m.S : 0;
  const lasts =
    m.B <= 0 ? "nothing: no savings" : months < 1 ? `about ${Math.floor(months * 30)} days` : `about ${months.toFixed(1)} months`;

  let biggest: MonthPoint | null = null;
  for (const r of rows) if (!biggest || r.money_out > biggest.value) biggest = { month: r.month, value: r.money_out };

  let worst: CustomerHelp["io"]["worst"] = null;
  for (const r of rows) {
    const gap = r.money_out - r.money_in;
    if (gap > 0 && (!worst || gap > worst.gap)) worst = { month: r.month, in: r.money_in, out: r.money_out, gap };
  }

  let sav: CustomerHelp["sav"] = null;
  if (rows.length) {
    const last6 = rows.slice(-6).map((r) => ({ month: r.month, value: r.avg_daily_balance }));
    const mean = last6.reduce((a, p) => a + p.value, 0) / last6.length;
    const hi = last6.reduce((a, p) => (p.value > a.value ? p : a));
    const lo = last6.reduce((a, p) => (p.value < a.value ? p : a));
    sav = { last6, mean, hi, lo };
  }

  const base = scenario(m, NO_SHOCK, mode);
  const job = scenario(m, SHOCK_PRESETS.find((p) => p.key === "job")!.build(m), mode);

  return {
    cushion: { months, peer: peers?.median ?? null, peerN: peers?.n ?? null, lasts, inDebt: m.B <= 0 },
    in: {
      median: m.I,
      n: rows.length,
      sorted: sortNum(ins),
      bigCut: m.I * BIG_MONTH,
      bigMonths: ins.filter((x) => x > m.I * BIG_MONTH).length,
      last3: rows.slice(-3).map((r) => ({ month: r.month, value: r.money_in })),
    },
    fixed: {
      F: m.F,
      bills: m.H,
      ins: m.ins,
      loan: m.loanPay,
      flexible: Math.max(0, m.S - m.F),
      per100: m.S > 0 ? Math.round((m.F / m.S) * 100) : 0,
    },
    out: { median: m.S, n: rows.length, sorted: sortNum(outs), overspend, biggest },
    sav,
    run: { kind: base.runway === 0 ? "wiped" : base.runway === null ? "never" : "drains", base, left: base.income - base.spending, job },
    io: { n: rows.length, overspend, worst },
  };
}
