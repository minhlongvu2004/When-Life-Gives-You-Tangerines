"use client";

import type { ReactNode } from "react";
import { k } from "../format";

/** Money in (green) next to money out (ink); a dashed red block shows the monthly gap. */
export function InOutBars({ income, spending, max, height = 110 }: { income: number; spending: number; max: number; height?: number }) {
  const gap = Math.max(0, spending - income);
  const px = (v: number) => Math.max(2, (v / max) * height);
  return (
    <div>
      <div className="flex items-end gap-2" style={{ height }}>
        <div className="flex flex-1 flex-col justify-end" style={{ height }}>
          {gap > 0 && (
            <div
              className="grid place-items-center overflow-hidden rounded-t-lg border-2 border-b-0 border-dashed border-critical bg-critical-soft text-xs font-bold text-critical-text transition-all duration-500"
              style={{ height: (gap / max) * height }}
            >
              {(gap / max) * height >= 16 && `−${k(gap)}`}
            </div>
          )}
          <div className={`bg-good transition-all duration-500 ${gap > 0 ? "rounded-b-lg" : "rounded-lg"}`} style={{ height: px(income) }} />
        </div>
        <div className="flex flex-1 flex-col justify-end" style={{ height }}>
          <div className="rounded-lg bg-ink transition-all duration-500" style={{ height: px(spending) }} />
        </div>
      </div>
      <div className="mt-1.5 flex gap-2 text-center text-[11.5px] leading-tight">
        <div className="flex-1">
          <b className="tnum">{k(income)}</b>
          <div className="text-muted">in</div>
        </div>
        <div className="flex-1">
          <b className="tnum">{k(spending)}</b>
          <div className="text-muted">out</div>
        </div>
      </div>
    </div>
  );
}

/** Today → During the shock = tangerine. */
export function EquationRow({
  today, during, duringTitle, max, tangerine,
}: {
  today: { income: number; spending: number };
  during: { income: number; spending: number };
  duringTitle: string;
  max: number;
  tangerine: ReactNode;
}) {
  return (
    <div className="mt-4 grid grid-cols-[1fr_28px_1fr_28px_190px] items-center gap-1.5">
      <div className="rounded-2xl bg-surface-2 px-4 py-3">
        <div className="text-xs tracking-[0.06em] text-muted uppercase">Today</div>
        <div className="mt-2">
          <InOutBars {...today} max={max} />
        </div>
      </div>
      <div className="text-center text-2xl text-accent" aria-hidden>→</div>
      <div className="rounded-2xl bg-accent-soft px-4 py-3">
        <div className="text-xs tracking-[0.06em] text-accent-ink uppercase">{duringTitle}</div>
        <div className="mt-2">
          <InOutBars {...during} max={max} />
        </div>
      </div>
      <div className="text-center text-2xl text-accent" aria-hidden>=</div>
      <div className="text-center">{tangerine}</div>
    </div>
  );
}
