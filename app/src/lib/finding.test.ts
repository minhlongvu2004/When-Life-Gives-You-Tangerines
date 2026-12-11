import { describe, expect, it } from "vitest";
import { keptShare, raceEnd, raceState, raceTitle, runwayTone, spendRange, tenthName, wedgePath } from "./finding";
import type { GroupStat } from "./data";

const g = (medianIncome: number, medianSpending: number, bufferMonths = 1) => ({ medianIncome, medianSpending, bufferMonths }) as GroupStat;

describe("keptShare", () => {
  it("is the share left after spending", () => {
    expect(keptShare(g(1579.53, 1326.88))).toBeCloseTo(0.16, 2);
    expect(keptShare(g(25473.54, 23002.53))).toBeCloseTo(0.097, 3);
  });
  it("never goes below zero or divides by zero", () => {
    expect(keptShare(g(1000, 1200))).toBe(0);
    expect(keptShare(g(0, 10))).toBe(0);
  });
});

describe("tenthName", () => {
  it("names the ends and uses ordinals in between", () => {
    expect([0, 1, 2, 3, 8, 9].map(tenthName)).toEqual(["Bottom tenth", "2nd tenth", "3rd tenth", "4th tenth", "9th tenth", "Top tenth"]);
  });
});

describe("wedgePath", () => {
  it("uses the large arc only past half a turn", () => {
    expect(wedgePath(0, 0, 10, 0.25)).toContain("0 0 1");
    expect(wedgePath(0, 0, 10, 0.75)).toContain("0 1 1");
  });
  it("starts at 12 o'clock", () => {
    expect(wedgePath(50, 50, 10, 0.1)).toMatch(/^M50,50 L50,40 /);
  });
});

describe("runwayTone", () => {
  it("splits at 3 and 6 months", () => {
    expect([9.03, 6, 4.5, 3, 2.9].map(runwayTone)).toEqual(["good", "good", "warn", "warn", "bad"]);
  });
});

describe("raceState", () => {
  it("starts full for everyone, whatever their savings", () => {
    expect(raceState(9.03, 0).frac).toBe(1);
    expect(raceState(1.63, 0).frac).toBe(1);
  });
  it("drains at each customer's own rate", () => {
    expect(raceState(2, 1).frac).toBeCloseTo(0.5);
    expect(raceState(8, 1).frac).toBeCloseTo(0.875);
  });
  it("runs out and then rots over 3 months", () => {
    expect(raceState(2, 2)).toMatchObject({ left: 0, gone: true, rot: 0 });
    expect(raceState(2, 3.5).rot).toBeCloseTo(0.5);
    expect(raceState(2, 10).rot).toBe(1);
  });
  it("is never gone before the race starts", () => {
    expect(raceState(0, 0).gone).toBe(false);
  });
  it("ends 1.5 months after the longer one runs out", () => {
    expect(raceEnd(9.03, 1.63)).toBeCloseTo(10.53);
  });
});

describe("raceTitle", () => {
  it("states the paradox with rounded ratios", () => {
    expect(raceTitle(g(1579.53, 0, 9.03), g(25473.54, 0, 1.63))).toEqual({ kind: "paradox", more: "16× more", shorter: "5.5× shorter" });
    expect(raceTitle(g(1579.53, 0, 9.03), g(4450.27, 0, 4.85))).toEqual({ kind: "paradox", more: "2.8× more", shorter: "1.9× shorter" });
  });
  it("flags exceptions and a poorer B", () => {
    expect(raceTitle(g(3454.77, 0, 4.52), g(4450.27, 0, 4.85)).kind).toBe("exception");
    expect(raceTitle(g(5000, 0, 2), g(1000, 0, 9)).kind).toBe("pick");
  });
});

describe("spendRange", () => {
  it("gives the lowest and highest share spent", () => {
    expect(spendRange([g(100, 90), g(100, 98), g(100, 94)])).toEqual([90, 98]);
  });
});
