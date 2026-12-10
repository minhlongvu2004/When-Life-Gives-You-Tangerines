import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeMetrics, NO_SHOCK, type Metrics, type MetricsFile } from "./engine";
import { SHOCK_PRESETS } from "./shocks";
import { activeChip, monthLabel, scrubAt, SHOCK_CHIPS, shockHeadline } from "./shockScreen";

const root = join(__dirname, "..", "..");
const metrics = decodeMetrics(JSON.parse(readFileSync(join(root, "public", "data", "metrics.json"), "utf8")) as MetricsFile);
const get = (id: number) => metrics.get(id)!;
const build = (key: string, m: Metrics) => SHOCK_PRESETS.find((p) => p.key === key)!.build(m);

describe("shockScreen", () => {
  const m = get(52783);
  const job = build("job", m);

  it("lists the eight chips in order", () => {
    expect(SHOCK_CHIPS.map((c) => c.key)).toEqual(["job", "cut-25", "rent", "utilities-25", "furnace", "medical", "car", "combo"]);
    expect(SHOCK_CHIPS[0]).toEqual({ key: "job", label: "Job loss", icon: "💼" });
  });
  it("job loss runs out in month 3", () => {
    expect(shockHeadline(m, job, "judge")).toEqual({ kind: "runsOut", month: 3 });
  });
  it("furnace bigger than savings wipes them out, in debt from month 0", () => {
    const f = build("furnace", m);
    expect(shockHeadline(m, f, "judge").kind).toBe("wiped");
    expect(scrubAt(m, f, "judge", 0).balance).toBeLessThan(0);
  });
  it("no shortfall when pension keeps paying (43402 realistic)", () => {
    expect(shockHeadline(get(43402), job, "realistic").kind).toBe("covered");
  });
  it("no shock at all", () => {
    expect(shockHeadline(m, NO_SHOCK, "judge").kind).toBe("none");
  });
  it("scrub follows the balance path and phases", () => {
    expect(scrubAt(m, job, "judge", 3).balance).toBeCloseTo(20056.49 - 3 * 9555.05, 0);
    expect(scrubAt(m, job, "judge", 0).phase).toBe("before");
    expect(scrubAt(m, job, "judge", 6).phase).toBe("shock");
    expect(scrubAt(m, job, "judge", 7).phase).toBe("after");
    expect(scrubAt(m, job, "judge", 7).income).toBeCloseTo(m.I, 2);
    expect(scrubAt(m, job, "judge", 2).income).toBeCloseTo(0.55 * m.I, 2);
  });
  it("highlights the chip that matches, none for a custom twist", () => {
    expect(activeChip(m, job)).toBe("job");
    expect(activeChip(m, { ...NO_SHOCK, extraMonthly: 400, durationMonths: 12 })).toBeNull();
  });
  it("labels months from now", () => {
    expect(monthLabel(2, { y: 2026, m: 12 })).toBe("Feb 2027");
    expect(monthLabel(0, { y: 2026, m: 12 })).toBe("Dec 2026");
  });
});
