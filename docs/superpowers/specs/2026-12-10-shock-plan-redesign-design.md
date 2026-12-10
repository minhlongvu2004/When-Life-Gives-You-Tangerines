# Shock + Plan screen redesign

Date: 2026-12-10 · Status: approved in conversation (prototypes picked by the team)

## Why

Tangerine's boss asked for a demo to their AI team. The hackathon app works but reads as wordy and long: the Shock step
scrolls for three screens. Goal: clean, modern, one laptop screen per step, fewer words, more useful visuals, keeping the
orange tangerine theme. This doc covers the two screens decided so far: **Shock** (step 2) and **Plan** (step 3).

Working prototypes (open in a browser, fully interactive, customer #52783 hard-coded):
`docs/superpowers/specs/prototypes/shock-final.html` and `docs/superpowers/specs/prototypes/plan-final.html`.
They are the visual reference. Match their layout, wording and behaviour; use the app's theme tokens (light + dark).

## Goals

- Each step fits one 1440×900 laptop screen at 100% zoom with no page scroll.
- Every number still comes from the existing engine (`lib/engine.ts`): judge definitions stay exact, golden tests stay green.
- The draining tangerine becomes the app's signature visual on both screens.

## Non-goals

- Customer step, Finding, Method, What If, Rank, Pulse: unchanged for now (designed later, same style).
- No new data, no backend change except the Plan long-term rule and the chat fallback below.

## Anti-goals

- No number that the engine didn't compute (the chat's "numbers locked" promise must stay true).
- Don't lose live-twist features: twist box, presets, sliders, real-EI toggle, "show the math".

## Shock screen (step 2): "Equation row" + Play + Rot

Layout (two columns, one screen):
- **Top row:** customer pill · twist box ("Type the twist…", Apply) · stepper (1 Customer / 2 Shock / 3 Plan).
- **Left panel (≈340px):** "Pick a shock" 2×4 chips (Job loss, Pay cut, Rent up, Bills up, Furnace, Medical, Car,
  Job + bills) · "Tune it" 4 sliders (Income kept %, Bills +%, One-off $, Lasts months) · "Real EI cap ($729/wk)" toggle.
  Chips map to existing `SHOCK_PRESETS`; sliders map to the existing Shock fields.
- **Right card:** shock label · headline ("Out of money in month 3" / "The bill alone wipes them out" / "They make it
  through N months" / "Fine. Income still covers it") · **equation row**: [Today: in vs out bars] → [During the shock:
  in bar with dashed red gap + out bar] = [tangerine] · 18-month savings chart (with shock vs without, shock band, $0
  line, red dot where savings hit $0) · Short by · real-EI-cap runway · "Make a plan →".
- **Tangerine:** juice level = runway ÷ 6 (full = 6 months); shows runway number. Caption "full = 6 months".
- **▶ Play:** steps month 0→18 (~380 ms/month). Tangerine switches to "% left", caption "Month 3 · Feb 2027 · −$8.6K",
  the "During the shock" box becomes "Back to normal" after the shock ends, a dot moves along the chart. Hovering the
  chart scrubs the same way. Ends → back to the runway view. Any shock/slider change stops playback.
- **In debt (balance < $0): "Rot & flies"**, escalating with debt `lv = min(1, sqrt(debt ÷ (2 × savings)))`:
  fruit shrinks (to ~34% at lv=1) and tilts, darkens/browns, wrinkles, brown spots then green mould appear, 1→5 flies
  orbit it, stink lines rise at lv ≥ .5, leaf wilts. A wobble plays when it first goes empty. Debt number fades out of
  the fruit once it's small; the caption keeps it.
- **Show the math:** modal with `runway = (savings − one-off) ÷ (spending − income)` filled with this customer's numbers.
- Removed from the screen: the 26-card shock library, "Create your own shock", 8 KPI tiles, the explanation paragraph,
  the "35% of customers" line (keep in "show the math" if cheap).

## Plan screen (step 3): "Race chart + AI coach"

Layout (three columns, one screen):
- **Top row:** customer pill · shock chips (Job loss, Job + bills, Rent up, Furnace) · stepper.
- **Left column (≈300px): three plan cards**, each with a mini tangerine, runway months and a status pill
  ("3.9 mo short" red / "2.6 mo short" amber / "Makes it" green) beside the tag, and **the money at the end of the
  shock, big, beside the runway**: red "−$37.3K / in debt by Jun 2027" (furnace wipe-out: "short for the bill"), or green
  "+$46 / left at month 6". Debt must be readable at a glance, not just inside the small tangerine (user feedback).
  - **Do nothing:** unchanged from `planCards.ts`.
  - **Short term:** unchanged logic (lean-month cut, capped 10–50%; wiped → spread the bill over 12 months) plus a
    **"Cut flexible spending" slider** (10–50%, opens on the lean-month cut, label "· their lean month" at default).
  - **Long term (NEW RULE):** "auto-save $X a month; the shock hits in 6 months / 1 year / 2 years (segmented, default
    1 year)". Savings when it hits = `B + X × months`; runway = existing formula with that balance. Slider $0–$5,000
    step $10, **opens on the smallest X that just makes it** (`ceil((max(gap,0) × dur + oneOff − B) ÷ months ÷ 10) × 10`,
    0 if already safe), recomputed when the shock changes. Lines: "After 1 year they have $57.4K saved",
    "Full $57.3K fund in 12 months ✓ full in time" (the old 6-months-of-EI-gap target, kept as context),
    "Makes it from $3,110/mo".
  - Each card's tangerine shows where they are when the shock ends: juice = runway ÷ duration when they make it;
    Rot & flies with the end-of-shock debt when they don't.
- **Center: race chart.** Savings from "shock hits" to max(12, dur+6) months for the three plans (grey / orange /
  navy), "needs to last N mo" dashed line, $0 line, dots + labels where each runs out, "makes it ✓" otherwise.
  Everything below $0 is a light red **"IN DEBT" zone**, and each line that goes negative gets a solid red pill
  "−$37.3K debt" at its lowest point (no runway label when runway is 0, so they don't collide). The plan the
  chat is talking about gets a thicker line, the others fade.
- **Right column (≈330px): always-open "Ask about this plan" chat** (replaces the floating AskPanel on this step):
  greeting, 5 preset chips, typed input, answers with highlighted engine numbers and source links,
  "✓ checked: no number was changed by the AI", and a **🔒 Numbers** toggle that greys the wording and outlines every
  engine number. When an answer is about a plan, that card highlights (~2.6 s).

## Chat backend changes

- `planCards.ts` long-term card and `ask.ts` "saving" answer follow the new long-term rule. Inputs (`save`, `hitIn`)
  are sent with `/api/ask` requests and sanitized server-side.
- **Offline fallback for typed questions:** when there's no `GEMINI_API_KEY`, Gemini fails or the reply fails the
  checks, map the typed text to the closest preset (keyword match) and answer with its template; otherwise say
  "I can only help with this plan" and suggest a question. Typed questions must never dead-end.

## Builder's calls (not discussed; change if wrong)

The prototypes run a mini-engine for one customer (#52783, no loan, judge mode). The real screens must work for any of
the 4,500 accounts, so:

- **All numbers from `lib/engine.ts`** (`scenario`, `incomeAfter`, `balancePath`, `verdict`); never the prototype's
  inline math. Realistic mode (EI cap, pensions) keeps working through the existing toggle.
- **Shock controls cover the whole `Shock` type.** Five sliders: Income kept %, Bills +%, Extra cost per month $,
  One-off $ (edits `oneOffAbs`; a preset's `oneOffMult` is shown converted to dollars), Lasts. `jobLoss` follows the
  chip/twist. Chips build their shocks with `SHOCK_PRESETS[..].build(m)`. The twist parser keeps its
  "understood / didn't catch that" chips under the twist box.
- **Plan takes the shock from step 2** (shown as a pill with the shock label; clicking it goes back to step 2). The
  prototype's own shock chips on the Plan screen are dropped so they can't overwrite a typed twist. Short term keeps
  "Pause the $X loan payment" when `P > 0`.
- **Long term feasibility.** The amount is shown with where it comes from: "$482 left over + $2,628 from cutting
  flexible spending". If X is more than they can free up (surplus + 50% of flexible spending), the card says so in
  amber ("More than they can free up: try 2 years"). States kept from the old rule: **covered** (already makes it, X =
  0, "No saving needed"), **blocked** (nothing can be freed up: "They spend $N more than they earn. Fix that first").
  Slider max = max($5,000, the just-makes-it amount rounded up). New all-accounts test: the opening X always makes it
  (or the card is covered/blocked).
- **Chat:** requests send `cut`, `save`, `hitIn`; the server sanitizes them, adds them to the cache key and bumps
  `ASK_PROMPT_VERSION`; `chat.ts` `pageFacts` describes the new long-term card. The header line and the "✓ checked"
  line follow the reply's real `source` ("template" → "Answer from the rules engine"; "gemini" → "AI wording · numbers
  checked").
- **Layout fit** uses the existing `FitToScreen`, not fixed pixel heights. Mobile: columns stack.
- **Tangerine** is one shared component with only Rot & flies (no leftover effects); flies are inline SVG, not emoji.
- **Teammates' files:** ShockLibrary, CustomShocks, ShockImpact and PlanCardView are unmounted, not deleted.
- **Build order:** Shock first (UI only), then the long-term engine change with tests, then the Plan UI, then chat.
- **Acceptance:** accounts 52783, 97509, 43402, 76493 and a random one; judge + realistic mode; light + dark theme;
  1440×900 at 100% and 125% zoom; `npm test` and `npm run build` green.
