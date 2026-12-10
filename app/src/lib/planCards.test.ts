import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeMetrics, NO_SHOCK, type MetricsFile } from "./engine";
import { freeable, justMakesItSave, leanCut, planCards, planPaths } from "./planCards";

const root = join(__dirname, "..", "..");
const metrics = decodeMetrics(JSON.parse(readFileSync(join(root, "public", "data", "metrics.json"), "utf8")) as MetricsFile);
const all = [...metrics.values()];
const get = (id: number) => metrics.get(id)!;
const JOB = { ...NO_SHOCK, jobLoss: true, incomePct: 0.55, durationMonths: 6 };
const JOB9 = { ...JOB, incomePct: 0.5, durationMonths: 9 };
const FURNACE = { ...NO_SHOCK, oneOffMult: 1 };
const RENT = { ...NO_SHOCK, billsPct: 0.15, durationMonths: 12 };

describe("planCards", () => {
  it("52783 laid off: 2.1 / 3.4 / 6.0", () => {
    const c = planCards(get(52783), JOB, "judge");
    expect([c.nothing.runway, c.short.runway, c.long.runway]).toEqual([2.1, 3.4, 6.0]);
    expect(c.nothing.pill).toBe("3.9 months short");
    expect(c.short.actions).toEqual([{ icon: "cut", text: "Cut card & cash spending to {amount}/mo", amount: "$13,833" }]);
    expect(c.long.timing).toBe("Hits in 12 months");
    expect(c.facts.save).toBe(3110);
    expect(c.facts.hitIn).toBe(12);
    expect(c.long.actions.map((a) => a.amount)).toEqual(["$57.4K", "$57.3K", "$3,110"]);
    expect(c.long.pill).toBeUndefined(); // never a green pill
  });
  it("52783 EI 50% for 9 months: long card is short", () => {
    const c = planCards(get(52783), JOB9, "judge");
    expect([c.nothing.runway, c.short.runway]).toEqual([1.9, 2.9]);
    expect(c.long.runway).toBeGreaterThanOrEqual(9); // opens on the saving that just makes it
    expect(planCards(get(52783), JOB9, "judge", { save: 1000 }).long.pill).toMatch(/months short$/);
  });
  it("52783 furnace: bill too big, spread it", () => {
    const c = planCards(get(52783), FURNACE, "judge");
    expect(c.nothing).toMatchObject({ runway: 0, state: "bad", pill: "Can't cover the bill" });
    expect(c.short.runway).toBe(15.0);
    expect(c.short.actions.map((a) => a.amount)).toEqual(["12-month plan", "$1,819"]);
  });
  it("76493: loan paused, cut capped at 50%, fund blocked", () => {
    const c = planCards(get(76493), JOB, "judge");
    expect(c.short.runway).toBe(4.7);
    expect(c.short.actions.map((a) => a.amount)).toEqual(["$4,857", "$315"]);
    expect(c.facts.capped).toBe(true);
    expect(["blocked", "saving"]).toContain(c.facts.longState);
    expect(JSON.stringify(c)).not.toMatch(/NaN|Infinity|-\$0|−\$0\b/);
  });
  it("97509 and 43402: safe and funded still show months", () => {
    for (const id of [97509, 43402]) {
      const c = planCards(get(id), JOB, "judge");
      expect(c.short.runway).toBe(c.nothing.runway);
      expect(c.long.runway).toBe(c.nothing.runway);
      expect(c.short.actions).toEqual([]);
      expect(c.short.empty).toBe("Nothing to do. Their savings already outlast the 6 months.");
      expect(c.facts.longState).toBe("covered");
      expect(c.facts.save).toBe(0);
    }
  });
  it("realistic mode uses the EI cap", () => expect(planCards(get(52783), JOB, "realistic").nothing.runway).toBe(1.1));
  it("rent shock: no EI, already safe", () => {
    const c = planCards(get(52783), RENT, "judge");
    expect(c.nothing.runway).toBe(115.7);
    expect(c.facts.safe).toBe(true);
  });
  it("nothing to cut", () => {
    const m = { ...get(52783), I: 1000, S: 2000, B: 1000, disc: 0, lean: 0, P: 0 };
    const c = planCards(m, JOB, "judge");
    expect(c.short.actions).toEqual([]);
    expect(c.short.empty).toBe("No flexible spending or loan payment to cut.");
    expect(c.short.runway).toBe(c.nothing.runway);
  });
  it("job loss without EI (main's preset): income 0, strip flags no EI", () => {
    const c = planCards(get(52783), { ...JOB, incomePct: 0 }, "judge");
    expect(c.income).toBe(0);
    expect(c.nothing.runway).toBe(0.9);
  });
  it("bill too big plus an income cut: spread AND cut; pure one-off: spread only", () => {
    const combo = { ...NO_SHOCK, incomePct: 0.75, oneOffMult: 1, durationMonths: 6 }; // main's "Income cut + emergency repair"
    expect(planCards(get(52783), combo, "judge").short.actions.map((a) => a.icon)).toEqual(["receipt", "card", "cut"]);
    expect(planCards(get(52783), FURNACE, "judge").short.actions.map((a) => a.icon)).toEqual(["receipt", "card"]);
  });
  it("furnace spread wording is generic", () =>
    expect(planCards(get(52783), FURNACE, "judge").short.actions[0].text).toBe("Spread the bill over a {amount}"));
  it("leanCut clamps to 10%..50%", () => {
    const base = get(52783);
    expect(leanCut({ ...base, disc: 100, lean: 120 })).toBe(0.1);
    expect(leanCut({ ...base, disc: 100, lean: 0 })).toBe(0.5);
    expect(leanCut({ ...base, disc: 0, lean: 0 })).toBe(0);
  });
  it("results never decrease from Do nothing to Short term for any account", () => {
    for (const m of all)
      for (const s of [JOB, JOB9, FURNACE]) {
        const c = planCards(m, s, "judge"),
          v = (r: number | null | undefined) => (r === null ? 1e9 : (r ?? -1));
        expect(v(c.short.runway)).toBeGreaterThanOrEqual(v(c.nothing.runway));
      }
  });
  it("long term: auto-save for a year, then the shock hits", () => {
    expect(planCards(get(52783), JOB, "judge").long.runway).toBe(6.0);
    expect(planCards(get(52783), JOB, "judge", { save: 2000 }).long.runway).toBe(4.6);
    expect(planCards(get(52783), JOB, "judge", { save: 1560, hitIn: 24 }).long.state).toBe("ok");
    expect(justMakesItSave(get(52783), JOB, "judge", 24)).toBe(1560);
    expect(planCards(get(52783), JOB, "judge", { save: 2000 }).facts.savedAtHit).toBeCloseTo(20056.49 + 24000, 1);
  });
  it("short term follows the cut slider", () => {
    expect(planCards(get(52783), JOB, "judge", { cut: 0.5 }).short.runway).toBeGreaterThan(3.4);
    expect(planCards(get(52783), JOB, "judge", { cut: 0.5 }).short.actions[0].amount).toBe("$8,742");
  });
  it("pension keeps paying (43402 realistic): nothing to save", () => {
    expect(planCards(get(43402), JOB, "realistic").facts.longState).toBe("covered");
  });
  it("what they can free up: surplus first, then the cut", () => {
    const f = freeable(get(52783));
    expect(Math.round(f.surplus)).toBe(482);
    expect(Math.round(f.fromCut)).toBe(8742);
    const c = planCards(get(52783), JOB, "judge");
    expect(Math.round(c.facts.split.fromSurplus)).toBe(482);
    expect(Math.round(c.facts.split.fromCut)).toBe(2628);
    expect(c.facts.tooMuch).toBe(false);
    expect(planCards(get(52783), JOB, "judge", { save: 20000 }).facts.tooMuch).toBe(true);
  });
  it("opening save always makes it, for every account", () => {
    for (const m of all) {
      const c = planCards(m, JOB, "judge");
      if (c.facts.longState === "saving") expect(c.long.runway === null || (c.long.runway ?? 0) >= 6).toBe(true);
      expect(Number.isFinite(c.facts.save)).toBe(true);
    }
  });
  it("paths start on shock day", () => {
    const p = planPaths(get(52783), JOB, "judge", {}, 12);
    expect(p.nothing).toHaveLength(13);
    expect(p.nothing[6]).toBeCloseTo(-37274, -1);
    expect(p.low.nothing).toBeCloseTo(-37274, -1);
    expect(p.long[0]).toBeCloseTo(20056.49 + 3110 * 12, 1);
    const f = planPaths(get(52783), FURNACE, "judge", {}, 12);
    expect(f.low.nothing).toBeLessThan(0);
    expect(f.nothing[0]).toBe(f.low.nothing);
  });
  it("debt figure: when it happens counts from today, long term after the saving", () => {
    const p = planPaths(get(52783), JOB, "judge", { save: 2000 }, 12);
    expect(p.end.nothing).toMatchObject({ fromNow: 6, bill: false });
    expect(p.end.nothing.debt).toBeCloseTo(37274, -1);
    expect(p.end.long.fromNow).toBe(18); // saves 12 months, then 6 months of shock
    expect(p.end.long.debt).toBeGreaterThan(0);
    const f = planPaths(get(52783), FURNACE, "judge", {}, 12);
    expect(f.end.nothing).toMatchObject({ fromNow: 0, bill: true });
    const huge = { ...NO_SHOCK, oneOffAbs: 200000 };
    expect(planPaths(get(52783), huge, "judge", { save: 0 }, 12).end.long.bill).toBe(true);
  });
  it("a card that makes it never shows debt, and needs no saving", () => {
    // 21271 laid off: the judges' runway rounds 5.96 up to 6.0, so it makes it
    const c = planCards(get(21271), JOB, "judge");
    expect(c.nothing.state).toBe("ok");
    expect(c.facts.longState).toBe("covered");
    expect(justMakesItSave(get(21271), JOB, "judge", 12)).toBe(0);
    const p = planPaths(get(21271), JOB, "judge", {}, 12);
    expect(p.end.nothing.debt).toBe(0);
    for (const m of all)
      for (const s of [JOB, FURNACE, RENT]) {
        const cc = planCards(m, s, "judge");
        const pp = planPaths(m, s, "judge", {}, 12);
        for (const k of ["nothing", "short", "long"] as const) if (cc[k].state === "ok") expect(pp.end[k].debt).toBe(0);
      }
  });
  it("spreading the bill keeps paying the instalment for all 12 months", () => {
    const p = planPaths(get(52783), FURNACE, "judge", {}, 12);
    const c = planCards(get(52783), FURNACE, "judge");
    const inst = c.oneOff / 12;
    expect(p.short[7] - p.short[6]).toBeCloseTo(get(52783).I - get(52783).S - inst, 0);
    expect(p.short[12]).toBeCloseTo(p.short[6] + 6 * (get(52783).I - get(52783).S - inst), 0);
  });
});
