"use client";

import { useState } from "react";
import type { GroupStat } from "@/lib/data";
import { money } from "@/lib/engine";
import { spendRange, tenthName } from "@/lib/finding";
import { k } from "../format";
import { JarChart, SliceChart } from "./charts";

export function AllCustomers({ groups, onCompare }: { groups: GroupStat[]; onCompare: (b: number) => void }) {
  const [hov, setHov] = useState<number | null>(null);
  const [sel, setSel] = useState(9);
  const hi = hov ?? sel;
  const d = groups[hi];
  const lo = groups[0];
  const top = groups[9];
  const [spLo, spHi] = spendRange(groups.slice(4));

  const points: [string, string][] = [
    [`Income climbs ${Math.round(top.medianIncome / lo.medianIncome)}×`, `${k(lo.medianIncome)} a month at the bottom, ${k(top.medianIncome)} at the top.`],
    ["Spending climbs with it", `From the middle up, ${spLo}–${spHi}% of every paycheque goes back out.`],
    ["Savings don't keep up", `${lo.bufferMonths.toFixed(1)} months at the bottom, ${top.bufferMonths.toFixed(1)} at the top.`],
  ];
  const chart = { groups, hl: hi, hov, onHover: setHov, onPick: setSel };

  return (
    <div className="grid gap-[26px] md:grid-cols-[300px_minmax(0,1fr)]">
      <div>
        <div className="text-[13px] font-semibold text-accent-ink">Our biggest finding</div>
        <h1 className="mt-2 text-[34px] leading-[1.08] font-bold tracking-[-0.035em]">The more you earn, the fewer months you survive.</h1>
        <div className="mt-[18px] grid gap-[13px]">
          {points.map(([t, s], i) => (
            <div key={t} className="flex gap-3">
              <span className="grid size-6 flex-none place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink">{i + 1}</span>
              <div>
                <b className="text-[14.5px]">{t}</b>
                <div className="mt-px text-[13px] text-muted">{s}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-[18px] rounded-2xl border border-line bg-surface px-4 py-3.5">
          <div className="text-[11.5px] tracking-[.07em] text-muted uppercase">
            {tenthName(hi)}
            {hov === null && " · hover a bar"}
          </div>
          <div className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-[5px] text-[13.5px]">
            <span className="text-muted">Money in</span>
            <b className="tnum">{money(d.medianIncome)}</b>
            <span className="text-muted">Money out</span>
            <b className="tnum">{money(d.medianSpending)}</b>
            <span className="text-muted">Savings</span>
            <b className="tnum">{money(d.medianBuffer)}</b>
            <span className="text-muted">Lasts</span>
            <b className={`tnum ${d.bufferMonths < 3 ? "text-critical-text" : ""}`}>{d.bufferMonths.toFixed(1)} months</b>
          </div>
        </div>
        <button onClick={() => onCompare(hi === 0 ? 9 : hi)} className="btn btn-primary mt-4 rounded-full px-5 py-[11px] text-[14.5px]">
          Compare with {hi === 0 ? "the top tenth" : "the bottom tenth"} →
        </button>
      </div>

      <div className="rounded-3xl border border-line bg-surface px-[22px] py-4 shadow-sm">
        <b className="text-[14.5px]">Each paycheque is a tangerine. The % is how much is left after spending.</b>
        <div className="mt-1.5">
          <SliceChart {...chart} />
        </div>
        <div className="mt-1.5 mb-2.5 h-px bg-line" />
        <b className="text-[14.5px]">Their savings jar: how many months it covers</b>
        <div className="mt-1">
          <JarChart {...chart} />
        </div>
      </div>
    </div>
  );
}
