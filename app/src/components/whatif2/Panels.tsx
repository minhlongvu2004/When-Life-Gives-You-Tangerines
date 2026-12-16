"use client";

// The two side panels. "Adjust" changes any number live; "Why?" tells the full story behind the answer.

import { motion } from "framer-motion";
import { RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Metrics } from "@/lib/engine";
import type { YM } from "@/lib/whatif/scenarios";
import { milestones } from "@/lib/whatif/simulate";
import { Segmented } from "../ui";
import { AssumptionsEditor, GoalsEditor, ScenarioForm } from "../whatif/inputs";
import { FutureCards, GoalTimeline, GuidanceView, SavingsChart, StoryView, Transparency } from "../whatif/results";
import type { PlanState } from "./usePlan";

export type PanelName = "adjust" | "why";

const ADJUST = [
  { value: "choice", label: "Choice" },
  { value: "goals", label: "Goals" },
  { value: "futures", label: "Well vs badly" },
];
const WHY = [
  { value: "story", label: "Story" },
  { value: "todo", label: "What to do" },
  { value: "numbers", label: "Numbers" },
  { value: "charts", label: "Charts" },
  { value: "real", label: "What’s real" },
];

function Shell({ title, wide, onClose, children, footer }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [onClose]);
  return (
    <>
      <motion.div className="fixed inset-0 z-50 bg-[var(--overlay)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.aside
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`wf-root w2-panel fixed top-0 right-0 z-50 flex h-full w-full flex-col bg-page shadow-2xl outline-none ${wide ? "max-w-5xl" : "max-w-2xl"}`}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 34, stiffness: 320 }}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full bg-surface-2 text-ink-2 hover:text-ink" aria-label="Close">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
        {footer && <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">{footer}</div>}
      </motion.aside>
    </>
  );
}

export function AdjustPanel({ plan, m, now, onClose }: { plan: PlanState; m: Metrics; now: YM; onClose: () => void }) {
  const [tab, setTab] = useState("choice");
  return (
    <Shell
      title="Change the numbers"
      onClose={onClose}
      footer={
        <>
          <button onClick={plan.reset} className="btn btn-outline gap-1.5 rounded-full px-4 py-2 text-sm">
            <RotateCcw className="size-3.5" aria-hidden /> Reset this choice
          </button>
          <button onClick={onClose} className="btn btn-primary rounded-full px-6 py-2 text-sm">
            Done
          </button>
        </>
      }
    >
      <div className="mb-5">
        <Segmented value={tab} onChange={setTab} options={ADJUST} />
      </div>
      {tab === "choice" && (
        <>
          <h3 className="mb-4 font-semibold">{plan.def.title}</h3>
          <ScenarioForm def={plan.def} values={plan.values} compiled={plan.compiled} now={now} onChange={plan.setValues} />
        </>
      )}
      {tab === "goals" && <GoalsEditor goals={plan.goals} onChange={plan.setGoals} m={m} now={now} loanEndsAt={plan.loanEndsAt} />}
      {tab === "futures" && (
        <>
          <p className="mb-4 text-sm text-ink-2">What “goes well” and “goes badly” mean for this choice.</p>
          <AssumptionsEditor def={plan.def} well={plan.a.well} bad={plan.a.bad} showUpside={plan.showUpside} onChange={plan.setAssumptions} />
        </>
      )}
    </Shell>
  );
}

export function WhyPanel({ plan, m, h, now, onClose }: { plan: PlanState; m: Metrics; h: number; now: YM; onClose: () => void }) {
  const [tab, setTab] = useState("story");
  return (
    <Shell title="The full story" wide onClose={onClose}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={WHY} />
        <p className="text-sm text-ink-2">They {plan.decision}.</p>
      </div>
      {tab === "story" && <StoryView well={plan.wellStory} bad={plan.badStory} />}
      {tab === "todo" && <GuidanceView good={plan.tips.good} bad={plan.tips.bad} />}
      {tab === "numbers" && (
        <FutureCards well={plan.well} bad={plan.bad} h={h} now={now} wellMs={milestones(plan.well, h, plan.def.short)} badMs={milestones(plan.bad, h, plan.def.short)} />
      )}
      {tab === "charts" && (
        <div className="space-y-5">
          <SavingsChart well={plan.well} bad={plan.bad} h={h} now={now} />
          <GoalTimeline well={plan.well} bad={plan.bad} h={h} now={now} />
        </div>
      )}
      {tab === "real" && (
        <Transparency m={m} def={plan.def} values={plan.values} well={plan.a.well} bad={plan.a.bad} loanEndsAt={plan.loanEndsAt} now={now} showUpside={plan.showUpside} />
      )}
    </Shell>
  );
}
