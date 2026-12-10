# Shock + Plan Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace step 2 (Shock) and step 3 (Plan) of the Engine with the two locked one-screen designs, change the long-term plan rule, and make the chat never dead-end.

**Architecture:** Pure logic lives in `app/src/lib` (tested with vitest); screens are new React components under `app/src/components/shock2/` and `app/src/components/plan2/` that only render engine output. One shared `Tangerine` component carries the juice + "Rot & flies" visual. `guided.tsx` re-exports the new steps so `Engine.tsx` keeps its wiring.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind v4 theme tokens (`globals.css`), framer-motion, vitest. Charts are hand-drawn SVG (as in the prototypes), not Recharts.

**Spec:** `docs/superpowers/specs/2026-12-10-shock-plan-redesign-design.md` · visual reference: `docs/superpowers/specs/prototypes/shock-final.html`, `plan-final.html` (open in a browser).

## Global Constraints

- Every number comes from `lib/engine.ts` (`scenario`, `incomeAfter`, `balancePath`, `verdict`, `goalPlan`) or `lib/planCards.ts`; no inline formulas in components.
- Judge definitions unchanged; `npm test` (golden 36,000 cases) stays green.
- Each step fits 1440×900 at 100% zoom with no page scroll (no `data-no-fit` on these steps); `FitToScreen` does the scaling.
- Colours only through theme tokens (`--accent`, `--ink`, `--surface`, `--good`, `--critical`, `--warning`…) so dark mode works; the plan navy is a new token `--plan-long` (light `#24406B`, dark `#8FB0E6`).
- Copy exactly as in the spec/prototypes (e.g. "Out of money in month 3", "Makes it from $3,110/mo", "✓ checked: no number was changed by the AI").
- Do not delete teammates' files (`ShockLibrary`, `CustomShocks`, `ShockImpact`, `PlanCards.tsx`): unmount only.
- Git: work on branch `redesign-shock-plan`; stage at each checkpoint, **commit only when the user asks** (harness rule). Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- All commands run from `app/`.

## Review Focus

1. **Overspending account with a loan (76493)**: long-term card shows the blocked or "more than they can free up" state with real numbers, never `NaN`/`Infinity`/`$-0`. → test in Task 4.
2. **One-off bigger than savings (52783 + furnace)**: tangerine is in debt at month 0, headline "The bill alone wipes them out", Play starts in debt. → test in Task 2.
3. **No shortfall (43402 realistic, pension keeps paying)**: runway `null` renders "120+", tangerine full, no $0 dot, long term "covered" with save 0. → tests in Tasks 2 and 4.
4. **Twist with a value no chip matches ("rent goes up $400")**: no chip highlighted, "Extra cost per month" slider shows $400, label from `shockLabel`. → test in Task 2.
5. **Sliders vs chat**: after moving cut/save/hit-in, preset answers quote the slider values; typed question with no `GEMINI_API_KEY` gets a preset answer, not an apology. → tests in Task 5.

---

### Task 1: Shared Tangerine component

**Files:**
- Create: `app/src/lib/tangerine.ts`, `app/src/lib/tangerine.test.ts`
- Create: `app/src/components/tangerine/Tangerine.tsx`, `app/src/components/tangerine/tangerine.css`
- Modify: `app/src/app/globals.css` (add `--plan-long` token, light + dark)

**Interfaces:**
- Produces: `debtLevel(debt: number, savings: number): number` — 0 when `debt <= 0`, else `clamp(sqrt(debt / (2 * savings)), 0.06, 1)`; savings ≤ 0 → 1.
- Produces: `<Tangerine size={number} fill={number /*0..1*/} debt={number /*$ owed, 0 = not in debt*/} savings={number} value={string} unit={string} />` — renders juice at `fill` when `debt <= 0`; otherwise Rot & flies at `debtLevel(debt, savings)`, wobble once on entering debt, centre text `value`/`unit` fades out when level > .42.

- [ ] **Step 1: Write the failing test** `tangerine.test.ts`:
```ts
expect(debtLevel(0, 20056)).toBe(0);
expect(debtLevel(-5, 20056)).toBe(0);
expect(debtLevel(100, 20056)).toBe(0.06);
expect(debtLevel(37274, 20056)).toBeCloseTo(0.964, 3);
expect(debtLevel(1e9, 20056)).toBe(1);
expect(debtLevel(500, 0)).toBe(1);
```
- [ ] **Step 2:** `npx vitest run src/lib/tangerine.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `debtLevel` and the component. Port only the Rot & flies parts of `prototypes/shock-final.html` (`.peel/.juice/.gloss/.leaf/.stem/.wrinkles/.spots/.mold/.fly/.stink`, `[data-fx=rot]` rules, `wobble`, `orbit`, `stinkup`); thresholds: spots `.05 .2 .35 .5 .62 .75`, mould `.45 .6 .75 .88`, flies `.15 .35 .55 .72 .88`, stink `.5 .68 .82`; shrink `scale(1 - .66*lv) rotate(-14deg*lv)` around `50% 58%`. Flies are an inline SVG fly (body + two wings), not the 🪰 emoji. Level passed as CSS var `--lv`, size as `--ts`.
- [ ] **Step 4:** `npx vitest run src/lib/tangerine.test.ts` → PASS.
- [ ] **Step 5: Checkpoint** `git add` the files.

### Task 2: Shock screen logic

**Files:**
- Create: `app/src/lib/shockScreen.ts`, `app/src/lib/shockScreen.test.ts`

**Interfaces:**
- Consumes: `scenario`, `verdict`, `balancePath`, `incomeAfter`, `SHOCK_PRESETS`, `shockLabel`, `sameShock` (existing).
- Produces:
  - `SHOCK_CHIPS: { key: string; label: string; icon: string }[]` — exactly `job`→"Job loss" 💼, `cut-25`→"Pay cut" ✂️, `rent`→"Rent up" 🏠, `utilities-25`→"Bills up" ⚡, `furnace`→"Furnace" 🔧, `medical`→"Medical" 🏥, `car`→"Car" 🚗, `combo`→"Job + bills" ⚠️.
  - `activeChip(m: Metrics, s: Shock): string | null` — key whose `build(m)` is `sameShock` with `s`.
  - `shockHeadline(m, s, mode): { kind: "none" | "wiped" | "covered" | "survives" | "runsOut"; month?: number }` — `runsOut.month = max(1, ceil(runway))`.
  - `scrubAt(m, s, mode, month: number): { balance: number; income: number; spending: number; phase: "before" | "shock" | "after" }` — balance from `balancePath(...)[month]`; `before` at month 0, `after` when `month > s.durationMonths`.
  - `monthLabel(offset: number, now: YM): string` — "Feb 2027" for offset 2 from Dec 2026 (shock month 1 = now).

- [ ] **Step 1: Write failing tests** (use `decodeMetrics` on `public/data/metrics.json` like `planCards.test.ts` does):
```ts
const m = get(52783), job = build("job", m);
expect(shockHeadline(m, job, "judge")).toEqual({ kind: "runsOut", month: 3 });
expect(shockHeadline(m, build("furnace", m), "judge").kind).toBe("wiped");
expect(scrubAt(m, build("furnace", m), "judge", 0).balance).toBeLessThan(0);           // Review Focus 2
expect(shockHeadline(get(43402), job, "realistic").kind).toBe("covered");               // Review Focus 3
expect(scrubAt(m, job, "judge", 3).balance).toBeCloseTo(20056.49 - 3 * 9555.05, 0);
expect(scrubAt(m, job, "judge", 7).phase).toBe("after");
expect(activeChip(m, job)).toBe("job");
expect(activeChip(m, { ...NO_SHOCK, extraMonthly: 400, durationMonths: 12 })).toBeNull(); // Review Focus 4
expect(monthLabel(2, { y: 2026, m: 12 })).toBe("Feb 2027");
```
- [ ] **Step 2:** `npx vitest run src/lib/shockScreen.test.ts` → FAIL.
- [ ] **Step 3:** Implement the five exports in `shockScreen.ts`.
- [ ] **Step 4:** Run the test → PASS; `npx vitest run` → all green.
- [ ] **Step 5: Checkpoint** `git add`.

### Task 3: Shock screen UI (step 2)

**Files:**
- Create: `app/src/components/shock2/StepShock.tsx` (screen), `ShockPanel.tsx` (chips, 5 sliders, real-EI toggle), `EquationRow.tsx` (Today → During = Tangerine + ▶ Play), `SavingsChart.tsx` (SVG, hover scrub), `MathModal.tsx`
- Modify: `app/src/components/guided.tsx` — `export { StepShock } from "./shock2/StepShock"` replacing the old function (keep its props type unchanged so `Engine.tsx` is untouched).

**Interfaces:**
- Consumes: Task 1 `Tangerine`, Task 2 exports, `parseTwist`, `FIELD`/`toDisplay`/`fromDisplay`/`clampShock` from `lib/shocks.ts` for slider ranges.
- Produces: `StepShock` with the existing props `{ m, mode, setMode, shock, setShock, start, setStart, now, all, onNext }`.

- [ ] **Step 1:** Build the layout from `prototypes/shock-final.html`: top twist box with "understood" chips (existing behaviour), left panel 340px (8 `SHOCK_CHIPS`, sliders Income kept %, Bills +%, Extra cost per month $, One-off $ (writes `oneOffAbs`, sets `oneOffMult: 0`; shows `oneOffMult*S + oneOffAbs`), Lasts 1–24 mo, "Real EI cap ($729/wk)" toggle = `setMode`), right card (label, headline from `shockHeadline`, equation row, chart 18 months, Short by, other-mode runway, "Make a plan →"). No `data-no-fit`.
- [ ] **Step 2:** Play: interval 380 ms over months 0..18 using `scrubAt`; tangerine shows `% left` = `max(0, balance)/B`, `debt = max(0, -balance)`, caption `Month n · {monthLabel} · {k(balance)}`; "During the shock" box title switches to "Back to normal" in `after`; chart dot follows; hover on chart scrubs; mouse-leave / end (+1.6 s) returns to runway view; any shock change stops it.
- [ ] **Step 3:** Verify in the browser (`npm run dev`, `/?id=52783` → step 2): job loss shows "Out of money in month 3", 2.1, Feb 2027 dot; furnace shows "wipes them out" and a rotting tangerine; typing "rent goes up $400" leaves no chip on and Extra = $400; dark theme readable; no page scroll at 1440×900. Repeat for 97509, 43402 (realistic), 76493.
- [ ] **Step 4:** `npx vitest run` and `npx tsc --noEmit` → clean.
- [ ] **Step 5: Checkpoint** `git add`.

### Task 4: Long-term rule + plan paths (engine)

**Files:**
- Modify: `app/src/lib/planCards.ts`, `app/src/lib/planCards.test.ts`

**Interfaces:**
- Produces:
  - `export type HitIn = 6 | 12 | 24;`
  - `export interface PlanOptions { cut?: number /*0.1..0.5, default leanCut(m)*/; save?: number /*$/mo, default justMakesItSave*/; hitIn?: HitIn /*default 12*/ }`
  - `planCards(m, shock, mode, opts?: PlanOptions): PlanCards` — `short` uses `opts.cut`; `long` = auto-save `save` for `hitIn` months, then the shock with `B + save*hitIn`.
  - `justMakesItSave(m, shock, mode, hitIn): number` — `need = max(scenario.gap,0)*dur + oneOff − B`; `need <= 0` → 0; else `ceil(need / hitIn / 10) * 10`.
  - `freeable(m): { surplus: number; fromCut: number; total: number }` — `surplus = max(0, I − S)`, `fromCut = LEAN_CUT_MAX * disc + min(0, I − S)` floored at 0, `total = surplus + fromCut`.
  - `facts` gains `{ save, hitIn, savedAtHit, fundTarget: goalPlan(m,mode).target, fundMonths: number | null, freeable, tooMuch: boolean, longState: "covered" | "blocked" | "saving" }` (`covered` when `justMakesItSave === 0`; `blocked` when `freeable.total <= 0` and not covered; `tooMuch` when `save > freeable.total`).
  - `planPaths(m, shock, mode, opts, horizon): { nothing: number[]; short: number[]; long: number[] }` — balances from shock day, via `balancePath` (long with `B` replaced by `savedAtHit`).

- [ ] **Step 1: Update/write failing tests** in `planCards.test.ts`:
```ts
const c = planCards(get(52783), JOB, "judge");
expect(c.facts.save).toBe(3110); expect(c.facts.hitIn).toBe(12); expect(c.long.runway).toBe(6.0);
expect(planCards(get(52783), JOB, "judge", { save: 2000 }).long.runway).toBe(4.6);
expect(planCards(get(52783), JOB, "judge", { save: 1560, hitIn: 24 }).long.state).toBe("ok");
expect(planCards(get(52783), JOB, "judge", { cut: 0.5 }).short.runway).toBeGreaterThan(3.4);
expect(planCards(get(43402), JOB, "realistic").facts.longState).toBe("covered");             // Review Focus 3
const b = planCards(get(76493), JOB, "judge");                                                 // Review Focus 1
expect(["blocked", "saving"]).toContain(b.facts.longState);
expect(JSON.stringify(b)).not.toMatch(/NaN|Infinity|-\$0/);
it("opening save always makes it, for every account", () => { /* for all metrics: longState covered/blocked, or long.runway >= duration */ });
expect(planPaths(get(52783), JOB, "judge", {}, 12).nothing[6]).toBeCloseTo(-37274, -1);
```
  Rewrite the old long-term expectations (fund-first wording, `whenMonths`, `useFast`) to the new rule; keep every Do nothing / Short term test unchanged.
- [ ] **Step 2:** `npx vitest run src/lib/planCards.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Long card actions: "After 1 year they have $57.4K saved", "Full $57.3K fund in 12 months ✓ full in time" / ", so not full yet", "Makes it from $3,110/mo" / "No saving needed"; when `tooMuch`: "More than they can free up: try 2 years"; blocked: "They spend $N more than they earn. Fix that first." Short-term card unchanged except `cut` from opts.
- [ ] **Step 4:** `npx vitest run` → all green (fix `ask.test.ts`/`chat.test.ts` only where they asserted the old long-term numbers).
- [ ] **Step 5: Checkpoint** `git add`.

### Task 5: Chat: plan options, honest labels, offline fallback

**Files:**
- Modify: `app/src/lib/ask.ts`, `app/src/lib/ask.test.ts`, `app/src/lib/chat.ts`, `app/src/lib/chat.test.ts`, `app/src/app/api/ask/route.ts`

**Interfaces:**
- Consumes: Task 4 `PlanOptions`, `planCards(m, s, mode, opts)`.
- Produces:
  - `answerTemplate(q, m, shock, mode, opts?: PlanOptions)`, `answer(q, m, shock, mode, call, opts?)`, `pageFacts(m, shock, mode, opts?)`, `chat(text, history, m, shock, mode, call, opts?)` — all pass `opts` to `planCards`.
  - `sanitizePlanOptions(raw: unknown): PlanOptions` — `cut` clamped 0.1..0.5, `save` 0..50,000, `hitIn` ∈ {6,12,24}; anything else dropped.
  - `matchPreset(text: string): QuestionId | null` — keyword map from the prototype (`layoff|job search|find a job` → layoff; `six|6|why .*month` → why6; `cut|lean|flexib|spend less` → cut; `sav|fund|auto|payday` → saving; `last|runway|run out|survive|money` → last).
  - `/api/ask` body gains `cut`, `save`, `hitIn`; cache key includes them; `ASK_PROMPT_VERSION = "a2"`. Typed text: if `chat(...)` returns null → `matchPreset` → template answer with `source: "template"`; no match → "I can only help with this plan. Try “How long could the layoff last?”" with `source: "template"`.
  - `saving` template: "If they auto-save {monthly_save} every month for {hit_in}, their savings grow from {savings} to {saved_at_hit}. If the shock hits then, that lasts {runway_long} months…" (+ covered / blocked / tooMuch variants); `cut` template quotes the slider's cut.

- [ ] **Step 1: Failing tests:**
```ts
expect(sanitizePlanOptions({ cut: 9, save: -1, hitIn: 7 })).toEqual({ cut: 0.5, save: 0 });
expect(matchPreset("how long could they be unemployed?")).toBe("layoff");
expect(matchPreset("what's the weather")).toBeNull();
const t = answerTemplate("saving", get(52783), JOB, "judge", { save: 2000, hitIn: 12 });
expect(Object.values(t.slots)).toContain("$2,000");                                  // Review Focus 5
expect(Object.values(answerTemplate("cut", get(52783), JOB, "judge", { cut: 0.5 }).slots)).toContain("$8,742");
```
  plus a route-level test (or `chat.test.ts`) that a typed question with `call = null` resolves to the `layoff` template for "how long could the layoff last".
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run` → green. `curl` the dev server (`POST /api/ask` with `text`) without a key → a real answer with `"source":"template"`.
- [ ] **Step 5: Checkpoint** `git add`.

### Task 6: Plan screen UI (step 3)

**Files:**
- Create: `app/src/components/plan2/StepPlan.tsx`, `PlanColumn.tsx` (3 cards + sliders + hit-in segmented), `RaceChart.tsx`, `CoachChat.tsx` (inline chat, 🔒 Numbers toggle)
- Modify: `app/src/components/guided.tsx` (`export { StepPlan } from "./plan2/StepPlan"`), `app/src/components/Engine.tsx` (stop rendering the floating `AskPanel` on step 2; leave the file `AskPanel.tsx` in place)

**Interfaces:**
- Consumes: Task 1 `Tangerine`; Task 4 `planCards(..., opts)`, `planPaths`, `justMakesItSave`, `freeable`; Task 5 `/api/ask` fields.
- Produces: `StepPlan` with existing props `{ m, mode, shock, start, now }`; local state `{ cut, save, hitIn }`, `save` reset to `justMakesItSave` whenever `m`, `shock` or `mode` change.

- [ ] **Step 1:** Build from `prototypes/plan-final.html`: top row shows the step-2 shock as a pill (click → `onBack` to step 2; add an optional `onBack` prop wired in `Engine.tsx`); left 300px cards with `Tangerine` (fill = runway ÷ duration when it makes it, else debt = −end-of-shock balance), runway, status pill beside the tag, big end-of-shock money (red "−$37.3K / in debt by Jun 2027", furnace "short for the bill", green "+$46 / left at month 6"); short slider 10–50% ("· their lean month" at `leanCut`); long: hit-in segmented (6 mo / 1 year / 2 years), save slider 0..max(5000, ceil(justMakesItSave/100)*100) step 10, lines from Task 4 incl. "$482 left over + $2,628 from cutting flexible spending"; center `RaceChart` (grey / accent / `--plan-long`, needs-to-last line, $0 dots, light red "IN DEBT" zone below $0, red "−$X debt" pill at each line's lowest point, no runway label when runway is 0); right `CoachChat` (greeting, 5 chips, input, highlighted numbers, sources, footer by `source`, 🔒 Numbers toggle, sends `cut/save/hitIn`). Answer → highlight card for 2.6 s: `last|layoff`→nothing, `cut`→short, `why6|saving`→long.
- [ ] **Step 2:** Verify in the browser: 52783 job loss opens 2.1 / 3.4 / 6.0 with $3,110/mo; drag save to $2,000 → 4.6, amber pill, rotting tangerine, navy line drops; 2 years → makes it from $1,560; ask "How is the saving worked out?" after moving the slider → answer quotes the slider amount; typed question with no key gets an answer; furnace → short term "Spread the bill over a 12-month plan". Repeat for 76493, 97509, 43402 realistic, random ID; dark theme; 1440×900 at 100% and 125%.
- [ ] **Step 3:** `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build` → clean.
- [ ] **Step 4: Checkpoint** `git add`; ask the user whether to commit.
