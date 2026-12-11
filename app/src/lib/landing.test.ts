import { describe, expect, it } from "vitest";
import { monthsLabel, moodOf, pushAlong, quip, reelDigits, runway, shelfMood, toneOf } from "./landing";

describe("runway", () => {
  it("is savings over monthly spending", () => {
    expect(runway({ B: 20056, S: 21822 })).toBeCloseTo(0.92, 2);
    expect(runway({ B: 13571, S: 2202 })).toBeCloseTo(6.16, 2);
  });
  it("never divides by zero or goes negative", () => {
    expect(runway({ B: 500, S: 0 })).toBe(99);
    expect(runway({ B: -50, S: 100 })).toBe(0);
  });
});

describe("moodOf / toneOf", () => {
  it("gets happier with more months", () => {
    expect([0.5, 1, 3, 6, 9].map(moodOf)).toEqual(["panic", "worried", "ok", "happy", "cool"]);
  });
  it("rots only once settled on the shelf with under 0.6 months", () => {
    expect(shelfMood(0.5, true)).toBe("rotten");
    expect(shelfMood(0.5, false)).toBe("panic");
    expect(shelfMood(0.9, true)).toBe("panic");
  });
  it("uses the six-month target", () => {
    expect([0.5, 3, 5.99, 6].map(toneOf)).toEqual(["bad", "warn", "warn", "good"]);
  });
});

describe("labels", () => {
  it("formats months", () => {
    expect(monthsLabel(0.9)).toBe("0.9 months");
    expect(monthsLabel(1)).toBe("1.0 month");
    expect(monthsLabel(120)).toBe("99+ months");
    expect(quip(0.5)).toBe("0.5 months. Oof.");
    expect(quip(13)).toBe("13.0 months. Chill.");
  });
  it("splits an id into five reel digits", () => {
    expect(reelDigits(52783)).toEqual([5, 2, 7, 8, 3]);
    expect(reelDigits(42)).toEqual([0, 0, 0, 4, 2]);
  });
});

describe("pushAlong", () => {
  const s = (...slots: number[]) => slots.map((slot, i) => ({ id: i, slot }));
  it("does nothing when slot 0 is free", () => {
    const r = pushAlong(s(1, 2, 3, 4), 5);
    expect(r.stay.map((x) => x.slot)).toEqual([1, 2, 3, 4]);
    expect(r.fall).toEqual([]);
    expect(r.moved).toBe(false);
  });
  it("pushes only up to the first gap", () => {
    const r = pushAlong(s(0, 1, 3), 5);
    expect(r.stay.map((x) => x.slot)).toEqual([1, 2, 3]);
    expect(r.moved).toBe(true);
  });
  it("drops whoever is pushed off the end", () => {
    const r = pushAlong(s(0, 1, 2, 3, 4), 5);
    expect(r.stay.map((x) => x.slot)).toEqual([1, 2, 3, 4]);
    expect(r.fall.map((x) => x.id)).toEqual([4]);
  });
});
