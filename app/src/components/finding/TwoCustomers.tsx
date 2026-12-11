"use client";

import { useEffect, useState } from "react";
import type { GroupStat } from "@/lib/data";
import { money } from "@/lib/engine";
import { raceEnd, raceState, raceTitle, tenthName } from "@/lib/finding";
import { RaceTangerine } from "./art";

export interface Pair {
  a: number;
  b: number;
}

const STEP_MS = 55;

export function TwoCustomers({ groups, pair, onPair, onBack }: { groups: GroupStat[]; pair: Pair; onPair: (p: Pair) => void; onBack: () => void }) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const A = groups[pair.a];
  const B = groups[pair.b];
  const end = raceEnd(A.bufferMonths, B.bufferMonths);

  // one tenth of a month per tick, until the longer-lasting customer has run out
  const running = playing && t < end;
  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setT((cur) => Math.min(end, +(cur + 0.1).toFixed(1))), STEP_MS);
    return () => clearTimeout(id);
  }, [running, t, end]);

  const reset = () => {
    setPlaying(false);
    setT(0);
  };
  const pick = (k: keyof Pair, j: number) => {
    reset();
    onPair({ ...pair, [k]: j });
  };

  const title = raceTitle(A, B);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const rows: [string, string, string, boolean?][] = [
    ["Money in, per month", money(A.medianIncome), money(B.medianIncome)],
    ["Money out, per month", money(A.medianSpending), money(B.medianSpending)],
    ["Share they spend", pct(A.medianSpending / A.medianIncome), pct(B.medianSpending / B.medianIncome)],
    ["Savings in the bank", money(A.medianBuffer), money(B.medianBuffer)],
    ["Months savings last", A.bufferMonths.toFixed(1), B.bufferMonths.toFixed(1), true],
  ];

  const side = (key: keyof Pair) => {
    const i = pair[key];
    const g = groups[i];
    const s = raceState(g.bufferMonths, t);
    return (
      <>
        <div className="text-[11.5px] tracking-[.07em] text-muted uppercase">Customer {key.toUpperCase()}</div>
        <div className="mt-0.5 text-[19px] font-bold">{tenthName(i)}</div>
        <div className="text-[13px] text-muted">earns {money(g.medianIncome)} a month</div>
        <div className="mt-1 flex justify-center">
          <RaceTangerine r={96} frac={s.frac} rot={s.rot} label={`${s.left.toFixed(1)} months of savings left`} />
        </div>
        <div className={`min-h-[22px] text-[15px] font-semibold ${s.gone ? "text-critical-text" : ""}`}>
          {s.gone ? `Out of money in month ${g.bufferMonths.toFixed(1)}` : t > 0 ? `${s.left.toFixed(1)} months left` : `${g.bufferMonths.toFixed(1)} months of savings`}
        </div>
        <div className="mt-2.5 grid grid-cols-[repeat(10,24px)] justify-center gap-[3px]" role="group" aria-label={`Customer ${key.toUpperCase()} income tenth`}>
          {groups.map((_, j) => (
            <button
              key={j}
              onClick={() => pick(key, j)}
              aria-pressed={j === i}
              className={`grid size-6 cursor-pointer place-items-center rounded-[7px] text-[11px] font-semibold ${j === i ? "bg-ink text-page" : "bg-surface-2 text-muted hover:text-ink"}`}
            >
              {j + 1}
            </button>
          ))}
        </div>
        <div className="mt-1 text-[11px] text-muted">income tenth</div>
      </>
    );
  };

  return (
    <div>
      <h2 className="text-center text-[36px] leading-[1.08] font-bold tracking-[-0.035em]">
        {title.kind === "paradox" ? (
          <>
            B earns <span className="text-accent-ink">{title.more}</span>. Lasts <span className="text-critical-text">{title.shorter}</span>.
          </>
        ) : title.kind === "exception" ? (
          "B earns more and lasts longer: an exception"
        ) : (
          "Pick a richer customer B"
        )}
      </h2>
      <div className="mt-4 grid items-start gap-[22px] lg:grid-cols-[300px_minmax(0,1fr)_300px]">
        <div className="rounded-3xl border border-line bg-surface p-3.5 text-center shadow-sm">{side("a")}</div>
        <div>
          <div className="rounded-3xl border border-line bg-surface px-[18px] py-1 shadow-sm">
            <div className="grid grid-cols-[1fr_110px_110px] items-center border-b border-line pt-2 pb-0.5 text-[11.5px] tracking-[.07em] text-muted uppercase">
              <span />
              <span className="text-right">A</span>
              <span className="text-right">B</span>
            </div>
            {rows.map(([label, a, b, big]) => (
              <div key={label} className={`grid grid-cols-[1fr_110px_110px] items-center border-b border-line py-2.5 last:border-b-0 ${big ? "font-bold" : ""}`}>
                <span className={`text-sm ${big ? "text-ink" : "text-ink-2"}`}>{label}</span>
                <span className={`tnum text-right ${big ? "text-[22px]" : "text-[15.5px]"}`}>{a}</span>
                <span className={`tnum text-right ${big ? "text-[22px] text-critical-text" : "text-[15.5px]"}`}>{b}</span>
              </div>
            ))}
          </div>
          <div className="mt-3.5 flex justify-center gap-2.5">
            <button
              onClick={() => {
                setT(0);
                setPlaying(true);
              }}
              className="btn btn-primary rounded-full px-5 py-[11px] text-[14.5px]"
            >
              ▶ Both lose their job
            </button>
            <button onClick={reset} className="btn btn-outline rounded-full px-[18px] py-2.5 text-sm">
              Reset
            </button>
          </div>
          <div className="mt-2.5 text-center text-sm text-ink-2">
            {t === 0 ? (
              "Both start with all their savings. No paycheque from now on: who runs out first?"
            ) : (
              <>
                <b className="text-ink">Month {t.toFixed(1)}</b> without a paycheque
              </>
            )}
          </div>
        </div>
        <div className="rounded-3xl border border-accent/40 bg-surface p-3.5 text-center shadow-sm">{side("b")}</div>
      </div>
      <div className="mt-3 text-center">
        <button onClick={onBack} className="cursor-pointer text-[13px] text-muted underline">
          ← Back to all customers
        </button>
      </div>
    </div>
  );
}
