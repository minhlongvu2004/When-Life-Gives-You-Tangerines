"use client";

import { useState } from "react";
import { loadFindings, usePromise } from "@/lib/data";
import { AllCustomers } from "./finding/AllCustomers";
import { FindingDefs } from "./finding/art";
import { TwoCustomers, type Pair } from "./finding/TwoCustomers";

const TABS = ["All customers", "Two customers"] as const;

/**
 * The Finding page. "All customers" shows the general picture across the 10 income tenths
 * (pensioners excluded); "Two customers" puts two tenths head to head and lets both lose their job.
 */
export function Finding() {
  const f = usePromise(loadFindings, []);
  const [tab, setTab] = useState(0);
  const [pair, setPair] = useState<Pair>({ a: 0, b: 9 });
  if (!f) return <div className="mt-16 h-96 animate-pulse rounded-3xl bg-surface" />;

  const groups = f.byTenthWorkers;
  return (
    <div className="pb-2">
      <FindingDefs />
      <div className="mt-1 flex justify-center">
        <div role="tablist" className="inline-flex rounded-full border border-line bg-surface p-1 shadow-sm">
          {TABS.map((label, i) => (
            <button
              key={label}
              role="tab"
              aria-selected={tab === i}
              onClick={() => setTab(i)}
              className={`cursor-pointer rounded-full px-[22px] py-[9px] text-[14.5px] font-semibold transition-colors ${tab === i ? "bg-accent text-white" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        {tab === 0 ? (
          <AllCustomers
            groups={groups}
            onCompare={(b) => {
              setPair({ a: 0, b });
              setTab(1);
            }}
          />
        ) : (
          <TwoCustomers groups={groups} pair={pair} onPair={setPair} onBack={() => setTab(0)} />
        )}
      </div>
    </div>
  );
}
