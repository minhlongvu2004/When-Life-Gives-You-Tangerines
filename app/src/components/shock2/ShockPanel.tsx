"use client";

import { money, type Metrics, type Mode, type Shock } from "@/lib/engine";
import { FIELD, clampShock } from "@/lib/shocks";
import { activeChip, chipShock, SHOCK_CHIPS } from "@/lib/shockScreen";

function Row({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1 flex items-baseline justify-between text-[13px]">
        <span className="text-ink-2">{label}</span>
        <b className="tnum font-semibold">{value}</b>
      </div>
      {children}
    </label>
  );
}

function Range({ min, max, step, value, onChange, label }: { min: number; max: number; step: number; value: number; onChange: (v: number) => void; label: string }) {
  const fill = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Math.min(max, Math.max(min, value))}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ ["--fill" as string]: `${fill}%` }}
      aria-label={label}
    />
  );
}

/** Left panel: pick a shock, then tune it. Every slider writes the shared Shock. */
export function ShockPanel({
  m, shock, setShock, mode, setMode, onEdit,
}: {
  m: Metrics;
  shock: Shock;
  setShock: (s: Shock) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  onEdit: () => void;
}) {
  const on = activeChip(m, shock);
  const set = (patch: Partial<Shock>) => {
    onEdit();
    const next = clampShock({ ...shock, ...patch });
    if (next.incomePct >= 1) next.jobLoss = false;
    setShock(next);
  };
  const oneOff = shock.oneOffMult * m.S + shock.oneOffAbs;
  const oneOffMax = Math.max(FIELD.oneOffAbs.sliderMax, Math.ceil(oneOff / 1000) * 1000);
  const pctIn = Math.round(shock.incomePct * 100);
  const bills = Math.round(shock.billsPct * 100);

  return (
    <div className="glass-card flex h-full flex-col p-5">
      <div className="mb-2.5 text-xs tracking-[0.06em] text-muted uppercase">Pick a shock</div>
      <div className="grid grid-cols-2 gap-2">
        {SHOCK_CHIPS.map((c) => (
          <button
            key={c.key}
            onClick={() => {
              onEdit();
              setShock(chipShock(c.key, m));
            }}
            aria-pressed={on === c.key}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13.5px] transition-all ${
              on === c.key
                ? "border-accent bg-accent font-semibold text-white shadow-[0_6px_16px_-4px_var(--accent)]"
                : "border-line bg-surface hover:border-accent"
            }`}
          >
            <span className={`grid size-[22px] place-items-center rounded-md text-xs ${on === c.key ? "bg-white/20" : "bg-accent-soft"}`} aria-hidden>
              {c.icon}
            </span>
            {c.label}
          </button>
        ))}
      </div>
      <div className="my-4 h-px bg-line" />
      <div className="mb-2.5 text-xs tracking-[0.06em] text-muted uppercase">Tune it</div>
      <div className="flex flex-col gap-3">
        <Row label="Income kept" value={`${pctIn}%`}>
          <Range label="Income kept" min={0} max={100} step={5} value={pctIn} onChange={(v) => set({ incomePct: v / 100 })} />
        </Row>
        <Row label="Bills" value={`${bills >= 0 ? "+" : "−"}${Math.abs(bills)}%`}>
          <Range label="Bills" min={FIELD.billsPct.sliderMin} max={FIELD.billsPct.sliderMax} step={5} value={bills} onChange={(v) => set({ billsPct: v / 100 })} />
        </Row>
        <Row label="Extra cost per month" value={money(shock.extraMonthly)}>
          <Range
            label="Extra cost per month"
            min={0}
            max={Math.max(FIELD.extraMonthly.sliderMax, Math.ceil(shock.extraMonthly / 500) * 500)}
            step={FIELD.extraMonthly.step}
            value={shock.extraMonthly}
            onChange={(v) => set({ extraMonthly: v })}
          />
        </Row>
        <Row label="One-off cost" value={money(oneOff)}>
          <Range label="One-off cost" min={0} max={oneOffMax} step={FIELD.oneOffAbs.step} value={oneOff} onChange={(v) => set({ oneOffAbs: v, oneOffMult: 0 })} />
        </Row>
        <Row label="Lasts" value={`${shock.durationMonths} ${shock.durationMonths === 1 ? "month" : "months"}`}>
          <Range label="Lasts" min={1} max={24} step={1} value={shock.durationMonths} onChange={(v) => set({ durationMonths: v })} />
        </Row>
      </div>
      <button
        role="switch"
        aria-checked={mode === "realistic"}
        onClick={() => setMode(mode === "judge" ? "realistic" : "judge")}
        title="Realistic: EI capped at $729/week (2026) and pensions keep paying"
        className={`mt-auto self-start rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
          mode === "realistic" ? "border-ink bg-ink text-page" : "border-line bg-surface hover:border-accent"
        }`}
      >
        Real EI cap ($729/wk)
      </button>
    </div>
  );
}
