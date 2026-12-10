"use client";

import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { QuestionId } from "@/lib/ask";
import type { Metrics, Mode, Shock } from "@/lib/engine";
import { effectiveShock, hitInText, planCards, planPaths, type HitIn } from "@/lib/planCards";
import { shockLabel } from "@/lib/shocks";
import type { YM } from "@/lib/whatif/scenarios";
import { CoachChat } from "./CoachChat";
import { PlanColumn } from "./PlanColumn";
import { RaceChart, type PlanKey } from "./RaceChart";
import "./plan2.css";

const FOCUS: Record<QuestionId, PlanKey> = { last: "nothing", layoff: "nothing", cut: "short", why6: "long", saving: "long" };

export function StepPlan({
  m, mode, shock, now, onBack,
}: {
  m: Metrics;
  mode: Mode;
  shock: Shock;
  start: string | null;
  now: YM;
  onBack?: () => void;
}) {
  const eff = effectiveShock(shock);
  const [cutPct, setCutPct] = useState<number | null>(null);
  const [save, setSave] = useState<number | undefined>(undefined);
  const [hitIn, setHitIn] = useState<HitIn>(12);
  const [focus, setFocus] = useState<PlanKey | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // a new customer, shock or mode: back to the plan's own defaults (lean-month cut, the saving that just makes it)
  const key = JSON.stringify([m.id, eff, mode]);
  useEffect(() => {
    setCutPct(null);
    setSave(undefined);
  }, [key]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const opts = { cut: cutPct === null ? undefined : cutPct / 100, save, hitIn };
  const c = planCards(m, eff, mode, opts);
  const horizon = Math.max(12, c.durationMonths + 6);
  const p = planPaths(m, eff, mode, opts, horizon);

  const onTopic = (q: QuestionId | null) => {
    if (!q) return;
    setFocus(FOCUS[q]);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setFocus(null), 2600);
  };

  const question = eff.jobLoss
    ? "If they lose their job, how long does their money last?"
    : c.facts.wiped
      ? "The bill hits today. Can they cover it?"
      : "If this hits, how long does their money last?";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted">Shock:</span>
        <button
          onClick={onBack}
          disabled={!onBack}
          className="flex items-center gap-2 rounded-full bg-accent px-3.5 py-1.5 font-semibold text-white shadow-[0_6px_16px_-6px_var(--accent)] enabled:hover:brightness-110"
          title="Change the shock"
        >
          {shockLabel(eff)} · {eff.durationMonths} {eff.durationMonths === 1 ? "month" : "months"}
          {onBack && <Pencil className="size-3.5" aria-hidden />}
        </button>
        {mode === "realistic" && <span className="text-xs text-muted">real EI cap</span>}
      </div>

      <div className="grid gap-4 md:h-[680px] md:grid-cols-[292px_minmax(0,1fr)_312px] md:*:min-h-0">
        <PlanColumn
          m={m}
          c={c}
          paths={p}
          focus={focus}
          now={now}
          cutPct={cutPct ?? Math.round(c.facts.cut * 100)}
          setCut={(v) => setCutPct(v)}
          setSave={(v) => setSave(v)}
          hitIn={hitIn}
          setHitIn={setHitIn}
        />
        <section className="glass-card flex min-w-0 flex-col px-5 py-4">
          <div className="text-[13px] text-muted">
            {shockLabel(eff)} · {eff.durationMonths} months
          </div>
          <h2 className="mt-0.5 text-[26px] leading-tight font-bold tracking-[-0.03em]">{question}</h2>
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted">
            <span>
              <b style={{ color: "var(--muted)" }}>━</b> Do nothing
            </span>
            <span>
              <b className="text-accent">━</b> Short term
            </span>
            <span>
              <b className="text-plan-long">━</b> Long term (shock hits in {hitInText(hitIn)})
            </span>
            <span>┆ needs to last</span>
          </div>
          <div className="mt-2 min-h-0 flex-1">
            <RaceChart
              duration={c.durationMonths}
              focus={focus}
              height={470}
              lines={[
                { key: "nothing", values: p.nothing, runway: c.nothing.runway, color: "var(--muted)", debt: p.end.nothing.debt > 0 },
                { key: "short", values: p.short, runway: c.short.runway, color: "var(--accent)", debt: p.end.short.debt > 0 },
                { key: "long", values: p.long, runway: c.long.runway, color: "var(--plan-long)", debt: p.end.long.debt > 0 },
              ]}
            />
          </div>
        </section>
        <CoachChat m={m} shock={eff} mode={mode} cut={c.facts.cut} save={c.facts.save} hitIn={hitIn} onTopic={onTopic} />
      </div>
    </div>
  );
}
