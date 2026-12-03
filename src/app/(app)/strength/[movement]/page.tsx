"use client";

import React, { use, useState } from "react";
import { AlertTriangle, Plus, Share2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { useI18n } from "@/contexts/I18nContext";
import { SubpageHeader } from "@/components/layout/SubpageHeader";
import { BarbellCalculator } from "@/components/strength/BarbellCalculator";
import { ManualLogModal } from "@/components/scan/ManualLogModal";
import { FlexCardModal } from "@/components/scan/FlexCardModal";
import { PaywallModal } from "@/components/billing/PaywallModal";
import { hasProAccess } from "@/lib/access-control";
import {
  buildStrengthRecords,
  convertWeight,
  formatWeight,
  normalizeMovementKey,
} from "@/lib/fitness-math";
import { formatDisplayDate } from "@/lib/locale";
import type { AthWorkout } from "@/types/arilog";

export default function MovementCalculatorSubpage({
  params,
}: {
  params: Promise<{ movement: string }>;
}) {
  const resolved = use(params);
  const decodedMovement = decodeURIComponent(resolved.movement);

  const { profile } = useAuth();
  const { workouts } = useWorkouts();
  const { t, lang } = useI18n();
  const [manualOpen, setManualOpen] = useState(false);
  const [flexWorkout, setFlexWorkout] = useState<AthWorkout | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const unit = profile?.preferred_unit || "kg";
  const records = buildStrengthRecords(workouts, unit);
  const targetKey = normalizeMovementKey(decodedMovement);
  const record = records.find(
    (r) => normalizeMovementKey(r.movement) === targetKey
  );

  const movementLogs = workouts.filter(
    (w) =>
      w.part_type === "weightlifting" &&
      normalizeMovementKey(w.movement) === targetKey
  );

  const isPro = profile ? hasProAccess(profile) : false;

  return (
    <div className="space-y-4">
      <SubpageHeader
        title={record?.movement || decodedMovement}
        subtitle={
          record
            ? `${record.is_estimated ? t.strength.est1Rm : t.strength.actual1Rm}: ${formatWeight(record.best_1rm_display, unit)}`
            : undefined
        }
        fallbackHref="/strength"
      />

      {!record ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
          {t.common.noData}
        </div>
      ) : (
        <>
          {/* Hero 1RM Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {record.is_estimated ? t.strength.est1Rm : t.strength.actual1Rm}
              </span>
              <div className="text-4xl font-black text-[#009690] tabular-nums mt-0.5">
                {formatWeight(record.best_1rm_display, unit)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {formatDisplayDate(record.date, lang)}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              {record.is_stale && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 border border-orange-300 px-3 py-1 text-[11px] font-black text-orange-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {t.common.stalePr}
                </span>
              )}
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="rounded-xl bg-[#00b8b0] hover:bg-[#009690] text-white font-black text-xs px-3 py-2 flex items-center gap-1 shadow-xs transition"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.strength.logThisMovementBtn.replace(/^\+\s*/, "")}
              </button>
            </div>
          </div>

          {record.is_stale && (
            <div className="rounded-2xl border border-orange-300 bg-orange-50 p-3.5 text-xs font-medium text-orange-900 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
              <span>{t.strength.staleWarning}</span>
            </div>
          )}

          {/* Percentage Table & RPE 6-10 Calculator */}
          <BarbellCalculator
            oneRmDisplay={record.best_1rm_display}
            unit={unit}
            hasPro={isPro}
            onRequirePaywall={() => setPaywallOpen(true)}
          />

          {/* Lift History */}
          <section className="space-y-2 pt-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
              {t.strength.historyTitle}
            </h2>
            {movementLogs.map((w) => {
              const converted = convertWeight(w.score_numeric, w.unit, unit);
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-black text-slate-950 tabular-nums">
                      {formatWeight(converted, unit)}
                      {w.reps && w.reps > 1 ? ` × ${w.reps}` : ""}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatDisplayDate(w.date, lang)}
                      {w.gym_name ? ` • ${w.gym_name}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlexWorkout(w)}
                    className="h-8 w-8 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:border-[#00b8b0] hover:text-[#009690] flex items-center justify-center"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </section>
        </>
      )}

      <ManualLogModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onShareCard={(w) => setFlexWorkout(w)}
        initialMode="strength"
        initialMovement={record?.movement || decodedMovement}
      />
      <FlexCardModal
        workout={flexWorkout}
        onClose={() => setFlexWorkout(null)}
      />
      <PaywallModal open={paywallOpen} onClose={() => setPaywallOpen(false)} />
    </div>
  );
}
