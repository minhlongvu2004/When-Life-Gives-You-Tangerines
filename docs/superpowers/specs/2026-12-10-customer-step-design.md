# Customer step (step 1) redesign

**Approved by the user** from the interactive prototype, option 1 "Polished":
`docs/superpowers/specs/prototypes/customer-final.html` (options 2–5 are kept in that file for reference only).

## Why
Demo for Tangerine's AI team. Judges ask "where does this number come from?". Every number on the
Customer step must be answerable in one breath, and quotable against the judges' own brief (TANGERINE.md).

## What the screen shows (unchanged information, new presentation)
- Tangerine (replaces the ring): juice = cushion months ÷ 6 (B ÷ S). Label "Savings cushion ?", "full tangerine = 6 months".
  B ≤ 0 → the tangerine's debt state.
- Headline, story sentence and peer line: same logic as before.
- Five tiles, numbers only (no sub-line): Money in **I**, Fixed costs **F**, Money out **S**, Savings **B**, Runway.
  Each has a "?" popover.
- CTA "Hit them with a shock" + hint "Hover any ? to see what a number means and how it's worked out".
- The two existing charts (money in vs out, savings over time) with a "?" on each title, hover linked between them.
- One screen at 1280×800, light and dark.

## The "?" popover
Four tabs: **What · How · Source · Example**. Hover opens, click pins, stays open while the pointer is on it.
- What: one plain sentence.
- How: numbered steps with this customer's own numbers, starting "This is X in the judges' formula".
- Source: the judges' definition quoted **verbatim** from TANGERINE.md (tested), plus the data file/columns.
  The cushion is marked "our own measure" (B ÷ S).
- Example: one real fact from this customer's data, with a small picture.

## Rules
- Works for every account: nothing specific to #52783 is hard-coded (bonus months, biggest months, low points are derived).
- Runway text branches on the engine's three cases: buffer ≤ 0 → 0, gap ≤ 0 → 120+, else B ÷ gap.
- The job-loss example uses `scenario()` with the "job" preset and the current mode, so it matches the Shock screen.
- Rows still loading → popovers that need monthly rows say so instead of showing wrong numbers.
- Theme tokens only (dark mode).

## Left to the builder
Exact spacing, the popover's visual helpers, and the Peers group size (add `n` to Peers).
