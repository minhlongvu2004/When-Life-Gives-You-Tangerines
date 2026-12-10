"use client";

import { ArrowRight, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { balancePath, money, NO_LEVERS, NO_SHOCK, scenario, verdict, type Metrics, type Mode, type Shock } from "@/lib/engine";
import { monthLabel, scrubAt, shockHeadline } from "@/lib/shockScreen";
import { shockLabel } from "@/lib/shocks";
import { parseTwist } from "@/lib/twist";
import type { YM } from "@/lib/whatif/scenarios";
import { Tangerine } from "../tangerine/Tangerine";
import { k, monthsText } from "../format";
import { EquationRow } from "./EquationRow";
import { CHART_MONTHS, SavingsChart } from "./SavingsChart";
import { ShockPanel } from "./ShockPanel";

/** The tangerine is full at 6 months of runway: the length of a typical EI claim. */
const FULL_AT = 6;
const TICK_MS = 380;

export function StepShock({
  m, mode, setMode, shock, setShock, now, onNext,
}: {
  m: Metrics;
  mode: Mode;
  setMode: (m: Mode) => void;
  shock: Shock;
  setShock: (s: Shock) => void;
  start: string | null;
  setStart: (s: string | null) => void;
  now: YM;
  all: Metrics[];
  onNext: () => void;
}) {
  const [text, setText] = useState("");
  const [heard, setHeard] = useState<string[]>([]);
  const [scrub, setScrub] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [math, setMath] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const linger = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    if (linger.current) clearTimeout(linger.current);
    timer.current = linger.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => {
    stop();
    setScrub(null);
  }, [shock, mode, m, stop]);
  useEffect(() => stop, [stop]);

  const play = () => {
    if (playing) {
      stop();
      return;
    }
    stop();
    setPlaying(true);
    setScrub(0);
    let t = 0;
    timer.current = setInterval(() => {
      t++;
      if (t > CHART_MONTHS) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setPlaying(false);
        linger.current = setTimeout(() => setScrub(null), 1600);
        return;
      }
      setScrub(t);
    }, TICK_MS);
  };

  const read = () => {
    const p = parseTwist(text);
    setHeard(p.understood.length ? p.understood : ["Didn't catch that. Pick a shock or use the sliders."]);
    if (p.understood.length) setShock(p.shock);
  };

  const has = shockLabel(shock) !== "";
  const sc = scenario(m, shock, mode);
  const base = scenario(m, NO_SHOCK, mode);
  const other = scenario(m, shock, mode === "judge" ? "realistic" : "judge");
  const v = verdict(sc, shock.durationMonths);
  const head = shockHeadline(m, shock, mode);
  const live = scrub !== null;
  const at = live ? scrubAt(m, shock, mode, scrub) : null;
  const path = balancePath(m, shock, mode, NO_LEVERS, shock.durationMonths);
  const lowest = Math.min(...path.map((p) => p.balance));

  // tangerine: runway at rest, the balance that month while travelling in time
  const rest = { fill: sc.runway === null ? 1 : sc.runway / FULL_AT, debt: v.wipedOut ? v.shortToday : 0 };
  const tang = at
    ? { fill: m.B > 0 ? Math.max(0, at.balance) / m.B : 0, debt: Math.max(0, -at.balance) }
    : rest;
  const tValue = tang.debt > 0 ? k(-tang.debt) : at ? `${Math.round(tang.fill * 100)}%` : monthsText(sc.runway);
  const tUnit = tang.debt > 0 ? "in debt" : at ? "left" : "months";
  const caption = at ? (
    <>
      {scrub === 0 ? "Today" : `Month ${scrub} · ${monthLabel(scrub! - 1, now)}`} ·{" "}
      <b className={at.balance < 0 ? "text-critical-text" : "text-ink"}>{k(at.balance)}</b>
    </>
  ) : v.wipedOut ? (
    <>
      Wiped out on day one · <b className="text-critical-text">{k(-v.shortToday)}</b>
    </>
  ) : (
    `full = ${FULL_AT} months`
  );

  const during = at && at.phase !== "shock" ? { income: at.income, spending: at.spending } : { income: sc.income, spending: sc.spending };
  const duringTitle = at?.phase === "after" ? "Back to normal" : at?.phase === "before" ? "Shock about to hit" : "During the shock";
  const max = Math.max(m.I, m.S, sc.income, sc.spending, 1);

  const headline =
    head.kind === "none" ? (
      "What happens to them?"
    ) : head.kind === "wiped" ? (
      <>
        The bill alone <span className="text-critical-text">wipes them out</span>
      </>
    ) : head.kind === "covered" ? (
      <>
        Fine. <span className="text-good-text">Income still covers it</span>
      </>
    ) : head.kind === "survives" ? (
      <>
        They make it through <span className="text-accent">{shock.durationMonths} months</span>
      </>
    ) : (
      <>
        Out of money in <span className="text-accent">month {head.month}</span>
      </>
    );
  const showAlt = shock.jobLoss || m.pension > 0;

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          read();
        }}
        className="glass-card flex items-center gap-2 rounded-full! py-1 pr-1.5 pl-4 focus-within:border-accent"
      >
        <Sparkles className="size-4 shrink-0 text-accent" aria-hidden />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type the twist: “laid off, EI 55%, bills +15%”"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-muted"
          aria-label="Twist card"
        />
        {heard.length > 0 && (
          <div className="hidden max-w-[55%] gap-1 overflow-hidden md:flex">
            {heard.map((h) => (
              <span key={h} className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs whitespace-nowrap text-accent-ink">
                {h}
              </span>
            ))}
          </div>
        )}
        <button className="btn btn-primary rounded-full px-4 py-1.5 text-sm">Apply</button>
      </form>

      <div className="grid gap-4 md:grid-cols-[320px_minmax(0,1fr)]">
        <ShockPanel
          m={m}
          shock={shock}
          setShock={(s) => {
            setShock(s);
            setHeard([]);
          }}
          mode={mode}
          setMode={setMode}
          onEdit={stop}
        />

        <section className="glass-card flex min-w-0 flex-col px-7 py-5" aria-live="polite">
          <div className="text-[13px] text-muted">
            {has ? `${shockLabel(shock)} · ${shock.durationMonths} ${shock.durationMonths === 1 ? "month" : "months"}` : "No shock yet"}
            {mode === "realistic" && " · real EI cap"}
          </div>
          <h2 className="mt-0.5 text-[34px] leading-tight font-bold tracking-[-0.03em]">{headline}</h2>

          <EquationRow
            today={{ income: base.income, spending: base.spending }}
            during={during}
            duringTitle={duringTitle}
            max={max}
            tangerine={
              <>
                <div className="mx-auto w-fit">
                  <Tangerine size={140} fill={tang.fill} debt={tang.debt} savings={m.B} value={tValue} unit={tUnit} valueSize={38} />
                </div>
                <div className="mt-2 min-h-4 text-xs text-muted">{caption}</div>
                <button onClick={play} className="btn btn-outline mt-1.5 rounded-full px-3.5 py-1 text-[13px]" disabled={!has}>
                  {playing ? "❚❚ Pause" : "▶ Play"}
                </button>
              </>
            }
          />

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs tracking-[0.06em] text-muted uppercase">Savings over {CHART_MONTHS} months · hover to travel in time</span>
            <button onClick={() => setMath(true)} className="text-[13px] text-accent-ink underline decoration-dotted underline-offset-4">
              show the math
            </button>
          </div>
          <SavingsChart
            m={m}
            shock={shock}
            mode={mode}
            now={now}
            scrub={scrub}
            onScrub={(t) => {
              if (playing) return;
              setScrub(t);
            }}
          />

          <div className="mt-3 flex items-center justify-between">
            <div className="flex gap-8">
              <div>
                <div className="text-[11.5px] tracking-[0.06em] text-muted uppercase">Short by</div>
                <div className={`tnum mt-0.5 text-xl font-bold ${v.moneyNeeded > 0 ? "text-critical-text" : "text-good-text"}`}>{k(v.moneyNeeded)}</div>
              </div>
              <div>
                <div className="text-[11.5px] tracking-[0.06em] text-muted uppercase">
                  {showAlt ? (mode === "judge" ? "Real EI cap" : "Brief's 55% rule") : "Lowest balance"}
                </div>
                <div className="tnum mt-0.5 text-xl font-bold">
                  {showAlt ? `${monthsText(other.runway)}${other.runway === null ? "" : " mo"}` : k(lowest)}
                </div>
              </div>
            </div>
            <button onClick={onNext} disabled={!has} className="btn btn-primary rounded-full px-5 py-2.5">
              Make a plan <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </section>
      </div>

      {math && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[var(--overlay)]" onClick={() => setMath(false)}>
          <div className="glass-card relative w-[min(560px,92vw)] p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="How the runway is calculated">
            <button onClick={() => setMath(false)} className="absolute top-4 right-4 text-muted hover:text-ink" aria-label="Close">
              <X className="size-4" />
            </button>
            <div className="text-xl font-bold">How the runway is calculated</div>
            <div className="mt-1 text-sm text-muted">The judges&apos; formula, with this customer&apos;s numbers.</div>
            <div className="tnum mt-4 rounded-xl bg-surface-2 px-4 py-3 font-mono text-sm leading-7">
              runway = (savings − one-off) ÷ (spending − income)
              <br />= ({money(m.B)} − {money(sc.oneOff)}) ÷ ({money(sc.spending)} − {money(sc.income)})
              <br />={" "}
              <b>
                {sc.bufferLeft <= 0 ? "0 months (the bill is bigger than their savings)" : sc.gap <= 0 ? "no shortfall (120+)" : `${monthsText(sc.runway)} months`}
              </b>
            </div>
            <div className="mt-4 text-right">
              <button onClick={() => setMath(false)} className="btn btn-primary rounded-full px-5 py-2">
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
