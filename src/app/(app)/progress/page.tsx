"use client";

import React, { useMemo, useState } from "react";
import { Search, Share2, Trash2, Trophy } from "lucide-react";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { useI18n } from "@/contexts/I18nContext";
import { AthleteRadarChart } from "@/components/progress/AthleteRadarChart";
import { RxScaledChart } from "@/components/progress/RxScaledChart";
import { FlexCardModal } from "@/components/scan/FlexCardModal";
import { formatDisplayDate } from "@/lib/locale";
import type { AthWorkout, PartType } from "@/types/arilog";

export default function ProgressAnalyticsPage() {
  const { workouts, removeWorkout } = useWorkouts();
  const { t, lang } = useI18n();

  const [queryText, setQueryText] = useState("");
  const [selectedGym, setSelectedGym] = useState("all");
  const [selectedType, setSelectedType] = useState<"all" | PartType>("all");
  const [flexWorkout, setFlexWorkout] = useState<AthWorkout | null>(null);

  const gyms = useMemo(() => {
    const set = new Set<string>();
    for (const w of workouts) {
      if (w.gym_name?.trim()) set.add(w.gym_name.trim());
    }
    return Array.from(set).sort();
  }, [workouts]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return workouts.filter((w) => {
      if (selectedGym !== "all" && w.gym_name.trim() !== selectedGym)
        return false;
      if (selectedType !== "all" && w.part_type !== selectedType) return false;
      if (q) {
        const hay =
          `${w.movement} ${w.wod_title} ${w.gym_name} ${w.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workouts, queryText, selectedGym, selectedType]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black tracking-tight text-slate-950">
        {t.progress.title}
      </h1>

      <AthleteRadarChart workouts={workouts} />
      <RxScaledChart workouts={workouts} />

      {/* Filterable History */}
      <section className="space-y-3 pt-1">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
          {t.progress.historyTitle} ({filtered.length})
        </h2>

        <div className="space-y-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t.progress.filterMovement}
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-[#00b8b0] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={selectedType}
              onChange={(e) =>
                setSelectedType(e.target.value as "all" | PartType)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-xs focus:border-[#00b8b0] focus:outline-none"
            >
              <option value="all">{t.progress.filterType}</option>
              <option value="weightlifting">Weightlifting</option>
              <option value="metcon">Metcon</option>
              <option value="hybrid_race">Hybrid Race / Sim</option>
              <option value="running">Running</option>
              <option value="gymnastics">Gymnastics</option>
              <option value="cardio">Cardio / Erg</option>
            </select>

            <select
              value={selectedGym}
              onChange={(e) => setSelectedGym(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-xs focus:border-[#00b8b0] focus:outline-none"
            >
              <option value="all">{t.progress.filterGym}</option>
              {gyms.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 p-6 text-center text-xs text-slate-500">
            {t.common.noData}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((w) => (
              <div
                key={w.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-400">
                      {formatDisplayDate(w.date, lang)}
                    </span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                      {w.part_type.replace("_", " ")}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                        w.level === "Scaled"
                          ? "bg-sky-50 text-sky-700 border border-sky-200"
                          : "bg-[#e8fbfa] text-[#007e78] border border-[#00b8b0]/30"
                      }`}
                    >
                      {w.level}
                    </span>
                    {w.is_pr && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800">
                        <Trophy className="h-2.5 w-2.5" />
                        PR
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-extrabold text-slate-950 truncate mt-1">
                    {w.wod_title || w.movement}
                  </div>
                  <div className="text-xs font-black text-[#009690] tabular-nums">
                    {w.score_display}
                    {w.gym_name ? (
                      <span className="text-slate-400 font-medium">
                        {" "}
                        • {w.gym_name}
                      </span>
                    ) : null}
                  </div>
                  {w.run_details && (
                    <div className="text-[10px] font-semibold text-sky-700 mt-1 flex flex-wrap gap-1.5">
                      <span>
                        {w.run_details.surface === "trail" ? "⛰️ Trail" : "🏃 Road"} •{" "}
                        {w.run_details.distance_km} km
                      </span>
                      {w.run_details.elevation_m ? (
                        <span className="text-emerald-700 font-bold">
                          • +{w.run_details.elevation_m}m D+
                        </span>
                      ) : null}
                      {w.run_details.terrain ? (
                        <span>• {w.run_details.terrain}</span>
                      ) : null}
                      {w.run_details.avg_hr ? (
                        <span>• HR {w.run_details.avg_hr} bpm</span>
                      ) : null}
                    </div>
                  )}
                  {w.race_details && (
                    <div className="text-[10px] font-semibold text-amber-800 mt-1">
                      🏁 {w.race_details.division || "Open"} •{" "}
                      {w.race_details.total_stations} stations
                      {w.race_details.is_competition ? " • Official Race" : " • Sim"}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setFlexWorkout(w)}
                    aria-label={t.today.shareFlexCard}
                    className="h-8 w-8 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#00b8b0] hover:text-[#009690] flex items-center justify-center"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWorkout(w.id)}
                    aria-label={t.common.delete}
                    className="h-8 w-8 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 hover:border-red-300 hover:text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <FlexCardModal
        workout={flexWorkout}
        onClose={() => setFlexWorkout(null)}
      />
    </div>
  );
}
