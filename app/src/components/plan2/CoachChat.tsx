"use client";

import { ArrowUp, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { matchPreset, QUESTIONS, type QuestionId, type Segment } from "@/lib/ask";
import type { Metrics, Mode, Shock } from "@/lib/engine";
import type { HitIn } from "@/lib/planCards";

type Source = { label: string; url: string };
type Msg =
  | { role: "me"; text: string }
  | { role: "bot"; text: string; note?: string }
  | { role: "bot"; pending: true }
  | { role: "bot"; segments: Segment[]; sources: Source[]; source: string };

const GREETING = "Hi! I explain this plan in plain English. Every number you see comes from the rules engine, so I can't make one up. Tap a question or type your own.";
const asText = (x: Msg) => ("segments" in x ? x.segments.map((p) => ("num" in p ? p.num : p.text)).join("") : "text" in x ? x.text : "");

/** Always-open "Ask about this plan" (step 3). Presets answer from engine templates; typed questions go to Gemini, or fall back to the closest preset. */
export function CoachChat({
  m, shock, mode, cut, save, hitIn, onTopic,
}: {
  m: Metrics;
  shock: Shock;
  mode: Mode;
  cut: number;
  save: number;
  hitIn: HitIn;
  onTopic: (q: QuestionId | null) => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "bot", text: GREETING }]);
  const [draft, setDraft] = useState("");
  const [reveal, setReveal] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const run = useRef(0);

  const planKey = JSON.stringify([m.id, shock, mode]);
  useEffect(() => {
    run.current++;
    setMsgs([{ role: "bot", text: GREETING }]);
  }, [planKey]);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  const ask = async (label: string, body: { q: QuestionId } | { text: string }) => {
    const history = msgs.filter((x) => !("pending" in x)).slice(-6).map((x) => ({ role: x.role, text: asText(x) }));
    const mine = ++run.current;
    setMsgs((x) => [...x.filter((y) => !("pending" in y)), { role: "me", text: label }, { role: "bot", pending: true }]);
    let reply: Msg = { role: "bot", text: "Sorry, I couldn't answer that just now. Please try again." };
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: m.id, shock, mode, cut, save, hitIn, ...body, ...("text" in body ? { history } : {}) }),
      });
      if (res.ok) {
        const data = (await res.json()) as { segments: Segment[]; sources: Source[]; source: string };
        reply = { role: "bot", segments: data.segments, sources: data.sources, source: data.source };
      }
    } catch {
      /* keep the apology */
    }
    if (mine !== run.current) return;
    setMsgs((x) => [...x.filter((y) => !("pending" in y)), reply]);
    onTopic("q" in body ? body.q : matchPreset(body.text));
  };

  return (
    <div className={`glass-card flex min-h-0 min-w-0 flex-col gap-2.5 p-4 ${reveal ? "coach-reveal" : ""}`}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 flex-none place-items-center rounded-full bg-gradient-to-br from-accent to-[#ffb36b] text-white">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <div>
            <div className="text-[15px] leading-tight font-bold whitespace-nowrap">Ask about this plan</div>
            <div className="text-[11.5px] leading-tight text-muted">AI words it · numbers come from the engine</div>
          </div>
        </div>
        <div className="flex self-start rounded-full bg-surface-2 p-[3px] text-[12.5px]" role="radiogroup" aria-label="Show">
          {[false, true].map((r) => (
            <button
              key={String(r)}
              role="radio"
              aria-checked={reveal === r}
              onClick={() => setReveal(r)}
              className={`rounded-full px-2.5 py-1 ${reveal === r ? "bg-surface font-semibold text-ink shadow-sm" : "text-ink-2"}`}
              title={r ? "Grey out the wording and outline every number from the engine" : undefined}
            >
              {r ? "🔒 Numbers" : "Answer"}
            </button>
          ))}
        </div>
      </div>

      <div ref={scroller} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1" aria-live="polite">
        {msgs.map((x, i) =>
          x.role === "me" ? (
            <div key={i} className="max-w-[88%] self-end rounded-2xl rounded-br-[5px] bg-ink px-3 py-2 text-sm leading-normal text-page">
              {x.text}
            </div>
          ) : (
            <div key={i} className="coach-a max-w-[94%] rounded-2xl rounded-bl-[5px] border border-accent-soft bg-accent-soft/50 px-3 py-2.5 text-sm leading-normal">
              {"pending" in x ? (
                <span className="inline-flex gap-1 px-0.5 py-1" aria-label="Typing">
                  {[0, 1, 2].map((d) => (
                    <i key={d} className="size-1.5 animate-[askblink_1s_infinite] rounded-full bg-muted" style={{ animationDelay: `${d * 0.15}s` }} />
                  ))}
                </span>
              ) : "segments" in x ? (
                <>
                  {x.segments.map((s, j) =>
                    "num" in s ? (
                      <span key={j} className="coach-n rounded-[5px] bg-accent-soft px-1 font-bold whitespace-nowrap text-accent-ink">
                        {s.num}
                      </span>
                    ) : (
                      <span key={j}>{s.text}</span>
                    ),
                  )}
                  {x.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {x.sources.map((s) => (
                        <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11.5px] text-ink-2 hover:text-ink">
                          ↗ {s.label}
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="mt-1.5 text-[11px] text-muted">
                    {x.source === "gemini" ? "✓ checked: no number was changed by the AI" : "✓ straight from the rules engine"}
                  </div>
                </>
              ) : (
                x.text
              )}
            </div>
          ),
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUESTIONS.map((q) => {
          const label = q.chip(shock.durationMonths);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => ask(label, { q: q.id })}
              className="rounded-full border border-line bg-surface px-2.5 py-1.5 text-[12.5px] hover:border-accent hover:text-accent-ink"
            >
              {label}
            </button>
          );
        })}
      </div>
      <form
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-1 pl-3.5 focus-within:border-accent"
        onSubmit={(e) => {
          e.preventDefault();
          const t = draft.trim();
          if (!t) return;
          setDraft("");
          ask(t, { text: t });
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={300}
          placeholder="Ask anything about this plan…"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-ink outline-none placeholder:text-muted"
          aria-label="Ask a question"
        />
        <button type="submit" className="grid size-8 place-items-center rounded-full bg-accent text-white" aria-label="Send">
          <ArrowUp className="size-4" />
        </button>
      </form>
    </div>
  );
}
