"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import {
  buildPercentageTable,
  calculateRpeWeight,
} from "@/lib/fitness-math";
import type { WeightUnit } from "@/types/arilog";

interface BarbellCalculatorProps {
  oneRmDisplay: number;
  unit: WeightUnit;
  hasPro: boolean;
  onRequirePaywall: () => void;
}

const RPE_STEPS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const REP_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function BarbellCalculator({
  oneRmDisplay,
  unit,
  hasPro,
  onRequirePaywall,
}: BarbellCalculatorProps) {
  const { t, format } = useI18n();
  const [tab, setTab] = useState<"percent" | "rpe">("percent");
  const [reps, setReps] = useState(3);
  const [rpe, setRpe] = useState(8);

  const percentRows = buildPercentageTable(oneRmDisplay, unit);
  const rpeResult = calculateRpeWeight(oneRmDisplay, reps, rpe, unit);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 border border-slate-200 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("percent")}
          className={`rounded-xl py-2.5 text-xs font-black transition ${
            tab === "percent"
              ? "bg-[#00b8b0] text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          {t.strength.percentTab}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!hasPro) {
              onRequirePaywall();
              return;
            }
            setTab("rpe");
          }}
          className={`rounded-xl py-2.5 text-xs font-black transition flex items-center justify-center gap-1.5 ${
            tab === "rpe"
              ? "bg-[#00b8b0] text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          {!hasPro && <Lock className="h-3 w-3" />}
          {t.strength.rpeTab}
        </button>
      </div>

      {tab === "percent" ? (
        <div className="grid grid-cols-2 gap-2.5">
          {percentRows.map((row) => (
            <div
              key={row.percent}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs flex items-center justify-between"
            >
              <span className="text-xs font-black text-slate-400 tabular-nums">
                {row.percent}%
              </span>
              <span className="text-base font-black text-slate-950 tabular-nums">
                {row.formatted}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          {/* Output Card */}
          <div className="rounded-2xl border border-[#00b8b0]/35 bg-[#e8fbfa] p-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#007e78]">
              {t.strength.recommendedLoad}
            </div>
            <div className="text-4xl font-black text-slate-950 tabular-nums mt-1">
              {rpeResult.formatted}
            </div>
            <div className="text-xs font-bold text-[#007e78] mt-1 tabular-nums">
              {reps} reps @ RPE {rpe} •{" "}
              {format(t.strength.percentOf1Rm, { percent: rpeResult.percent })}
            </div>
          </div>

          {/* Reps Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              {t.strength.repsLabel}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {REP_STEPS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReps(r)}
                  className={`rounded-xl py-2.5 text-xs font-black tabular-nums border-2 transition ${
                    reps === r
                      ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* RPE Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              {t.strength.rpeLabel}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {RPE_STEPS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRpe(val)}
                  className={`rounded-xl py-2.5 text-xs font-black tabular-nums border-2 transition ${
                    rpe === val
                      ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  RPE {val}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
