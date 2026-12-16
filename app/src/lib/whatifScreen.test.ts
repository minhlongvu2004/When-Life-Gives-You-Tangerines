import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Metrics } from "./engine";
import { moodOf, runway } from "./landing";
import { GOAL_TEMPLATES, newGoal } from "./whatif/goals";
import { badDefaults, SCENARIOS, WELL_DEFAULT } from "./whatif/scenarios";
import { HORIZONS, simulate } from "./whatif/simulate";
import { guidance } from "./whatif/story";
import { answer, balanceAt, COUNT, cushionNeeded, firstDebt, full, MAIN_FIELD, monthAt, moodAt, short, sliderRange } from "./whatifScreen";

const now = { y: 2026, m: 12 };
const raw = JSON.parse(readFileSync(path.join(__dirname, "../../public/data/metrics.json"), "utf8")) as { columns: string[]; rows: (number | string)[][] };
const everyone = raw.rows.map((row) => Object.fromEntries(raw.columns.map((c, i) => [c, row[i]])) as unknown as Metrics);
const customer = (id: number) => everyone.find((m) => m.id === id)!;
const FEATURED = [52783, 97509, 43402, 76493];

function futures(m: Metrics, kind: (typeof SCENARIOS)[number]["kind"], h: number) {
  const def = SCENARIOS.find((s) => s.kind === kind)!;
  const values = def.defaults(m, now);
  const base = { m, compiled: def.compile(values, m, now), goals: [newGoal(GOAL_TEMPLATES[0], m, now, null)], now, loanEndsAt: null };
  const well = simulate({ ...base, a: WELL_DEFAULT });
  const bad = simulate({ ...base, a: badDefaults(kind) });
  const tips = guidance({ def, decision: def.decision(values, m, now), m, now, h, well, bad });
  return { well, bad, said: answer({ m, well, bad, h, now, tip: tips.bad[0]?.title }) };
}

describe("money", () => {
  it("shortens and keeps the minus sign", () => {
    expect(short(57415.7)).toBe("$57.4K");
    expect(short(-31758)).toBe("−$31.8K");
    expect(short(124_300)).toBe("$124K");
    expect(short(618)).toBe("$618");
    expect(short(-0.2)).toBe("$0");
    expect(full(-31758.4)).toBe("−$31,758");
  });
});

describe("counting", () => {
  it("starts today and ends exactly on the chosen month", () => {
    expect(monthAt(0, 12)).toBe(0);
    expect(monthAt(COUNT.to, 12)).toBe(12);
    const { well } = futures(customer(52783), "job", 12);
    expect(balanceAt(well, 12)).toBe(well.points[12].balance);
    expect(balanceAt(well, well.points.length - 1)).toBe(well.points.at(-1)!.balance);
  });
});

describe("the time bar's warning", () => {
  it("marks the first month in debt, only inside the timeframe", () => {
    const { well, bad } = futures(customer(52783), "job", 12);
    const at = firstDebt(bad, 12)!;
    expect(bad.points[at].balance).toBeLessThan(0);
    expect(bad.points[at - 1].balance).toBeGreaterThanOrEqual(0);
    expect(firstDebt(bad, at - 1)).toBeNull();
    expect(firstDebt(well, 12)).toBeNull();
  });
});

describe("the face", () => {
  it("is the Engine page's face today", () => {
    for (const id of FEATURED) {
      const m = customer(id);
      expect(moodAt(m, m.B, 0)).toBe(moodOf(runway(m)));
    }
  });
  it("then follows the money", () => {
    const m = { ...customer(52783), B: 1000 };
    expect(moodAt(m, 1500, 3)).toBe("happy");
    expect(moodAt(m, 800, 3)).toBe("ok");
    expect(moodAt(m, 300, 3)).toBe("worried");
    expect(moodAt(m, -1, 3)).toBe("sad");
  });
});

describe("the answer", () => {
  it("for #52783's new job is a $31,758 cushion and how long it takes", () => {
    const { well, bad, said } = futures(customer(52783), "job", 12);
    expect(short(well.points[12].balance)).toBe("$57.4K");
    expect(short(bad.points[12].balance)).toBe("−$31.8K");
    expect(said).toEqual({ head: "Build a $31,758 cushion first", sub: "At $482 a month, that takes 5.5 years." });
  });

  it("names the month savings run out when that is after the timeframe", () => {
    expect(futures(customer(52783), "car", 12).said.head).toBe("Safe until Apr '28");
  });

  it("says so when saving up would take decades", () => {
    expect(futures(customer(52783), "school", 36).said.sub).toContain("Not realistic");
  });

  it("the cushion really keeps both futures out of debt", () => {
    const { well, bad } = futures(customer(52783), "house", 12);
    const need = cushionNeeded(well, bad, 12);
    expect(need).toBeGreaterThan(0);
    for (const f of [well, bad]) {
      const saved = simulate({ ...f.input, m: { ...f.input.m, B: f.input.m.B + need } });
      expect(Math.min(...saved.points.slice(0, 13).map((p) => p.balance))).toBeGreaterThanOrEqual(-1);
    }
  });

  it("is never blank or wrong about debt, for any kind of customer, choice and timeframe", () => {
    const wrong: string[] = [];
    // everyone already in debt, and a spread of the rest (all 4,500 pass too, but take a minute)
    for (const m of everyone.filter((x, i) => x.B < 0 || i % 40 === 0))
      for (const { kind } of SCENARIOS)
        for (const h of HORIZONS) {
          const { bad, said } = futures(m, kind, h);
          const text = `${said.head} | ${said.sub}`;
          const inDebt = Math.min(...bad.points.slice(0, h + 1).map((p) => p.balance)) < 0;
          if (!said.head || !said.sub || /undefined|NaN|Infinity|Today|\$0\b/.test(text) || (inDebt && /^Safe/.test(said.head))) wrong.push(`#${m.id} ${kind} ${h}: ${text}`);
        }
    expect(wrong.length, wrong.slice(0, 12).join("\n")).toBe(0);
  });
});

describe("the main slider", () => {
  it("exists for every choice and includes the starting value", () => {
    for (const m of everyone) {
      for (const s of SCENARIOS) {
        const f = s.fields.find((x) => x.key === MAIN_FIELD[s.kind].key)!;
        expect(f, s.kind).toBeDefined();
        const start = Number(s.defaults(m, now)[f.key]);
        const { min, max } = sliderRange(f, start);
        expect(min).toBeLessThan(max);
        expect(start).toBeGreaterThanOrEqual(min);
        expect(start).toBeLessThanOrEqual(max);
      }
    }
  });
});
