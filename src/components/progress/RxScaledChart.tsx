"use client";

import React from "react";
import { useI18n } from "@/contexts/I18nContext";
import type { AthWorkout } from "@/types/arilog";

interface RxScaledChartProps {
  workouts: AthWorkout[];
}

export function RxScaledChart({ workouts }: RxScaledChartProps) {
  const { t, lang } = useI18n();

  const now = new Date();
  const months: { key: string; label: string; rx: number; scaled: number }[] =
    [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-US", {
      month: "short",
    }).format(d);

    const inMonth = workouts.filter((w) => w.date.startsWith(key));
    const rx = inMonth.filter(
      (w) => w.level === "Rx" || w.level === "Rx+"
    ).length;
    const scaled = inMonth.filter((w) => w.level === "Scaled").length;
    months.push({ key, label, rx, scaled });
  }

  const maxTotal = Math.max(1, ...months.map((m) => m.rx + m.scaled));
  const totalRx = workouts.filter(
    (w) => w.level === "Rx" || w.level === "Rx+"
  ).length;
  const totalScaled = workouts.filter((w) => w.level === "Scaled").length;
  const rxPct =
    workouts.length > 0 ? Math.round((totalRx / workouts.length) * 100) : 0;

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-black text-slate-950">
          {t.progress.rxScaledTitle}
        </h2>
        <span className="rounded-full bg-[#e8fbfa] px-2.5 py-0.5 text-xs font-black text-[#007e78] tabular-nums">
          {rxPct}% Rx
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
        {months.map((m) => {
          const total = m.rx + m.scaled;
          const totalHeightPct =
            total > 0 ? Math.max(14, (total / maxTotal) * 100) : 4;
          const rxShare = total > 0 ? (m.rx / total) * 100 : 0;
          const scaledShare = total > 0 ? (m.scaled / total) * 100 : 0;

          return (
            <div
              key={m.key}
              className="flex flex-col items-center h-full justify-end"
            >
              <span className="text-[10px] font-bold text-slate-400 tabular-nums mb-1">
                {total > 0 ? total : ""}
              </span>
              <div
                className="w-7 rounded-t-lg overflow-hidden bg-slate-100 flex flex-col justify-end"
                style={{ height: `${totalHeightPct}%` }}
              >
                {m.scaled > 0 && (
                  <div
                    className="w-full bg-sky-400"
                    style={{ height: `${scaledShare}%` }}
                  />
                )}
                {m.rx > 0 && (
                  <div
                    className="w-full bg-[#00b8b0]"
                    style={{ height: `${rxShare}%` }}
                  />
                )}
              </div>
              <span className="text-[10px] font-bold text-slate-500 mt-1.5">
                {m.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-4 text-[11px] font-semibold text-slate-500 pt-1">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#00b8b0]" />
          Rx / Rx+ ({totalRx})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
          Scaled ({totalScaled})
        </span>
      </div>
    </div>
  );
}
