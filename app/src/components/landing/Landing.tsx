"use client";

// The Engine landing: a customer machine drops a tangerine down a glass pipe onto a shelf.
// Pull the lever for a random customer, or type an ID. Click any tangerine to open that customer.

import { ArrowRight, Search } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Metrics } from "@/lib/engine";
import { monthsLabel, pushAlong, quip, reelDigits, runway, shelfMood, toneOf, type Mood } from "@/lib/landing";
import { Character, LandingDefs } from "./Character";
import "./landing.css";

interface Cust {
  id: number;
  label: string;
  months: number;
}
interface Item {
  key: number;
  c: Cust;
  slot: number;
  turns: number;
  phase: "idle" | "drop" | "fall";
}

// Scene geometry, in px of the 1104 × 660 stage.
const W = 1104, H = 660;
const R = 50;
const GY = 578; // shelf top
const CY = GY - R * 0.93; // centre of a tangerine standing on the shelf
const SLOTS = [930, 770, 610, 450, 290]; // slot 0 is under the pipe
const EDGE = 210; // where the shelf ends
const MX = 810, MY = 10, MW = 240, MH = 290; // machine
const PX = MX + MW / 2; // pipe centre
const DW = 38, DH = 54, DGAP = 6, DX = PX - (5 * DW + 4 * DGAP) / 2, DYY = MY + 84; // reels
const LEVER_X = MX + MW, LEVER_Y = MY + 184, ARM_X = LEVER_X + 24;
const TONE = { good: "var(--good-text)", warn: "var(--warn-text)", bad: "var(--critical-text)" } as const;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const easeOut = (p: number) => 1 - (1 - p) ** 3;

/**
 * Frame-by-frame motion on SVG `transform` attributes. CSS animations are not used for anything that
 * travels: the page is scaled with CSS zoom, and Chrome applies that zoom twice to CSS transforms on
 * SVG, which threw the tangerine off course.
 */
function tween(ms: number, step: (p: number) => void, done?: () => void): () => void {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const dur = reduce ? 1 : ms;
  const t0 = performance.now();
  let raf = 0;
  step(0);
  const f = (now: number) => {
    const p = Math.min(1, (now - t0) / dur);
    step(p);
    if (p < 1) raf = requestAnimationFrame(f);
    else done?.();
  };
  raf = requestAnimationFrame(f);
  return () => cancelAnimationFrame(raf);
}

export function Landing({
  ready,
  metrics,
  featured,
  onOpen,
}: {
  ready: boolean;
  metrics: Map<number, Metrics> | undefined;
  featured: { id: number; label: string }[];
  onOpen: (n: number) => void;
}) {
  const cust = useCallback(
    (id: number, label = ""): Cust | undefined => {
      const m = metrics?.get(id);
      return m ? { id, label, months: runway(m) } : undefined;
    },
    [metrics],
  );
  const pool = useMemo(() => (metrics ? [...metrics.values()].filter((m) => m.S > 0).map((m) => m.id) : []), [metrics]);
  const count = metrics ? metrics.size.toLocaleString("en-US") : "4,500";

  // ----- shelf -----
  const [items, setItems] = useState<Item[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const nextKey = useRef(1);
  useEffect(() => {
    if (itemsRef.current.length || !metrics || !featured.length) return;
    const start = featured
      .slice(0, 4)
      .map((f, i): Item | null => {
        const c = cust(f.id, f.label);
        return c ? { key: nextKey.current++, c, slot: i + 1, turns: 0, phase: "idle" } : null;
      })
      .filter((x): x is Item => x !== null);
    setItems(start);
  }, [metrics, featured, cust]);

  // ----- machine -----
  const [spinning, setSpinning] = useState(false);
  const arm = useRef<SVGGElement>(null);
  const [lit, setLit] = useState(0); // how many reels show a real digit
  const strips = useRef<(SVGGElement | null)[]>([]);
  const reelAt = useRef([0, 0, 0, 0, 0]);
  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const t = timers.current;
    return () => {
      alive.current = false;
      t.forEach(clearTimeout);
    };
  }, []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(() => alive.current && fn(), ms));
  const setReel = (i: number, d: number, dur = 0) => {
    const s = strips.current[i];
    if (!s) return;
    if (!dur) {
      s.style.transition = "none";
      s.style.transform = `translateY(${-d * DH}px)`;
      reelAt.current[i] = d;
      return;
    }
    s.style.transition = "none";
    s.style.transform = `translateY(${-reelAt.current[i] * DH}px)`;
    void s.getBoundingClientRect();
    s.style.transition = `transform ${dur}s cubic-bezier(.12,.6,.22,1.04)`;
    s.style.transform = `translateY(${-(40 + d) * DH}px)`;
    later(() => {
      s.style.transition = "none";
      s.style.transform = `translateY(${-d * DH}px)`;
      reelAt.current[i] = d;
    }, dur * 1000 + 40);
  };

  // ----- talk -----
  const [bubble, setBubble] = useState<{ x: number; tx: number; y: number; text: string; sub?: string; k: number } | null>(null);
  const [burst, setBurst] = useState<{ kind: "conf" | "stamp"; k: number } | null>(null);
  const say = (x: number, y: number, text: string, sub?: string, tx = x) => setBubble({ x, tx, y, text, sub, k: Date.now() });

  // ----- the search box -----
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const shake = () =>
    formRef.current?.animate(
      [{ transform: "none" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-5px)" }, { transform: "none" }],
      { duration: 420 },
    );

  const busy = useRef(false);
  const land = async (c: Cust, spin: boolean, open: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setBubble(null);
    setErr("");
    const ds = reelDigits(c.id);
    setLit(5);
    if (spin) {
      const a = arm.current;
      const setArm = (sy: number) => a?.setAttribute("transform", `translate(0,${LEVER_Y}) scale(1,${sy}) translate(0,${-LEVER_Y})`);
      tween(180, (p) => setArm(1 - 1.72 * p * p), () =>
        tween(420, (p) => setArm(-0.72 + 1.72 * (1 - (1 - p) ** 2) + 0.12 * Math.sin(p * Math.PI)), () => a?.removeAttribute("transform")),
      );
      setSpinning(true);
      ds.forEach((d, i) => setReel(i, d, 1.0 + i * 0.25));
      await sleep(2050);
      if (!alive.current) return;
      setSpinning(false);
    } else ds.forEach((d, i) => setReel(i, d));
    setV(String(c.id));

    // make room: push along from the pipe to the first gap; the last one may fall off
    const current = itemsRef.current.filter((it) => it.phase !== "fall");
    const { stay, fall, moved } = pushAlong(current, SLOTS.length);
    const before = new Map(current.map((it) => [it.key, it.slot]));
    setItems([
      ...stay.map((it) => (before.get(it.key) !== it.slot ? { ...it, turns: it.turns + 1 } : it)),
      ...fall.map((it) => ({ ...it, phase: "fall" as const })),
    ]);
    if (fall.length) later(() => setItems((xs) => xs.filter((x) => x.phase !== "fall")), 1050);
    if (moved) await sleep(280);
    if (!alive.current) return;

    const key = nextKey.current++;
    setItems((xs) => [...xs, { key, c, slot: 0, turns: 0, phase: "drop" }]);
    await sleep(950);
    if (!alive.current) return;
    setItems((xs) => xs.map((x) => (x.key === key ? { ...x, phase: "idle" } : x)));
    say(SLOTS[0] - 60, CY - R - 20, `#${c.id}: ${quip(c.months)}`, open ? undefined : "Click it to open", SLOTS[0]);
    setBurst(c.months >= 6 ? { kind: "conf", k: key } : c.months < 1 ? { kind: "stamp", k: key } : null);
    later(() => setBubble((b) => (b && b.text.startsWith(`#${c.id}:`) ? null : b)), 2800);
    later(() => setBurst((b) => (b?.k === key ? null : b)), 2600);
    busy.current = false;
    if (open) later(() => onOpen(c.id), 450);
  };

  const pull = () => {
    if (!ready || busy.current || !pool.length) return;
    const c = cust(pool[Math.floor(Math.random() * pool.length)]);
    if (c) land(c, true, false);
  };
  const go = () => {
    const n = Number(v.trim());
    const c = Number.isFinite(n) ? cust(n) : undefined;
    if (!c) {
      setErr(v.trim() ? "No customer with that ID. Pull the lever for one." : "Type an account ID first.");
      shake();
      return;
    }
    const onShelf = itemsRef.current.find((it) => it.c.id === c.id && it.phase === "idle");
    if (onShelf) return onOpen(c.id);
    land(c, false, true);
  };
  const typed = (raw: string) => {
    const s = raw.replace(/\D/g, "").slice(0, 5);
    setV(s);
    setErr("");
    s.split("").forEach((d, i) => setReel(i, Number(d)));
    setLit(s.length);
  };

  // ----- fit the fixed-size stage to the width we have -----
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(W);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || W));
    ro.observe(el);
    setW(el.clientWidth || W);
    return () => ro.disconnect();
  }, []);
  const narrow = w < 720;
  const zoom = Math.min(1, w / W);

  const intro = (
    <div>
      <div className="text-[13px] font-semibold tracking-wide text-accent-ink">{count} REAL BANK CUSTOMERS</div>
      <h1 className="mt-3 text-6xl leading-[1.02] font-semibold tracking-tighter sm:text-7xl">
        Will they
        <br />
        <span className="text-accent">make it?</span>
      </h1>
      <p className="mt-4 text-lg text-ink-2">Pull the lever. Your pick slides down onto the shelf.</p>
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className={`mt-6 flex max-w-[420px] items-center gap-2 rounded-2xl border border-line bg-surface p-2 pl-4 shadow-lg shadow-black/5 focus-within:border-accent`}
      >
        <Search className="size-5 text-muted" aria-hidden />
        <input
          inputMode="numeric"
          value={v}
          onChange={(e) => typed(e.target.value)}
          placeholder={ready ? "Enter an account ID" : "Loading…"}
          className="tnum min-w-0 flex-1 bg-transparent py-2 text-lg outline-none placeholder:text-muted"
          aria-label="Account ID"
        />
        <button disabled={!ready} className="btn btn-primary rounded-xl px-5 py-2.5">
          Go <ArrowRight className="size-4" aria-hidden />
        </button>
      </form>
      <p className="mt-3 h-5 text-sm text-critical-text" role="status">
        {err}
      </p>
    </div>
  );

  const look: [number, number] = spinning ? [1, -0.7] : [0, 0];
  const bubbleW = bubble ? Math.max(bubble.text.length * 7.7, (bubble.sub?.length ?? 0) * 6.6) + 30 : 0;
  const bubbleH = bubble?.sub ? 52 : 36;

  return (
    <div ref={wrap} className="w-full py-2">
      {narrow && <div className="mb-4">{intro}</div>}
      <div className="relative mx-auto" style={{ width: W, height: H, zoom }}>
        {!narrow && <div className="absolute top-[86px] left-0 z-10 w-[520px]">{intro}</div>}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 overflow-visible" role="img" aria-label="Customer machine and a shelf of customers">
          <LandingDefs />

          {/* shelf */}
          <rect x={EDGE - 10} y={GY} width={1090 - EDGE + 10} height={14} rx={7} fill="var(--surface-2)" />
          <rect x={EDGE - 10} y={GY} width={1090 - EDGE + 10} height={4} rx={2} fill="var(--border)" />
          {[EDGE + 40, 1040].map((bx) => (
            <path key={bx} d={`M${bx},${GY + 14} v34 l-26,-34 z`} fill="var(--surface-2)" />
          ))}

          {/* where the next one lands */}
          {!items.some((it) => it.slot === 0) && (
            <g transform={`translate(${SLOTS[0]},${CY})`}>
              <ellipse rx={R} ry={R * 0.93} fill="none" stroke="var(--axis)" strokeWidth={2} strokeDasharray="7 7" opacity={0.6} />
              <text y={5} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="var(--muted)">
                lands here
              </text>
            </g>
          )}

          {/* the tangerines */}
          {items.map((it, i) => (
            <Shelfed key={it.key} it={it} idx={i} look={it.phase === "idle" ? look : [0, 0]} onOpen={onOpen} onHover={(on) => (on ? say(SLOTS[Math.min(it.slot, 4)], CY - R - 20, quip(it.c.months)) : setBubble(null))} />
          ))}

          {/* machine, in front so the pick is hidden until it reaches the glass pipe */}
          <ellipse cx={PX} cy={MY + MH + 4} rx={MW * 0.5} ry={6} fill="#3a281e" opacity={0.06} />
          <rect x={MX} y={MY} width={MW} height={MH} rx={26} fill="var(--surface)" stroke="var(--border)" strokeWidth={1.5} />
          <path d={`M${MX},${MY + 46} V${MY + 26} a26,26 0 0 1 26,-26 H${MX + MW - 26} a26,26 0 0 1 26,26 V${MY + 46} Z`} fill="var(--accent)" />
          <text x={PX} y={MY + 29} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" letterSpacing={2}>
            PICK A CUSTOMER
          </text>
          <g className={`ld-lights ${spinning ? "on" : ""}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <circle key={i} className="ld-lt" cx={PX + (i - 4.5) * 19} cy={MY + 64} r={4.5} />
            ))}
          </g>
          {Array.from({ length: 5 }, (_, i) => (
            <g key={i} transform={`translate(${DX + i * (DW + DGAP)},${DYY})`} opacity={i < lit ? 1 : 0.25} style={{ transition: "opacity .2s" }}>
              <rect width={DW} height={DH} rx={9} fill="var(--surface-2)" stroke="var(--border)" />
              <clipPath id={`ld-reel-${i}`}>
                <rect width={DW} height={DH} rx={9} />
              </clipPath>
              <g clipPath={`url(#ld-reel-${i})`}>
                <g ref={(el) => void (strips.current[i] = el)}>
                  {Array.from({ length: 50 }, (_, j) => (
                    <text key={j} x={DW / 2} y={j * DH + DH / 2 + 13} textAnchor="middle" fontSize={36} fontWeight={750} fill="var(--ink)" className="tnum">
                      {j % 10}
                    </text>
                  ))}
                </g>
              </g>
            </g>
          ))}
          <g
            className="ld-btn"
            role="button"
            tabIndex={0}
            aria-label="Pull for a random customer"
            onClick={pull}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pull())}
          >
            <rect x={PX - 80} y={MY + 160} width={160} height={42} rx={21} fill="var(--accent)" />
            <text x={PX} y={MY + 186} textAnchor="middle" fontSize={15} fontWeight={650} fill="#fff">
              Pull
            </text>
          </g>
          <text x={PX} y={MY + 250} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--axis)" letterSpacing={1.2}>
            {count} CUSTOMERS INSIDE
          </text>

          {/* glass pipe */}
          <rect x={PX - 64} y={MY + MH - 14} width={128} height={18} rx={7} fill="var(--surface-2)" stroke="var(--border)" />
          <rect x={PX - 58} y={MY + MH + 2} width={116} height={140} fill="var(--surface)" opacity={0.38} stroke="var(--border)" strokeWidth={1.5} />
          <rect x={PX - 46} y={MY + MH + 12} width={8} height={118} rx={4} fill="#fff" opacity={0.6} />
          <rect x={PX - 64} y={MY + MH + 134} width={128} height={12} rx={6} fill="var(--surface-2)" stroke="var(--border)" />

          {/* lever */}
          <rect x={LEVER_X} y={LEVER_Y - 28} width={14} height={56} rx={6} fill="var(--surface-2)" stroke="var(--border)" />
          <rect x={LEVER_X + 8} y={LEVER_Y - 8} width={22} height={16} rx={6} fill="var(--axis)" />
          <g ref={arm} className="ld-arm" onClick={pull} aria-hidden>
            <rect x={ARM_X - 6} y={LEVER_Y - 150} width={12} height={152} rx={6} fill="var(--axis)" />
            <rect x={ARM_X - 2.5} y={LEVER_Y - 144} width={3} height={136} rx={1.5} fill="#fff" opacity={0.6} />
            <circle cx={ARM_X} cy={LEVER_Y - 158} r={21} fill="url(#ld-peel)" />
            <circle cx={ARM_X - 7} cy={LEVER_Y - 165} r={6.5} fill="#fff" opacity={0.5} />
          </g>

          {/* reactions */}
          {burst?.kind === "stamp" && (
            <g transform={`translate(${SLOTS[0] - 190},${CY - 70}) rotate(-12)`}>
              <g className="ld-stamp">
                <rect x={-58} y={-22} width={116} height={44} rx={10} fill="var(--surface)" stroke="var(--critical)" strokeWidth={4} />
                <text y={9} textAnchor="middle" fontSize={24} fontWeight={800} fill="var(--critical)" letterSpacing={1.5}>
                  UH-OH
                </text>
              </g>
            </g>
          )}
          {burst?.kind === "conf" && <Confetti x={SLOTS[0]} y={CY} k={burst.k} />}
          {bubble && (
            <g key={bubble.k} className="ld-bubble">
              <rect x={bubble.x - bubbleW / 2} y={bubble.y - bubbleH} width={bubbleW} height={bubbleH} rx={14} fill="var(--surface)" stroke="var(--border)" />
              <path d={`M${bubble.tx - 8},${bubble.y - 0.5} l8,9 l8,-9 z`} fill="var(--surface)" />
              <text x={bubble.x} y={bubble.y - bubbleH + 23} textAnchor="middle" fontSize={14.5} fontWeight={650} fill="var(--ink)">
                {bubble.text}
              </text>
              {bubble.sub && (
                <text x={bubble.x} y={bubble.y - 12} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="var(--accent-ink)">
                  {bubble.sub} →
                </text>
              )}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

function Shelfed({ it, idx, look, onOpen, onHover }: { it: Item; idx: number; look: [number, number]; onOpen: (n: number) => void; onHover: (on: boolean) => void }) {
  const x = SLOTS[Math.min(it.slot, SLOTS.length - 1)];
  const mood: Mood = shelfMood(it.c.months, it.phase === "idle" && it.slot > 0);
  const tone = TONE[toneOf(it.c.months)];
  const idle = it.phase === "idle";
  const outer = useRef<SVGGElement>(null);
  const wrap = useRef<SVGGElement>(null);
  const roll = useRef<SVGGElement>(null);
  const xNow = useRef(x);

  // pushed along the shelf: roll one turn to the next slot
  useLayoutEffect(() => {
    const from = xNow.current;
    if (from === x) return;
    return tween(
      460,
      (p) => {
        const e = easeOut(p);
        xNow.current = from + (x - from) * e;
        outer.current?.setAttribute("transform", `translate(${xNow.current},${CY})`);
        roll.current?.setAttribute("transform", `rotate(${(x < from ? -360 : 360) * e})`);
      },
      () => roll.current?.removeAttribute("transform"),
    );
  }, [x]);

  // new pick: slide down the pipe, wobble, then squash onto the shelf
  useLayoutEffect(() => {
    if (it.phase !== "drop") return;
    const from = MY + MH - 40 - CY;
    const foot = R * 0.93;
    return tween(
      950,
      (p) => {
        const w = wrap.current;
        if (!w) return;
        if (p < 0.72) {
          const q = p / 0.72;
          w.setAttribute("transform", `translate(0,${from * (1 - q * q)}) rotate(${14 * Math.sin(q * Math.PI * 2) * (1 - q)})`);
        } else {
          const b = Math.sin(((p - 0.72) / 0.28) * Math.PI);
          w.setAttribute("transform", `translate(0,${foot}) scale(${1 + 0.16 * b},${1 - 0.2 * b}) translate(0,${-foot})`);
        }
      },
      () => wrap.current?.removeAttribute("transform"),
    );
    // runs once, when the pick is dropped in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pushed off the far end: roll to the edge, then drop out of sight
  useLayoutEffect(() => {
    if (it.phase !== "fall") return;
    const x0 = xNow.current;
    const toEdge = EDGE - x0;
    return tween(1000, (p) => {
      const w = wrap.current;
      if (!w) return;
      if (p < 0.4) {
        const q = p / 0.4;
        w.setAttribute("transform", `translate(${toEdge * q},0) rotate(${(toEdge * q) / R * 57.3})`);
      } else {
        const q = (p - 0.4) / 0.6;
        w.setAttribute("transform", `translate(${toEdge - 70 * q},${560 * q * q}) rotate(${(toEdge / R) * 57.3 - 300 * q})`);
        w.style.opacity = String(1 - q);
      }
    });
  }, [it.phase]);

  return (
    <g
      ref={outer}
      className="ld-item"
      transform={`translate(${x},${CY})`}
      role="button"
      tabIndex={idle ? 0 : -1}
      aria-label={`Open customer ${it.c.id}, savings last ${monthsLabel(it.c.months)}`}
      onClick={() => idle && onOpen(it.c.id)}
      onKeyDown={(e) => idle && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(it.c.id))}
      onMouseEnter={() => idle && onHover(true)}
      onMouseLeave={() => onHover(false)}
    >
      <ellipse cy={R * 0.93 + 2} rx={R * 0.8} ry={R * 0.1} fill="#3a281e" opacity={idle ? 0.09 : 0} />
      <g ref={wrap}>
        <g className={idle ? "ld-bob" : ""} style={{ animationDelay: `${-idx * 0.55}s` }}>
          <g className="ld-hop">
            <g ref={roll}>
              <Character r={R} mood={mood} look={look} />
            </g>
          </g>
        </g>
      </g>
      <g opacity={idle ? 1 : 0} style={{ transition: "opacity .3s" }}>
        <text y={R * 0.93 + 30} textAnchor="middle" fontSize={15} fontWeight={750} fill="var(--ink)" className="tnum">
          #{it.c.id}
        </text>
        {it.c.label && (
          <text y={R * 0.93 + 48} textAnchor="middle" fontSize={12} fill="var(--muted)">
            {it.c.label}
          </text>
        )}
        <text y={R * 0.93 + (it.c.label ? 67 : 49)} textAnchor="middle" fontSize={13.5} fontWeight={700} fill={tone} className="tnum">
          {monthsLabel(it.c.months)}
        </text>
      </g>
    </g>
  );
}

function Confetti({ x, y, k }: { x: number; y: number; k: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + (k % 7) * 0.3;
        const d = 90 + ((i * 37 + k) % 110);
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 50, rot: (i * 73) % 360, green: i % 3 === 0 };
      }),
    [k],
  );
  return (
    <g transform={`translate(${x},${y})`} aria-hidden>
      {bits.map((b, i) => (
        <rect
          key={i}
          className="ld-conf"
          x={-5}
          y={-5}
          width={10}
          height={10}
          rx={5}
          fill={b.green ? "#4FA65A" : "#F7822F"}
          style={{ "--dx": `${b.dx}px`, "--dy": `${b.dy}px`, "--rot": `${b.rot}deg` } as CSSProperties}
        />
      ))}
    </g>
  );
}
