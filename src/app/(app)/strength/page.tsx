"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Dumbbell, AlertTriangle, Plus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { useI18n } from "@/contexts/I18nContext";
import { ManualLogModal } from "@/components/scan/ManualLogModal";
import { FlexCardModal } from "@/components/scan/FlexCardModal";
import { buildStrengthRecords, formatWeight } from "@/lib/fitness-math";
import { formatDisplayDate } from "@/lib/locale";
import type { AthWorkout } from "@/types/arilog";

export default function StrengthLibraryPage() {
  const { profile } = useAuth();
  const { workouts, loading } = useWorkouts();
  const { t, lang, format } = useI18n();

  const [manualOpen, setManualOpen] = useState(false);
  const [flexWorkout, setFlexWorkout] = useState<AthWorkout | null>(null);

  const unit = profile?.preferred_unit || "kg";
  const records = buildStrengthRecords(workouts, unit);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-950">
            {t.strength.title}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {format(t.strength.subtitle, { unit })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="h-10 rounded-xl border-2 border-slate-300 bg-white hover:border-[#009e96] text-xs font-extrabold text-slate-900 px-3 flex items-center gap-1.5 shadow-xs active:scale-95 transition shrink-0"
        >
          <Plus className="h-4 w-4 text-[#009e96]" />
          {t.strength.addPrBtn.replace(/^\+\s*/, "")}
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500">
          {t.common.loading}
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-8 text-center shadow-xs space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-[#e8fbfa] border border-[#00b8b0]/30 text-[#00b8b0] flex items-center justify-center mx-auto">
            <Dumbbell className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-950">
              {t.strength.emptyTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
              {t.strength.emptyDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00b8b0] hover:bg-[#009690] text-white font-black text-xs px-4 py-2.5 shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            {t.strength.addPrBtn.replace(/^\+\s*/, "")}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {records.map((rec) => (
            <Link
              key={rec.movement}
              href={`/strength/${encodeURIComponent(rec.movement)}`}
              className="block rounded-2xl border border-slate-200/90 bg-white hover:border-[#00b8b0] p-4 shadow-xs transition active:scale-[0.99]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-black text-slate-950 truncate">
                      {rec.movement}
                    </h2>
                    {rec.is_stale && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-300 px-2 py-0.5 text-[10px] font-black text-orange-800">
                        <AlertTriangle className="h-3 w-3" />
                        {t.common.stalePr}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {rec.is_estimated
                      ? format(t.strength.fromSet, {
                          weight: formatWeight(rec.source_weight, rec.unit),
                          reps: rec.source_reps,
                        })
                      : t.strength.actual1Rm}{" "}
                    • {formatDisplayDate(rec.date, lang)}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {rec.is_estimated
                        ? t.strength.est1Rm
                        : t.strength.actual1Rm}
                    </div>
                    <div className="text-xl font-black text-[#009690] tabular-nums leading-tight">
                      {formatWeight(rec.best_1rm_display, rec.unit)}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-100 text-[10px] font-bold text-slate-400 flex items-center justify-between">
                <span>{t.strength.tapToCalc}</span>
                <span>{rec.history_count} logs</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <ManualLogModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onShareCard={(w) => setFlexWorkout(w)}
        initialMode="strength"
      />
      <FlexCardModal
        workout={flexWorkout}
        onClose={() => setFlexWorkout(null)}
      />
    </div>
  );
}
