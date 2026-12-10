"use client";

import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { NO_SHOCK, scenario, type Metrics, type Mode } from "@/lib/engine";
import { customerHelp } from "@/lib/customerHelp";
import type { MonthRow } from "@/lib/data";
import { BalanceChart, InOutChart } from "../charts";
import { k, monthsText } from "../format";
import { Tangerine } from "../tangerine/Tangerine";
import { HelpTip, Letter, type HelpContent } from "./HelpTip";
import { helpContent } from "./helpContent";

export interface Peers {
  fifth: string;
  bufferMonthsPctile: number;
  fifthMedianBufferMonths: number;
  /** customers in the same income fifth */
  n: number;
}

const CUSHION_GOAL = 6;

export function StepCustomer({ m, rows, peers, mode, onNext }: { m: Metrics; rows: MonthRow[]; peers: Peers | null; mode: Mode; onNext: () => void }) {
  const base = scenario(m, NO_SHOCK, mode);
  const bufMonths = m.S > 0 ? m.B / m.S : 0;
  const surplus = m.I - m.S;
  const help = useMemo(
    () => helpContent(m, customerHelp(m, rows, peers ? { median: peers.fifthMedianBufferMonths, n: peers.n } : null, mode)),
    [m, rows, peers, mode],
  );

  const headline =
    base.runway === 0
      ? "Already out of savings."
      : base.runway === null
        ? surplus > 0
          ? bufMonths < 3
            ? `Saving ${k(surplus)} a month, on a thin cushion.`
            : `Saving ${k(surplus)} a month.`
          : "Breaking even every month."
        : `Spending ${k(base.gap)} more than they earn, every month.`;
  const accent = headline.endsWith("thin cushion.") ? "thin cushion." : null;
  const story =
    m.B <= 0
      ? `They have nothing saved: their balance averaged ${k(m.B)} over the last 6 months.`
      : base.runway === null
      ? `Their savings would cover ${bufMonths.toFixed(1)} months of normal spending if income stopped.`
      : `At this pace their ${k(m.B)} of savings lasts ${monthsText(base.runway)} months.`;

  const runTone = base.runway === null ? "text-good-text" : base.runway === 0 || base.runway < 3 ? "text-critical-text" : "text-warn-text";
  const tiles: { label: string; letter?: string; value: string; color: string; tone?: string; c: HelpContent }[] = [
    { label: "Money in", letter: "I", value: k(m.I), color: "var(--series-1)", c: help.in },
    { label: "Fixed costs", letter: "F", value: k(m.F), color: "var(--ink)", c: help.fixed },
    { label: "Money out", letter: "S", value: k(m.S), color: "var(--accent)", c: help.out },
    { label: "Savings", letter: "B", value: k(m.B), color: "var(--accent-ink)", tone: m.B < 0 ? "text-critical-text" : undefined, c: help.sav },
    { label: "Runway", value: base.runway === null ? "120+" : `${monthsText(base.runway)} mo`, color: "var(--good)", tone: runTone, c: help.run },
  ];

  return (
    <div className="space-y-4">
      <div className="grid items-center gap-8 md:grid-cols-[220px_1fr]">
        <div className="mx-auto flex flex-col items-center text-center">
          <Tangerine
            size={190}
            fill={bufMonths / CUSHION_GOAL}
            debt={m.B < 0 ? -m.B : 0}
            savings={m.S}
            value={m.B < 0 ? k(m.B) : bufMonths.toFixed(1)}
            unit={m.B < 0 ? "in debt" : "months of spending saved"}
            label={`${bufMonths.toFixed(1)} months of spending saved`}
          />
          <div className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
            Savings cushion <HelpTip c={help.cushion} />
          </div>
          <div className="text-xs text-muted">full tangerine = {CUSHION_GOAL} months</div>
        </div>
        <div>
          <div className="text-sm font-medium text-accent-ink">Today, with no shock</div>
          <h2 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
            {accent ? (
              <>
                {headline.slice(0, -accent.length)}
                <span className="text-accent-ink">{accent}</span>
              </>
            ) : (
              headline
            )}
          </h2>
          <p className="mt-2 text-lg text-ink-2">
            {story}
            {peers && (
              <>
                {" "}
                Similar earners keep <b className="text-ink">{peers.fifthMedianBufferMonths.toFixed(1)} months</b>.
              </>
            )}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-sm" style={{ borderTop: `3px solid ${t.color}` }}>
                <div className="flex items-center gap-1 text-[11px] font-medium tracking-wide text-muted uppercase">
                  {t.label}
                  {t.letter && <Letter>{t.letter}</Letter>}
                  <HelpTip c={t.c} />
                </div>
                <div className={`tnum mt-1 text-2xl font-semibold tracking-tight ${t.tone ?? ""}`}>{t.value}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button onClick={onNext} className="btn btn-primary group gap-2 rounded-full px-6 py-3 text-sm">
              Hit them with a shock
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </button>
            <span className="text-[12.5px] text-muted">Hover any ? to see what a number means and how it&apos;s worked out</span>
          </div>
        </div>
      </div>
      {rows.length > 0 ? (
        <div className="grid gap-5 rounded-3xl border border-line bg-surface p-5 shadow-sm md:grid-cols-2">
          <InOutChart rows={rows} help={<HelpTip c={help.io} />} height={190} />
          <BalanceChart rows={rows} buffer={m.B} help={<HelpTip c={help.sav} />} height={190} />
        </div>
      ) : (
        <div className="h-60 animate-pulse rounded-3xl bg-surface" />
      )}
    </div>
  );
}
