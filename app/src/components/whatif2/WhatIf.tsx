"use client";

// What If: the customer's tangerine today, then two of them acting out a choice, one per future.
// The futures come from lib/whatif; this page only shows them.

import "../whatif/whatif.css";
import "../landing/landing.css";
import "./whatif2.css";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { loadDetail, loadFindings, loadMetrics, usePromise, type AccountDetail } from "@/lib/data";
import type { Metrics } from "@/lib/engine";
import { nowYM, SCENARIOS, type FieldDef, type ScenarioKind, type YM } from "@/lib/whatif/scenarios";
import { HORIZONS, type Future, type Horizon } from "@/lib/whatif/simulate";
import { answer, balanceAt, COUNT, full, MAIN_FIELD, monthLabel, moodAt, short, sliderRange, type Role } from "@/lib/whatifScreen";
import { Character, LandingDefs } from "../landing/Character";
import { Slider } from "../ui";
import { CustomerPill } from "./CustomerPill";
import { spread, unitOf, type Frame } from "./frame";
import { AdjustPanel, WhyPanel, type PanelName } from "./Panels";
import type { Clock } from "./Stage";
import { TimeBar } from "./TimeBar";
import { usePlan } from "./usePlan";

// three.js is only loaded in the browser, after the page
const Stage = dynamic(() => import("./Stage"), { ssr: false });

const CHOICES: Record<ScenarioKind, { icon: string; name: string; ask: string }> = {
  job: { icon: "💼", name: "New job", ask: "get a new job" },
  move: { icon: "🚚", name: "Move cities", ask: "move cities" },
  car: { icon: "🚗", name: "Buy a car", ask: "buy a car" },
  house: { icon: "🏠", name: "Buy a house", ask: "buy a house" },
  school: { icon: "🎓", name: "Go to school", ask: "go back to school" },
  side: { icon: "🚀", name: "Side hustle", ask: "start a side hustle" },
  save: { icon: "🐷", name: "Save more", ask: "save more" },
  spend: { icon: "✂️", name: "Spend less", ask: "spend less" },
  custom: { icon: "✨", name: "Custom", ask: "make a change" },
};
/** "3 months", or "3 mo" on a phone: the <i> part is hidden there. */
const horizonLabel = (h: number) =>
  h < 12 ? (
    <>
      {h} mo<i>nths</i>
    </>
  ) : (
    <>
      {h / 12} y<i>ea</i>r<i>{h > 12 && "s"}</i>
    </>
  );
/** Far past the end of any act and any timeframe: everything has settled. */
const SETTLED = { t: 99, month: 99, playing: false };

export function WhatIf() {
  const now = useMemo(() => nowYM(), []);
  const [metrics, setMetrics] = useState<Map<number, Metrics>>();
  const [failed, setFailed] = useState(false);
  const findings = usePromise(() => loadFindings().catch(() => null), []);
  const [chosen, setChosen] = useState<number | null>(null);

  useEffect(() => {
    loadMetrics()
      .then((all) => {
        setMetrics(all);
        const q = Number(new URLSearchParams(window.location.search).get("id"));
        if (q && all.has(q)) setChosen(q);
      })
      .catch(() => setFailed(true));
  }, []);

  const featured = findings?.featured ?? [];
  const id = chosen ?? featured.find((f) => metrics?.has(f.id))?.id ?? (findings === null ? metrics?.keys().next().value : undefined);
  const m = id === undefined ? undefined : metrics?.get(id);

  const pick = (n: number) => {
    setChosen(n);
    const url = new URL(window.location.href);
    url.searchParams.set("id", String(n));
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="w2" data-no-fit>
      {failed ? (
        <div className="w2-wait" role="alert">
          <b>Couldn’t load customer data.</b>
          <span>Check your connection and reload the page.</span>
        </div>
      ) : !m || !metrics ? (
        <div className="w2-wait" role="status">
          Loading customers…
        </div>
      ) : (
        <Explore
          key={m.id}
          m={m}
          now={now}
          who={
            <CustomerPill
              id={m.id}
              note={featured.find((f) => f.id === m.id)?.label ?? m.region}
              featured={featured}
              has={(n) => metrics.has(n)}
              onPick={pick}
              onRandom={() => {
                const all = [...metrics.keys()];
                pick(all[Math.floor(Math.random() * all.length)]);
              }}
            />
          }
        />
      )}
    </div>
  );
}

/* ------------------------------------------------ one customer */

function Explore({ m, now, who }: { m: Metrics; now: YM; who: ReactNode }) {
  const [detail, setDetail] = useState<AccountDetail | null>();
  const [h, setH] = useState<Horizon>(12);
  const [picked, setPicked] = useState(false);
  const [panel, setPanel] = useState<PanelName | null>(null);
  const plan = usePlan(m, detail, now, h);
  const { well, bad } = plan;
  const still = !!useReducedMotion();

  useEffect(() => {
    let alive = true;
    loadDetail(m.id)
      .then((d) => alive && setDetail(d))
      .catch(() => alive && setDetail(null));
    return () => {
      alive = false;
    };
  }, [m.id]);

  /* the act: one clock for both tangerines and the counting dollars */
  const clock: Clock = useRef({ t: 0, month: 0, playing: true });
  const feed = useRef<(month: number) => void>(() => {});
  const wellNum = useRef<HTMLElement>(null);
  const badNum = useRef<HTMLElement>(null);
  const month = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);
  const replay = useCallback(() => {
    clock.current = still ? { ...SETTLED } : { t: 0, month: 0, playing: true };
  }, [still]);
  useEffect(replay, [replay]);

  const show = useCallback(() => {
    const at = Math.min(h, clock.current.month);
    for (const [el, f] of [[wellNum.current, well], [badNum.current, bad]] as const) {
      if (!el) continue;
      const v = balanceAt(f, at);
      el.textContent = short(v);
      el.classList.toggle("debt", v < -0.5);
    }
    if (month.current) month.current.textContent = monthLabel(now, Math.round(at));
    feed.current(at);
    setDone(clock.current.t >= COUNT.to);
  }, [well, bad, h, now]);
  useEffect(show, [show, picked]);
  /** Hold at one month. The act skips to its end, so they carry on there instead of walking in again. */
  const goTo = useCallback(
    (to: number) => {
      clock.current = { t: Math.max(clock.current.t, COUNT.to), month: to, playing: false };
      show();
    },
    [show],
  );

  const choose = (kind: ScenarioKind) => {
    plan.setKind(kind);
    setPicked(true);
    replay();
  };

  /* leave the tangerines the room between the headline and the numbers */
  const page = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  useLayoutEffect(() => {
    const p = page.current;
    const r = room.current;
    if (!p || !r) return;
    const measure = () => {
      const a = p.getBoundingClientRect();
      const b = r.getBoundingClientRect();
      const next = { bottom: Math.round(b.bottom - a.top), width: Math.round(b.width), height: Math.round(b.height) };
      setFrame((cur) => (cur && cur.bottom === next.bottom && cur.width === next.width && cur.height === next.height ? cur : next));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(p);
    ro.observe(r);
    measure();
    return () => ro.disconnect();
  }, []);

  const kind: Role = picked ? plan.kind : "normal";
  const a = answer({ m, well, bad, h, now, tip: plan.tips.bad[0]?.title });
  const closePanel = useCallback(() => setPanel(null), []);
  const main = plan.def.fields.find((f) => f.key === MAIN_FIELD[plan.kind].key)!;
  const onFlat = useCallback(() => {
    clock.current = { ...SETTLED };
    show();
  }, [show]);

  return (
    <div ref={page} className="w2-page" style={frame ? ({ "--apart": `${spread(frame) * unitOf(frame)}px` } as CSSProperties) : undefined}>
      {frame && (
        <div className="w2-stage">
          <Flat3D fallback={<FlatStage m={m} well={well} bad={bad} h={h} kind={kind} frame={frame} onShow={onFlat} />}>
            <Stage well={well} bad={bad} h={h} kind={kind} clock={clock} still={still} frame={frame} onTick={show} onReplay={replay} />
          </Flat3D>
        </div>
      )}

      <div className="w2-over">
        <div className="w2-top">
          {who}
          <p>{picked ? `What if they ${CHOICES[plan.kind].ask}?` : "This is them today"}</p>
          <div className="w2-when" role="group" aria-label="How far ahead" hidden={!picked}>
            {HORIZONS.map((x) => (
              <button
                key={x}
                className={x === h ? "on" : ""}
                aria-pressed={x === h}
                aria-label={`${x} months`}
                onClick={() => {
                  setH(x);
                  replay();
                }}
              >
                {horizonLabel(x)}
              </button>
            ))}
          </div>
        </div>
        <div className={`w2-answer${!picked || done ? " in" : ""}`} aria-live="polite">
          <h1>{picked ? a.head : "What if they…"}</h1>
          <span>{picked ? a.sub : "Pick a choice below."}</span>
        </div>

        <div ref={room} className="w2-room" />

        {picked ? (
          <div className="w2-nums">
            <div className="well">
              <b ref={wellNum} /> if it goes well
            </div>
            <span ref={month} />
            <div className="bad">
              <b ref={badNum} /> if it goes badly
            </div>
          </div>
        ) : (
          <div className="w2-nums">
            <div className={`today${m.B < 0 ? " debt" : ""}`}>
              <b>{short(m.B)}</b> {m.B < 0 ? "in debt today" : "saved today"}
            </div>
          </div>
        )}
        {picked && <TimeBar well={well} bad={bad} h={h} now={now} icon={CHOICES[plan.kind].icon} feed={feed} onMove={goTo} />}

        <div className="w2-dock">
          <button className="w2-replay" onClick={replay} disabled={!picked} aria-label="Play again" title="Play again">
            <RotateCcw aria-hidden />
          </button>
          <div className="w2-choices" role="group" aria-label="Choose a What If">
            <button className={picked ? "" : "on"} aria-pressed={!picked} onClick={() => setPicked(false)}>
              <i aria-hidden>🍊</i>Normal
            </button>
            {SCENARIOS.map((s) => {
              const on = picked && s.kind === plan.kind;
              return (
                <button key={s.kind} className={on ? "on" : ""} aria-pressed={on} onClick={() => choose(s.kind)}>
                  <i aria-hidden>{CHOICES[s.kind].icon}</i>
                  {CHOICES[s.kind].name}
                </button>
              );
            })}
          </div>
          {picked && (
            <div className="w2-tune">
              <MainSlider
                field={main}
                label={MAIN_FIELD[plan.kind].label}
                value={Number(plan.values[main.key]) || 0}
                start={Number(plan.def.defaults(m, now)[main.key]) || 0}
                onChange={(v) => plan.setValues({ ...plan.values, [main.key]: v })}
              />
              <div>
                <button onClick={() => setPanel("adjust")}>Adjust</button>
                <button onClick={() => setPanel("why")}>Why?</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {panel === "adjust" && <AdjustPanel key="adjust" plan={plan} m={m} now={now} onClose={closePanel} />}
        {panel === "why" && <WhyPanel key="why" plan={plan} m={m} h={h} now={now} onClose={closePanel} />}
      </AnimatePresence>
    </div>
  );
}

function MainSlider({ field, label, value, start, onChange }: { field: FieldDef; label: string; value: number; start: number; onChange: (v: number) => void }) {
  const { min, max } = sliderRange(field, start);
  // a bigger number typed under Adjust stretches the slider rather than being cut off
  const lo = Math.min(min, value);
  const hi = Math.max(max, value);
  return <Slider label={label} value={value} min={lo} max={hi} step={field.step ?? 1} onChange={onChange} display={field.kind === "pct" ? `${value}%` : full(value)} />;
}

/* ------------------------------------------------ without 3D: the Engine page's flat tangerine */

const canDraw3D = () => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

class Flat3D extends Component<{ children: ReactNode; fallback: ReactNode }, { flat: boolean }> {
  state = { flat: !canDraw3D() };
  static getDerivedStateFromError() {
    return { flat: true };
  }
  render() {
    return this.state.flat ? this.props.fallback : this.props.children;
  }
}

function FlatStage({ m, well, bad, h, kind, frame, onShow }: { m: Metrics; well: Future; bad: Future; h: number; kind: Role; frame: Frame; onShow: () => void }) {
  useEffect(onShow, [onShow, kind]);
  const unit = unitOf(frame);
  const r = unit * (kind === "normal" ? 1.5 : 1.3);
  const all = kind === "normal" ? [{ x: 0, mood: moodAt(m, m.B, 0) }] : [well, bad].map((f, i) => ({ x: (i ? 1 : -1) * spread(frame) * unit, mood: moodAt(m, f.points[h].balance, h) }));
  return (
    <svg width="100%" height="100%" aria-hidden>
      <LandingDefs />
      {all.map(({ x, mood }) => (
        <g key={x} style={{ transform: `translate(calc(50% + ${x}px), ${frame.bottom - r}px)` }}>
          <Character r={r} mood={mood === "sad" ? "rotten" : mood} />
        </g>
      ))}
    </svg>
  );
}
