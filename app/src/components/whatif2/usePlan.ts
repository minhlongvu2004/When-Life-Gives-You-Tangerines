// The choice being explored and everything derived from it. All the maths is lib/whatif, untouched.

import { useCallback, useMemo, useState } from "react";
import type { AccountDetail } from "@/lib/data";
import type { Metrics } from "@/lib/engine";
import { GOAL_TEMPLATES, newGoal } from "@/lib/whatif/goals";
import { badDefaults, SCENARIO_BY_KIND, WELL_DEFAULT, type Assumptions, type ScenarioKind, type Values, type YM } from "@/lib/whatif/scenarios";
import { loanEndOffset, simulate, type Goal, type Horizon } from "@/lib/whatif/simulate";
import { guidance, hasUpside, story } from "@/lib/whatif/story";

interface Plan {
  kind: ScenarioKind;
  values: Partial<Record<ScenarioKind, Values>>;
  assumptions: Partial<Record<ScenarioKind, { well: Assumptions; bad: Assumptions }>>;
  goals: Goal[];
}

const freshPlan = (m: Metrics, now: YM): Plan => ({ kind: "job", values: {}, assumptions: {}, goals: [newGoal(GOAL_TEMPLATES[0], m, now, null)] });

/** Give the component a `key` per customer: a new customer starts from a fresh plan. */
export function usePlan(m: Metrics, detail: AccountDetail | null | undefined, now: YM, h: Horizon) {
  const [plan, setPlan] = useState<Plan>(() => freshPlan(m, now));
  const loanEndsAt = useMemo(() => (m.P > 0 ? loanEndOffset(now, detail?.loan) : null), [m, detail, now]);

  const derived = useMemo(() => {
    const def = SCENARIO_BY_KIND[plan.kind];
    const values = plan.values[plan.kind] ?? def.defaults(m, now);
    const a = plan.assumptions[plan.kind] ?? { well: WELL_DEFAULT, bad: badDefaults(plan.kind) };
    const compiled = def.compile(values, m, now);
    const base = { m, compiled, goals: plan.goals, now, loanEndsAt };
    const well = simulate({ ...base, a: a.well });
    const bad = simulate({ ...base, a: a.bad });
    const ctx = { def, decision: def.decision(values, m, now), m, now, h, well, bad };
    return {
      def,
      values,
      a,
      compiled,
      well,
      bad,
      decision: ctx.decision,
      showUpside: hasUpside(well),
      wellStory: story("well", ctx),
      badStory: story("bad", ctx),
      tips: guidance(ctx),
    };
  }, [plan, m, now, loanEndsAt, h]);

  const setKind = useCallback((kind: ScenarioKind) => setPlan((p) => ({ ...p, kind })), []);
  const setValues = useCallback((v: Values) => setPlan((p) => ({ ...p, values: { ...p.values, [p.kind]: v } })), []);
  const setGoals = useCallback((goals: Goal[]) => setPlan((p) => ({ ...p, goals })), []);
  const setAssumptions = useCallback(
    (which: "well" | "bad", x: Assumptions) =>
      setPlan((p) => {
        const cur = p.assumptions[p.kind] ?? { well: WELL_DEFAULT, bad: badDefaults(p.kind) };
        return { ...p, assumptions: { ...p.assumptions, [p.kind]: { ...cur, [which]: x } } };
      }),
    [],
  );
  /** Back to the starting numbers for this choice. Goals stay. */
  const reset = useCallback(
    () =>
      setPlan((p) => {
        const values = { ...p.values };
        const assumptions = { ...p.assumptions };
        delete values[p.kind];
        delete assumptions[p.kind];
        return { ...p, values, assumptions };
      }),
    [],
  );

  return { ...derived, kind: plan.kind, goals: plan.goals, loanEndsAt, setKind, setValues, setGoals, setAssumptions, reset };
}

export type PlanState = ReturnType<typeof usePlan>;
