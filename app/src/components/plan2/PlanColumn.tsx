"use client";

import type { ReactNode } from "react";
import { money, type Metrics } from "@/lib/engine";
import {
  HIT_INS,
  hitInText,
  leanCut,
  LEAN_CUT_MAX,
  LEAN_CUT_MIN,
  type CardAction,
  type HitIn,
  type PlanCard,
  type PlanCards,
} from "@/lib/planCards";
import { monthLabel } from "@/lib/shockScreen";
import type { YM } from "@/lib/whatif/scenarios";
import { Tangerine } from "../tangerine/Tangerine";
import { k, monthsText } from "../format";
import type { PlanKey } from "./RaceChart";

const ICON: Record<CardAction["icon"], string> = {
  cut: "✂️",
  loan: "⏸️",
  save: "🐷",
  trim: "⚠️",
  receipt: "🧾",
  card: "💳",
};
const TAG: Record<PlanKey, { label: string; cls: string }> = {
  nothing: { label: "Do nothing", cls: "bg-surface-2 text-ink-2" },
  short: { label: "Short term", cls: "bg-accent-soft text-accent-ink" },
  long: { label: "Long term", cls: "bg-plan-long-soft text-plan-long" },
};
const PILL = {
  ok: "bg-good-soft text-good-text",
  mid: "bg-warning-soft text-warn-text",
  bad: "bg-critical-soft text-critical-text",
  blocked: "bg-surface-2 text-ink-2",
};

function Action({ a, tone }: { a: CardAction; tone: "short" | "long" }) {
  const [pre, post] = a.text.split("{amount}");
  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl px-2.5 py-[5px] text-[13px] leading-snug font-semibold ${tone === "short" ? "bg-accent-soft" : "bg-plan-long-soft"}`}
    >
      <span
        className="grid size-6 flex-none place-items-center rounded-md bg-surface text-xs shadow-sm"
        aria-hidden
      >
        {ICON[a.icon]}
      </span>
      <span>
        {pre}
        {a.amount !== undefined && (
          <span
            className={tone === "short" ? "text-accent-ink" : "text-plan-long"}
          >
            {a.amount}
          </span>
        )}
        {post}
      </span>
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled,
  accent,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  accent?: string;
}) {
  const v = Math.min(max, Math.max(min, value));
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={v}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      className="disabled:opacity-40"
      style={{
        ["--fill" as string]: `${((v - min) / (max - min)) * 100}%`,
        ...(accent ? { ["--accent" as string]: accent } : {}),
      }}
    />
  );
}

type End = { debt: number; left: number; fromNow: number; bill: boolean };

/** Money at the end of the shock: big red debt, or green money left. */
function EndMoney({ end, duration, now }: { end: End; duration: number; now: YM }) {
  if (end.debt > 0)
    return (
      <span className="flex flex-col items-end text-right leading-[1.05] text-critical-text">
        <b className="tnum text-[21px] font-extrabold tracking-tight">{k(-end.debt)}</b>
        <small className="mt-0.5 text-[11px] font-semibold">
          {end.bill ? "short for the bill" : `in debt by ${monthLabel(Math.max(0, end.fromNow - 1), now)}`}
        </small>
      </span>
    );
  return (
    <span className="flex flex-col items-end text-right leading-[1.05] text-good-text">
      <b className="tnum text-[21px] font-extrabold tracking-tight">+{k(end.left)}</b>
      <small className="mt-0.5 text-[11px] font-semibold">left at month {duration}</small>
    </span>
  );
}

function Card({
  kind,
  card,
  duration,
  savings,
  end,
  highlight,
  now,
  children,
}: {
  kind: PlanKey;
  card: PlanCard;
  duration: number;
  savings: number;
  end: End;
  highlight: boolean;
  now: YM;
  children?: ReactNode;
}) {
  const debt = end.debt;
  const fill = card.runway == null ? 1 : card.runway / duration;
  const pill =
    card.state === "ok"
      ? "Makes it"
      : card.state === "blocked"
        ? "Can't save yet"
        : card.pill?.replace(" months short", " mo short");
  return (
    <div
      className={`glass-card rounded-2xl! px-4 py-2.5 transition-shadow ${kind === "nothing" ? "border-dashed" : ""} ${
        highlight
          ? kind === "long"
            ? "ring-4 ring-plan-long/30"
            : kind === "short"
              ? "ring-4 ring-accent/30"
              : "ring-4 ring-muted/30"
          : ""
      }`}
    >
      <div className="flex items-center gap-3">
        <Tangerine
          size={50}
          fill={fill}
          debt={debt}
          savings={savings}
          value={debt > 0 ? undefined : monthsText(card.runway ?? null)}
          unit={debt > 0 ? undefined : "months"}
          valueSize={15}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`rounded-full px-2 py-[3px] text-[10.5px] font-bold tracking-[0.08em] whitespace-nowrap uppercase ${TAG[kind].cls}`}
            >
              {TAG[kind].label}
            </span>
            {pill && (
              <span
                className={`rounded-full px-2 py-[3px] text-[11.5px] font-semibold whitespace-nowrap ${PILL[card.state]}`}
              >
                {pill}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-2xl font-bold tracking-tight">
              <span className="tnum">{monthsText(card.runway ?? null)}</span>{" "}
              <small className="text-[13px] font-medium text-muted">mo</small>
            </span>
            <EndMoney end={end} duration={duration} now={now} />
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}

/** Left column: Do nothing, Short term (cut slider), Long term (hit-in + auto-save slider). */
export function PlanColumn({
  m,
  c,
  paths,
  focus,
  now,
  cutPct,
  setCut,
  setSave,
  hitIn,
  setHitIn,
}: {
  m: Metrics;
  c: PlanCards;
  paths: { end: Record<PlanKey, End> };
  focus: PlanKey | null;
  now: YM;
  cutPct: number;
  setCut: (pct: number) => void;
  setSave: (v: number) => void;
  hitIn: HitIn;
  setHitIn: (h: HitIn) => void;
}) {
  const f = c.facts;
  const dur = c.durationMonths;
  const lean = Math.round(leanCut(m) * 100);
  const canCut = c.short.actions.some((a) => a.icon === "cut");
  const saveMax = Math.max(5000, Math.ceil(f.makesItSave / 100) * 100);
  return (
    <div className="flex min-w-0 flex-col gap-2.5 overflow-x-hidden overflow-y-auto">
      <Card
        kind="nothing"
        card={c.nothing}
        duration={dur}
        savings={m.B}
        end={paths.end.nothing}
        highlight={focus === "nothing"}
        now={now}
      />
      <Card
        kind="short"
        card={c.short}
        duration={dur}
        savings={m.B}
        end={paths.end.short}
        highlight={focus === "short"}
        now={now}
      >
        <div className="mt-2 flex flex-col gap-1.5">
          {c.short.actions.map((a, i) => (
            <Action key={i} a={a} tone="short" />
          ))}
          {!c.short.actions.length && c.short.empty && (
            <div className="rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-ink-2">
              {c.short.empty}
            </div>
          )}
        </div>
        {canCut && (
          <label className="mt-2 block">
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="whitespace-nowrap text-ink-2">
                Cut flexible spending
              </span>
              <b className="tnum whitespace-nowrap">
                {cutPct}%{cutPct === lean ? " · lean month" : ""}
              </b>
            </div>
            <Range
              label="Cut flexible spending"
              value={cutPct}
              min={LEAN_CUT_MIN * 100}
              max={LEAN_CUT_MAX * 100}
              step={1}
              onChange={setCut}
            />
          </label>
        )}
      </Card>
      <Card
        kind="long"
        card={c.long}
        duration={dur}
        savings={m.B}
        end={paths.end.long}
        highlight={focus === "long"}
        now={now}
      >
        <div className="mt-2 flex items-center gap-2 text-[13px]">
          <span className="whitespace-nowrap text-ink-2">Shock hits in</span>
          <div
            className="inline-flex rounded-full bg-surface-2 p-[3px]"
            role="radiogroup"
            aria-label="Shock hits in"
          >
            {HIT_INS.map((h) => (
              <button
                key={h}
                role="radio"
                aria-checked={h === hitIn}
                onClick={() => setHitIn(h)}
                className={`rounded-full px-2.5 py-0.5 text-[12.5px] whitespace-nowrap ${h === hitIn ? "bg-surface font-semibold text-ink shadow-sm" : "text-ink-2"}`}
              >
                {h === 6 ? "6 mo" : hitInText(h)}
              </button>
            ))}
          </div>
        </div>
        <label className="mt-1.5 block">
          <div className="mb-1 flex justify-between text-[13px]">
            <span className="text-ink-2">Auto-save per month</span>
            <b className="tnum">{money(f.save)}/mo</b>
          </div>
          <Range
            label="Auto-save per month"
            value={f.save}
            min={0}
            max={saveMax}
            step={10}
            onChange={setSave}
          />
          {f.save > 0 && (
            <div
              className={`mt-0.5 text-[11.5px] ${f.tooMuch ? "font-semibold text-warn-text" : "text-muted"}`}
            >
              {f.tooMuch
                ? `More than the ${money(f.freeable.total)} a month they can free up`
                : `${money(f.split.fromSurplus)} left over${f.split.fromCut > 0 ? ` + ${money(f.split.fromCut)} from spending cuts` : ""}`}
            </div>
          )}
        </label>
        <div className="mt-1.5 flex flex-col gap-1">
          {c.long.empty && (
            <div className="rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-ink-2">
              {c.long.empty}
            </div>
          )}
          {/* the "more than they can free up" warning already shows under the slider */}
          {c.long.actions
            .filter((a) => a.icon !== "trim")
            .map((a, i) => (
              <Action key={i} a={a} tone="long" />
            ))}
        </div>
      </Card>
    </div>
  );
}
