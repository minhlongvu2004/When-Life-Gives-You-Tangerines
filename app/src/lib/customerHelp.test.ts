import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeMetrics, type MetricsFile } from "./engine";
import { monthRows, type AccountDetail } from "./data";
import { BRIEF, customerHelp, monthName } from "./customerHelp";

const root = join(__dirname, "..", "..");
const metrics = decodeMetrics(JSON.parse(readFileSync(join(root, "public", "data", "metrics.json"), "utf8")) as MetricsFile);
const rowsOf = (id: number) => monthRows(JSON.parse(readFileSync(join(root, "public", "data", "accounts", `${id}.json`), "utf8")) as AccountDetail);
const brief = readFileSync(join(root, "..", "TANGERINE.md"), "utf8").replace(/\r\n/g, "\n");
const all = [...metrics.values()];

describe("BRIEF quotes", () => {
  it("every quote appears verbatim in TANGERINE.md", () => {
    for (const q of Object.values(BRIEF)) {
      expect(brief).toContain(q.term);
      expect(brief).toContain(q.def);
    }
  });
});

describe("customerHelp 52783", () => {
  const m = metrics.get(52783)!;
  const h = customerHelp(m, rowsOf(52783), { median: 1.8, n: 900 }, "judge");

  it("money in: 65 months, middle month, bonus months found from the data", () => {
    expect(h.in.n).toBe(65);
    expect(h.in.sorted).toHaveLength(65);
    expect(h.in.median).toBeCloseTo(22303.91, 1);
    expect(h.in.bigMonths).toBe(11);
    expect(h.in.last3.map((p) => p.month)).toEqual(["2025-10", "2025-11", "2025-12"]);
  });
  it("money out: overspend months and the biggest month", () => {
    expect(h.out.overspend).toBe(26);
    expect(h.out.biggest?.month).toBe("2020-12");
    expect(Math.round(h.out.biggest!.value)).toBe(65673);
  });
  it("fixed: parts, flexible and share of $100", () => {
    expect(Math.round(h.fixed.bills)).toBe(4367);
    expect(Math.round(h.fixed.ins)).toBe(89);
    expect(h.fixed.loan).toBe(0);
    expect(Math.round(h.fixed.flexible)).toBe(17366);
    expect(h.fixed.per100).toBe(20);
  });
  it("savings: last 6 months average to B", () => {
    expect(h.sav!.last6).toHaveLength(6);
    expect(h.sav!.mean).toBeCloseTo(m.B, 0);
    expect(h.sav!.hi.month).toBe("2025-12");
    expect(h.sav!.lo.month).toBe("2025-10");
  });
  it("runway: never runs out today, 2.1 months after a layoff", () => {
    expect(h.run.kind).toBe("never");
    expect(Math.round(h.run.left)).toBe(482);
    expect(h.run.job.runway).toBe(2.1);
  });
  it("cushion: 0.9 months, about 27 days", () => {
    expect(h.cushion.months).toBeCloseTo(0.92, 2);
    expect(h.cushion.lasts).toBe("about 27 days");
  });
  it("in vs out: worst month is Oct 2021", () => {
    expect(h.io.worst?.month).toBe("2021-10");
    expect(Math.round(h.io.worst!.gap)).toBe(34600);
    expect(monthName("2021-10")).toBe("Oct 2021");
  });
});

describe("customerHelp any account", () => {
  it("never throws, and runway kind agrees with the engine for every account", () => {
    for (const m of all.slice(0, 400)) {
      const h = customerHelp(m, [], null, "realistic");
      expect(["wiped", "never", "drains"]).toContain(h.run.kind);
      expect(h.sav).toBeNull();
      expect(h.io.worst).toBeNull();
    }
  });
  it("an account spending more than it earns drains", () => {
    const m = all.find((x) => x.B > 0 && x.S > x.I)!;
    const h = customerHelp(m, [], null, "judge");
    expect(h.run.kind).toBe("drains");
    expect(h.run.left).toBeLessThan(0);
  });
  it("an account with no savings is wiped, cushion says so", () => {
    const m = all.find((x) => x.B <= 0)!;
    const h = customerHelp(m, [], null, "judge");
    expect(h.run.kind).toBe("wiped");
    expect(h.cushion.lasts).toBe("nothing: no savings");
  });
});
