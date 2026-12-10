import type { Metrics } from "@/lib/engine";
import { BRIEF, monthName, type CustomerHelp } from "@/lib/customerHelp";
import { k } from "../format";
import { Calc, Compare, Lead, Letter, MonthBars, Note, Quote, SortedBars, Stack, Steps, usd, type HelpContent } from "./HelpTip";

const DATA = (cols: string) => (
  <div className="mt-1 text-[12.5px]">
    Data: <code className="font-mono text-[11.5px]">monthly_summary.csv</code>, {cols}.
  </div>
);
const LOADING = <div className="text-muted">Loading their monthly statements…</div>;
const isIn = (L: string) => (
  <Lead>
    This is <Letter>{L}</Letter> in the judges&apos; formula.
  </Lead>
);

/** Everything the Customer step's "?" popovers say, built from this customer's own numbers. */
export function helpContent(m: Metrics, h: CustomerHelp) {
  const flexColor = "var(--accent)";
  const fixColor = "var(--ink)";

  const cushion: HelpContent = {
    title: `Savings cushion · ${h.cushion.months.toFixed(1)} months`,
    what: "If their pay stopped today, how long their savings would last.",
    how: (
      <>
        <Calc lines={["B ÷ S", `= ${usd(m.B)} ÷ ${usd(m.S)}`, <b key="r">= {h.cushion.months.toFixed(1)} months</b>]} />
        <Note>A full tangerine is 6 months, about the length of an EI claim.</Note>
      </>
    ),
    source: (
      <>
        <div>
          <b>Our own measure</b>, built from two of the judges&apos; numbers:
        </div>
        <Quote term={BRIEF.B.term} def={BRIEF.B.def} />
        <Quote term={BRIEF.S.term} def={BRIEF.S.def} />
        {h.cushion.peerN !== null && <Note>“Similar earners” = the {h.cushion.peerN.toLocaleString()} customers in the same fifth by income.</Note>}
      </>
    ),
    example: (
      <>
        <div>
          If their pay stopped on the 1st, their savings would last <b>{h.cushion.lasts}</b>.
        </div>
        <Compare
          rows={[
            { label: "Them", value: Math.max(0, h.cushion.months), color: "var(--accent)", strong: true },
            ...(h.cushion.peer !== null ? [{ label: "Similar earners", value: h.cushion.peer, color: "var(--muted)" }] : []),
            { label: "Safe", value: 6, color: "var(--good)" },
          ]}
        />
      </>
    ),
  };

  const bigNote = h.in.bigMonths > 0;
  const lastBig = h.in.last3.find((p) => p.value > h.in.bigCut);
  const moneyIn: HelpContent = {
    title: `Money in · ${k(m.I)}`,
    what: "The money that comes into their account in a normal month: pay, transfers, pension.",
    how: (
      <>
        {isIn("I")}
        <Steps
          items={[
            `Add up everything that came in, for each of their ${h.in.n || "…"} months.`,
            "Line the months up, smallest to biggest.",
            <>
              Take the one in the middle: <b>{usd(m.I)}</b>.
            </>,
          ]}
        />
        <SortedBars values={h.in.sorted} mid={m.I} hi={(v) => v > h.in.bigCut} hiColor="var(--good)" />
        {bigNote && <Note>We use the middle month, not the average, so big months (green) don&apos;t make a normal month look bigger.</Note>}
      </>
    ),
    source: (
      <>
        <Quote term={BRIEF.I.term} def={BRIEF.I.def} />
        {DATA("column money_in, one row per month")}
      </>
    ),
    example: h.in.n ? (
      <>
        <MonthBars
          points={h.in.last3.map((p) => ({ label: monthName(p.month), value: p.value, color: p.value > h.in.bigCut ? "var(--good)" : undefined }))}
          avg={m.I}
        />
        <div>
          {lastBig ? (
            <>
              {monthName(lastBig.month)} was a big month, <b>{k(lastBig.value - m.I)}</b> above normal. The middle-month rule leaves it out.
            </>
          ) : (
            <>Their last 3 months were all close to the middle month (dashed), {k(m.I)}.</>
          )}
          {bigNote && ` ${h.in.bigMonths} of their ${h.in.n} months were big like that.`}
        </div>
      </>
    ) : (
      LOADING
    ),
  };

  const fixed: HelpContent = {
    title: `Fixed costs · ${k(m.F)}`,
    what: "Bills they must pay every month, no matter what.",
    how: (
      <>
        <Lead>
          This is <Letter>F</Letter> in the judges&apos; brief (shown, not used in runway).
        </Lead>
        <Steps items={["Each month, add up household bills + insurance + loan payments.", <>Take the middle month, like Money in: <b key="f">{usd(m.F)}</b>.</>]} />
        <Stack
          parts={[
            { label: "Household bills", value: h.fixed.bills, color: fixColor },
            { label: "Insurance", value: h.fixed.ins, color: "var(--muted)" },
            { label: "Loan payments", value: h.fixed.loan, color: "var(--axis)" },
          ]}
        />
        <Note>Each part is its own middle month, so the parts can add up to a little more or less than F.</Note>
      </>
    ),
    source: (
      <>
        <Quote term={BRIEF.F.term} def={BRIEF.F.def} />
        {DATA("columns household_bills, insurance, loan_payments")}
      </>
    ),
    example: (
      <>
        <div>
          Out of every <b>$100</b> they spend, about <b>${h.fixed.per100}</b> goes to fixed bills. The other ${100 - h.fixed.per100} they could cut in a
          crisis.
        </div>
        <Stack
          parts={[
            { label: "Fixed (can't cut)", value: m.F, color: fixColor },
            { label: "Flexible (can cut)", value: h.fixed.flexible, color: flexColor },
          ]}
        />
      </>
    ),
  };

  const out: HelpContent = {
    title: `Money out · ${k(m.S)}`,
    what: "Everything that leaves their account in a normal month, bills included.",
    how: (
      <>
        {isIn("S")}
        <Steps
          items={[
            `Add up everything that went out, for each of their ${h.out.n || "…"} months.`,
            "Line them up, smallest to biggest.",
            <>
              Take the one in the middle: <b>{usd(m.S)}</b>.
            </>,
          ]}
        />
        <SortedBars values={h.out.sorted} mid={m.S} hi={(v) => v > m.I} hiColor="var(--critical)" />
        {h.out.n > 0 && <Note>Red = months that cost more than a normal month&apos;s income ({k(m.I)}).</Note>}
      </>
    ),
    source: (
      <>
        <Quote term={BRIEF.S.term} def={BRIEF.S.def} />
        {DATA("column money_out, one row per month")}
      </>
    ),
    example: (
      <>
        <Stack
          parts={[
            { label: "Fixed bills", value: m.F, color: fixColor },
            { label: "Everything else: card, cash, transfers", value: h.fixed.flexible, color: flexColor },
          ]}
        />
        {h.out.biggest && (
          <div className="mt-1.5">
            Their biggest month: <b>{monthName(h.out.biggest.month)}</b>, {k(h.out.biggest.value)} out. It sits at the far right of the line-up, so it
            doesn&apos;t move the middle.
          </div>
        )}
      </>
    ),
  };

  const sav: HelpContent = {
    title: `Savings · ${k(m.B)}`,
    what: "The money in their account they could use in an emergency.",
    how: (
      <>
        <Lead>
          This is <Letter>B</Letter> (Buffer) in the judges&apos; formula.
        </Lead>
        <Steps items={["The bank records their balance at the end of every day.", "Each month gets an average of those days.", "Average the last 6 months."]} />
        {h.sav ? (
          <Calc lines={[`(${h.sav.last6.map((p) => k(p.value).replace("$", "")).join(" + ")}) ÷ ${h.sav.last6.length}`, <b key="b">= {usd(h.sav.mean)}</b>]} />
        ) : (
          LOADING
        )}
      </>
    ),
    source: (
      <>
        <Quote term={BRIEF.B.term} def={BRIEF.B.def} />
        {DATA("column avg_daily_balance = the average end-of-day balance in the month")}
      </>
    ),
    example: h.sav ? (
      <>
        <MonthBars points={h.sav.last6.map((p) => ({ label: monthName(p.month).slice(0, 3), value: p.value }))} avg={h.sav.mean} />
        <div>
          Highest: <b>{monthName(h.sav.hi.month)}</b>, {k(h.sav.hi.value)}. Lowest: <b>{monthName(h.sav.lo.month)}</b>, {k(h.sav.lo.value)}. The 6-month average
          (dashed) evens out paydays and bonuses.
        </div>
      </>
    ) : (
      LOADING
    ),
  };

  const { base, job, kind, left } = h.run;
  const runWhat =
    kind === "never"
      ? "How many months until their money runs out, if they keep living like today. Today: never, they earn more than they spend."
      : kind === "wiped"
        ? "How many months until their money runs out. They have no savings left, so it is 0."
        : `How many months until their money runs out, if they keep living like today: ${base.runway} months.`;
  const run: HelpContent = {
    title: `Runway · ${kind === "never" ? "120+" : kind === "wiped" ? "0" : `${base.runway} months`}`,
    what: runWhat,
    how: (
      <>
        <Lead>
          Uses <Letter>B</Letter>
          <Letter>S</Letter>
          <Letter>I</Letter>
        </Lead>
        <Steps
          items={[
            "Money in − money out = what's left each month.",
            "If something is left, the money never runs out: 120+ (the cap).",
            "If they're short, savings ÷ the shortfall = months left.",
          ]}
        />
        {kind === "never" && <Calc lines={[`I − S = ${usd(m.I)} − ${usd(m.S)}`, <b key="l">= +{usd(left)} left each month</b>, "gap ≤ 0 → no shortfall (120+)"]} />}
        {kind === "drains" && <Calc lines={[`gap = S − I = ${usd(base.gap)} short a month`, `B ÷ gap = ${usd(m.B)} ÷ ${usd(base.gap)}`, <b key="r">= {base.runway} months</b>]} />}
        {kind === "wiped" && <Calc lines={[`buffer_left = B = ${usd(m.B)}`, <b key="w">buffer_left ≤ 0 → runway 0</b>]} />}
      </>
    ),
    source: (
      <>
        <Quote term={BRIEF.R.term} def={BRIEF.R.def} pre />
        <Note>Rounded to 1 decimal. No shock on this screen, so one-off costs are $0.</Note>
      </>
    ),
    example: (
      <>
        <div>
          If they <b>lose their job</b> (the first twist on the next screen):
        </div>
        <Calc
          lines={[
            `income = ${job.incomeNote} = ${usd(job.income)}`,
            `${usd(job.income)} − ${usd(job.spending)} = ${job.gap > 0 ? usd(-job.gap) : `+${usd(-job.gap)}`} a month`,
            job.runway === null ? (
              <b key="j">still no shortfall (120+)</b>
            ) : job.runway === 0 ? (
              <b key="j">nothing to fall back on: 0 months</b>
            ) : (
              <b key="j" className="text-critical-text">
                {usd(m.B)} ÷ {usd(job.gap)} = {job.runway} months
              </b>
            ),
          ]}
        />
      </>
    ),
  };

  const io: HelpContent = {
    title: "Money in vs money out",
    what: (
      <>
        Each month, how much came in (<b className="text-s1">blue</b>) and how much went out (<b className="text-accent-ink">orange</b>).
      </>
    ),
    how: <Steps items={["For each month, add up all money in and all money out.", `One point per month, ${h.io.n || "…"} months.`, "Orange above blue = they spent more than came in that month."]} />,
    source: DATA("columns money_in and money_out, one row per month"),
    example: !h.io.n ? (
      LOADING
    ) : h.io.worst ? (
      <>
        <MonthBars
          points={[
            { label: `${monthName(h.io.worst.month)} in`, value: h.io.worst.in, color: "var(--series-1)" },
            { label: "out", value: h.io.worst.out, color: "var(--critical)" },
          ]}
        />
        <div>
          Their worst month: <b className="text-critical-text">{k(h.io.worst.gap)}</b> more went out than came in. They spent more than came in during{" "}
          <b>
            {h.io.overspend} of {h.io.n}
          </b>{" "}
          months.
        </div>
      </>
    ) : (
      <div>They never spent more than came in, in any of their {h.io.n} months.</div>
    ),
  };

  return { cushion, in: moneyIn, fixed, out, sav, run, io };
}
