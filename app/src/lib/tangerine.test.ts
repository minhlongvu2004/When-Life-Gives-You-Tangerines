import { describe, expect, it } from "vitest";
import { debtLevel } from "./tangerine";

describe("debtLevel", () => {
  it("is 0 when not in debt", () => {
    expect(debtLevel(0, 20056)).toBe(0);
    expect(debtLevel(-5, 20056)).toBe(0);
  });
  it("has a visible floor for tiny debt", () => {
    expect(debtLevel(100, 20056)).toBe(0.06);
  });
  it("grows with the square root of debt vs savings", () => {
    expect(debtLevel(37274, 20056)).toBeCloseTo(0.964, 3);
  });
  it("caps at 1", () => {
    expect(debtLevel(1e9, 20056)).toBe(1);
  });
  it("is fully rotten when there were no savings", () => {
    expect(debtLevel(500, 0)).toBe(1);
  });
});
