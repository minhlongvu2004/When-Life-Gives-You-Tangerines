"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadDetail, loadFindings, loadMetrics, monthRows, usePromise, type AccountDetail } from "@/lib/data";
import { NO_SHOCK, type Mode, type Shock } from "@/lib/engine";
import { effectiveShock } from "@/lib/planCards";
import { nowYM } from "@/lib/whatif/scenarios";
import { isShock, SHOCK_PRESETS } from "@/lib/shocks";
import { StepCustomer, StepPlan, StepShock, type Peers } from "./guided";
import { Landing } from "./landing/Landing";

const FIFTHS = ["lowest", "low", "middle", "high", "highest"];
const STEPS = ["Customer", "Shock", "Plan"] as const;

export function Engine() {
  const metrics = usePromise(loadMetrics, []);
  const findings = usePromise(loadFindings, []);
  const [id, setId] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode>("judge");
  const [shock, setShock] = useState<Shock>(NO_SHOCK);
  const [start, setStart] = useState<string | null>(null); // YYYY-MM the shock starts, null = this month
  const now = useMemo(() => nowYM(), []);
  const [detail, setDetail] = useState<AccountDetail | null | undefined>(undefined);

  const all = useMemo(() => (metrics ? [...metrics.values()] : []), [metrics]);
  const sortedI = useMemo(() => all.map((x) => x.I).sort((a, b) => a - b), [all]);

  const open = useCallback((n: number) => {
    setId(n);
    setStep(0);
    setDetail(undefined);
    const url = new URL(window.location.href);
    url.searchParams.set("id", String(n));
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const close = () => {
    setId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("id");
    window.history.replaceState(null, "", url);
  };

  useEffect(() => {
    if (!metrics || id !== null) return;
    const q = Number(new URLSearchParams(window.location.search).get("id"));
    if (q && metrics.has(q)) open(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metrics]);

  useEffect(() => {
    if (id === null) return;
    let alive = true;
    loadDetail(id).then((d) => alive && setDetail(d));
    return () => {
      alive = false;
    };
  }, [id]);

  const m = id !== null ? metrics?.get(id) : undefined;
  const rows = useMemo(() => (detail ? monthRows(detail) : []), [detail]);

  const peers: Peers | null = useMemo(() => {
    if (!m || !sortedI.length) return null;
    const n = sortedI.length;
    const rank = sortedI.findIndex((x) => x >= m.I);
    const f = Math.min(4, Math.floor((rank / n) * 5));
    const lo = sortedI[Math.floor((f * n) / 5)];
    const hi = sortedI[Math.min(n - 1, Math.floor(((f + 1) * n) / 5) - 1)];
    const buf = all
      .filter((x) => x.I >= lo && x.I <= hi && x.S > 0)
      .map((x) => x.B / x.S)
      .sort((a, b) => a - b);
    const mine = m.S > 0 ? m.B / m.S : 0;
    return {
      fifth: FIFTHS[f],
      bufferMonthsPctile: buf.length ? buf.filter((x) => x < mine).length / buf.length : 0,
      fifthMedianBufferMonths: buf[Math.floor(buf.length / 2)] ?? 0,
      n: buf.length,
    };
  }, [m, sortedI, all]);

  if (!m)
    return (
      <Landing ready={!!metrics} metrics={metrics} featured={findings?.featured ?? []} onOpen={(n) => metrics?.has(n) && open(n)} />
    );

  const who = detail?.owner
    ? `${detail.owner.gender === "F" ? "Woman" : detail.owner.gender === "M" ? "Man" : "Customer"}${detail.owner.age ? `, ${detail.owner.age}` : ""} · ${detail.region}`
    : "";

  return (
    <div>
      {/* customer pill + stepper */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pr-1.5 pl-4 shadow-sm">
          <span className="text-sm">
            <span className="tnum font-semibold">#{m.id}</span>
            {who && <span className="hidden text-ink-2 sm:inline"> · {who}</span>}
          </span>
          <button
            onClick={close}
            className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Change customer"
          >
            <X className="size-4" />
          </button>
        </div>
        <nav className="flex items-center gap-1 rounded-full bg-surface-2 p-1">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => setStep(i)}
              className={`relative flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${step === i ? "text-page" : "text-ink-2 hover:text-ink"}`}
            >
              {step === i && (
                <motion.span
                  layoutId="step-pill"
                  className="absolute inset-0 rounded-full bg-ink"
                  transition={{ type: "spring", duration: 0.4, bounce: 0.15 }}
                />
              )}
              <span className="relative tnum">{i + 1}</span>
              <span className="relative">{s}</span>
            </button>
          ))}
        </nav>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${m.id}-${step}`}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-center pb-2"
        >
          {step === 0 && <StepCustomer m={m} rows={rows} peers={peers} mode={mode} onNext={() => {
            // "Hit them with a shock" must hit them with one: open on the brief's first twist unless one is already set
            if (!isShock(shock)) setShock(SHOCK_PRESETS.find((p) => p.key === "job")!.build(m));
            setStep(1);
          }} />}
          {step === 1 && <StepShock
              m={m}
              mode={mode}
              setMode={setMode}
              shock={shock}
              setShock={setShock}
              start={start}
              setStart={setStart}
              now={now}
              all={all}
              onNext={() => setStep(2)}
            />}
          {step === 2 && <StepPlan m={m} mode={mode} shock={shock} start={start} now={now} onBack={() => {
            // the plan ran on the default layoff when no twist was picked: keep showing that one
            setShock(effectiveShock(shock));
            setStep(1);
          }} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
