"use client";

import { useState, type ReactNode } from "react";
import { InfoTip } from "../InfoTip";
import { k } from "../format";

/* A "?" with four tabs: What · How · Source · Example. Built on InfoTip (portal, stays on screen, click pins). */

const TABS = ["What", "How", "Source", "Example"] as const;

export interface HelpContent {
  title: string;
  what: ReactNode;
  how: ReactNode;
  source: ReactNode;
  example: ReactNode;
}

export function HelpTip({ c }: { c: HelpContent }) {
  return (
    <InfoTip
      label={c.title}
      width={352}
      solid
      title={
        <span className="flex items-center gap-2 text-[14px]">
          <span className="grid size-5 place-items-center rounded-md bg-accent text-[11px] text-white">?</span>
          {c.title}
        </span>
      }
    >
      <HelpTabs c={c} />
    </InfoTip>
  );
}

function HelpTabs({ c }: { c: HelpContent }) {
  const [tab, setTab] = useState(0);
  const panes = [c.what, c.how, c.source, c.example];
  return (
    <div className="text-ink">
      <div role="tablist" className="my-2 flex rounded-lg bg-surface-2 p-0.5">
        {TABS.map((t, i) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === i}
            onClick={() => setTab(i)}
            onMouseEnter={() => setTab(i)}
            className={`flex-1 rounded-md py-1 text-[12px] transition-colors ${tab === i ? "bg-surface font-semibold text-ink shadow-sm" : "text-muted"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" className={tab === 0 ? "text-[14px]" : "text-[13px]"}>
        {panes[tab]}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ small pieces for the panes */

export const usd = (x: number) => `${x < 0 ? "−" : ""}$${Math.round(Math.abs(x)).toLocaleString("en-US")}`;

/** The judges' letter for a number: I, F, S, B. */
export function Letter({ children }: { children: ReactNode }) {
  return (
    <b className="mx-0.5 inline-grid h-4 min-w-4 place-items-center rounded-[5px] bg-ink px-1 align-middle font-mono text-[10px] leading-none text-surface">
      {children}
    </b>
  );
}

export function Lead({ children }: { children: ReactNode }) {
  return <div className="mb-1.5">{children}</div>;
}

export function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="space-y-1">
      {items.map((x, i) => (
        <li key={i} className="flex gap-2">
          <b className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] text-accent-ink">{i + 1}</b>
          <span>{x}</span>
        </li>
      ))}
    </ol>
  );
}

export function Calc({ lines }: { lines: ReactNode[] }) {
  return (
    <div className="mt-2 rounded-lg border border-line bg-surface-2 px-2.5 py-2 font-mono text-[12px] leading-relaxed font-semibold whitespace-pre-wrap">
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="mt-1.5 text-[12px] text-muted">{children}</div>;
}

/** A quote from the judges' brief, word for word. `term`/`def` may contain markdown backticks, shown as code. */
export function Quote({ term, def, pre }: { term: string; def: string; pre?: boolean }) {
  return (
    <div className="my-1.5">
      <div className="text-[11px] tracking-[0.06em] text-muted uppercase">Judges&apos; brief (TANGERINE.md)</div>
      <div className="mt-1 rounded-r-lg border-l-[3px] border-accent bg-surface-2 px-2.5 py-1.5 text-[12.5px]">
        <b>{term.replace(/\*\*/g, "")}</b>
        {pre ? (
          <pre className="mt-1 overflow-x-auto font-mono text-[10.5px] leading-snug whitespace-pre">{def.replace(/ {2,}/g, " ")}</pre>
        ) : (
          <div>“{code(def)}”</div>
        )}
      </div>
    </div>
  );
}

/** `x` → <code>x</code> */
export function code(s: string): ReactNode {
  return s.split("`").map((p, i) =>
    i % 2 ? (
      <code key={i} className="rounded bg-grid px-1 font-mono text-[11.5px]">
        {p}
      </code>
    ) : (
      p
    ),
  );
}

const W = 320;

/** Every month's value, smallest to biggest, with the middle month marked. */
export function SortedBars({ values, mid, hi, hiColor }: { values: number[]; mid: number; hi?: (v: number) => boolean; hiColor: string }) {
  if (!values.length) return null;
  const H = 54;
  const max = Math.max(...values, 1);
  const bw = W / values.length;
  const mi = Math.floor(values.length / 2);
  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} className="mt-2 block w-full" aria-hidden>
      {values.map((v, i) => {
        const h = Math.max(1, (Math.max(0, v) / max) * H);
        return <rect key={i} x={i * bw + 0.5} y={H - h} width={Math.max(1, bw - 1)} height={h} rx={1} fill={i === mi ? "var(--accent)" : hi?.(v) ? hiColor : "var(--grid)"} />;
      })}
      <text x={0} y={H + 13} fontSize={10} fill="var(--muted)">lowest</text>
      <text x={Math.min(Math.max(mi * bw, 50), W - 50)} y={H + 13} fontSize={10.5} fontWeight={700} fill="var(--accent-ink)" textAnchor="middle">
        middle {k(mid)}
      </text>
      <text x={W} y={H + 13} fontSize={10} fill="var(--muted)" textAnchor="end">highest</text>
    </svg>
  );
}

/** A few labelled bars, with an optional dashed average line. */
export function MonthBars({ points, avg }: { points: { label: string; value: number; color?: string }[]; avg?: number }) {
  if (!points.length) return null;
  const H = 62;
  const top = 14;
  const max = Math.max(...points.map((p) => p.value), avg ?? 0, 1) * 1.08;
  const bw = W / points.length;
  const y = (v: number) => top + H - (Math.max(0, v) / max) * H;
  return (
    <svg viewBox={`0 0 ${W} ${top + H + 18}`} className="mt-2 block w-full" aria-hidden>
      {points.map((p, i) => (
        <g key={i}>
          <rect x={i * bw + 5} y={y(p.value)} width={bw - 10} height={top + H - y(p.value)} rx={4} fill={p.color ?? "var(--series-1)"} />
          <text x={i * bw + bw / 2} y={y(p.value) - 3} fontSize={10} fontWeight={700} textAnchor="middle" fill="var(--ink)">
            {k(p.value)}
          </text>
          <text x={i * bw + bw / 2} y={top + H + 13} fontSize={10} textAnchor="middle" fill="var(--muted)">
            {p.label}
          </text>
        </g>
      ))}
      {avg !== undefined && <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="4 4" />}
    </svg>
  );
}

/** One stacked bar with a legend row per part. */
export function Stack({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const tot = parts.reduce((a, p) => a + Math.max(0, p.value), 0) || 1;
  return (
    <div className="mt-2">
      <div className="flex h-3.5 overflow-hidden rounded-full">
        {parts.map((p) => (
          <i key={p.label} style={{ width: `${(Math.max(0, p.value) / tot) * 100}%`, background: p.color }} />
        ))}
      </div>
      <div className="mt-1.5 space-y-0.5">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2">
            <i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />
            <span className="flex-1">{p.label}</span>
            <b className="tnum">{usd(p.value)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bars on a 0–6 month scale. */
export function Compare({ rows }: { rows: { label: string; value: number; color: string; strong?: boolean }[] }) {
  return (
    <div className="mt-2 space-y-1.5">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2">
          <span className={`w-[118px] text-[12.5px] ${r.strong ? "font-bold text-accent-ink" : ""}`}>{r.label}</span>
          <div className="h-2.5 flex-1 rounded-full bg-surface-2">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, (Math.max(0, r.value) / 6) * 100)}%`, background: r.color }} />
          </div>
          <b className="tnum w-8 text-right text-[12.5px]">{r.value.toFixed(1)}</b>
        </div>
      ))}
    </div>
  );
}
