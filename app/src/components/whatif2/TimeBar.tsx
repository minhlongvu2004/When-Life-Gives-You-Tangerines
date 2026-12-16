"use client";

// Where we are between today and the last month. Drag it, click it or use the arrow keys to go to any month.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import type { Future } from "@/lib/whatif/simulate";
import type { YM } from "@/lib/whatif/scenarios";
import { balanceAt, clamp, firstDebt, full, monthLabel } from "@/lib/whatifScreen";

/** Called with the month (with decimals while it plays) whenever time moves. */
export type MonthFeed = RefObject<(month: number) => void>;

interface Props {
  well: Future;
  bad: Future;
  h: number;
  now: YM;
  /** the choice's emoji, shown where it starts */
  icon: string;
  feed: MonthFeed;
  onMove: (month: number) => void;
}

export function TimeBar({ well, bad, h, now, icon, feed, onMove }: Props) {
  const [raw, setRaw] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    feed.current = setRaw;
    return () => {
      feed.current = () => {};
    };
  }, [feed]);

  const at = Math.min(h, raw);
  const month = Math.round(at);
  const left = (t: number) => `${(t / h) * 100}%`;

  const start = well.input.compiled.start;
  const debt = firstDebt(bad, h);
  const showStart = start >= 1 && start <= h;
  // when both happen at about the same time, stand them side by side
  const close = showStart && debt !== null && Math.abs(start - debt) / h < 0.04;

  const monthUnder = (e: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return clamp((e.clientX - box.left) / box.width, 0, 1) * h;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowRight: month + 1, ArrowUp: month + 1, ArrowLeft: month - 1, ArrowDown: month - 1, Home: 0, End: h }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onMove(clamp(to, 0, h));
  };

  return (
    <div className="w2-time">
      <span>Today</span>
      <div
        ref={track}
        className="w2-track"
        role="slider"
        tabIndex={0}
        aria-label="Month"
        aria-valuemin={0}
        aria-valuemax={h}
        aria-valuenow={month}
        aria-valuetext={`${monthLabel(now, month)}: ${full(balanceAt(well, month))} if it goes well, ${full(balanceAt(bad, month))} if it goes badly`}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          onMove(monthUnder(e));
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onMove(monthUnder(e))}
        onPointerUp={(e) => onMove(Math.round(monthUnder(e)))}
      >
        <i className="fill" style={{ width: left(at) }} />
        {showStart && (
          <u className={`${at >= start ? "hit" : ""}${close ? " nudge-left" : ""}`} style={{ left: left(start) }} title={`Starts ${monthLabel(now, start)}`}>
            {icon}
          </u>
        )}
        {debt !== null && (
          <u className={`debt${at >= debt ? " hit" : ""}${close ? " nudge-right" : ""}`} style={{ left: left(debt) }} title={`Savings run out ${monthLabel(now, debt)}, if it goes badly`}>
            !
          </u>
        )}
        <svg className="knob" style={{ left: left(at) }} viewBox="-20 -24 40 44" aria-hidden>
          {/* three full rolls from start to end */}
          <g transform={`rotate(${(at / h) * 1080})`}>
            <circle r="16" fill="#FF8424" />
            <ellipse cx="-5" cy="-8" rx="6" ry="3.4" fill="#fff" opacity="0.4" transform="rotate(-24 -5 -8)" />
            <path d="M1-15q2-8 12-7q-2 8-12 7z" fill="#45A552" />
            <circle cx="-5.5" cy="-1" r="2.2" fill="#2A1710" />
            <circle cx="5.5" cy="-1" r="2.2" fill="#2A1710" />
            <path d="M-4 4q4 5 8 0" fill="none" stroke="#2A1710" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </svg>
      </div>
      <span>{monthLabel(now, h)}</span>
    </div>
  );
}
