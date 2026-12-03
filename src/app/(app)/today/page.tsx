"use client";

import React, { useState } from "react";
import { Plus, Share2, Trophy, Zap } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { useI18n } from "@/contexts/I18nContext";
import { PreWodScanner } from "@/components/scan/PreWodScanner";
import { PostWodScanner } from "@/components/scan/PostWodScanner";
import { ManualLogModal } from "@/components/scan/ManualLogModal";
import { FlexCardModal } from "@/components/scan/FlexCardModal";
import { PaywallModal } from "@/components/billing/PaywallModal";
import { getMonthlyScanStatus, hasProAccess } from "@/lib/access-control";
import { formatDisplayDate } from "@/lib/locale";
import type { AthWorkout } from "@/types/arilog";

export default function TodayScanPage() {
  const { profile } = useAuth();
  const { workouts } = useWorkouts();
  const { t, lang, format } = useI18n();

  const [mode, setMode] = useState<"pre" | "post">("pre");
  const [manualOpen, setManualOpen] = useState(false);
  const [flexWorkout, setFlexWorkout] = useState<AthWorkout | null>(null);
  const [paywallState, setPaywallState] = useState<{
    open: boolean;
    reason?: string;
  }>({ open: false });

  const scanQuota = profile ? getMonthlyScanStatus(profile) : null;
  const isPro = profile ? hasProAccess(profile) : false;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          {profile && (
            <p className="text-xs font-bold text-[#007e78] truncate">
              {format(t.today.greeting, { name: profile.display_name })}
            </p>
          )}
          <h1 className="text-xl font-black tracking-tight text-slate-950">
            {t.today.title}
          </h1>
          {isPro && scanQuota && (
            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mt-0.5 tabular-nums">
              <Zap className="h-3 w-3 text-[#00b8b0]" />
              {format(t.trialBanner.scansRemaining, {
                remaining: scanQuota.remaining,
                limit: scanQuota.limit,
              })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="h-10 rounded-xl border-2 border-slate-300 bg-white hover:border-[#009e96] text-xs font-extrabold text-slate-900 px-3.5 flex items-center gap-1.5 shadow-xs active:scale-95 transition"
        >
          <Plus className="h-4 w-4 text-[#009e96]" />
          {t.today.manualLogBtn.replace(/^\+\s*/, "")}
        </button>
      </div>

      {/* 2-Phase Training Loop Toggle: Pre-WOD vs Post-WOD */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 border border-slate-300 shadow-sm">
        <button
          type="button"
          onClick={() => setMode("pre")}
          className={`h-10 rounded-xl text-xs font-black transition ${
            mode === "pre"
              ? "bg-[#0b1215] text-[#14c5bd] shadow-sm"
              : "text-slate-600 hover:text-slate-950"
          }`}
        >
          {t.today.preWodTab}
        </button>
        <button
          type="button"
          onClick={() => setMode("post")}
          className={`h-10 rounded-xl text-xs font-black transition ${
            mode === "post"
              ? "bg-[#0b1215] text-[#14c5bd] shadow-sm"
              : "text-slate-600 hover:text-slate-950"
          }`}
        >
          {t.today.postWodTab}
        </button>
      </div>

      {/* Active Scanner Mode */}
      {mode === "pre" ? (
        <PreWodScanner
          onRequirePaywall={(reason) => setPaywallState({ open: true, reason })}
        />
      ) : (
        <PostWodScanner
          onRequirePaywall={(reason) => setPaywallState({ open: true, reason })}
          onShareCard={(w) => setFlexWorkout(w)}
        />
      )}

      {/* Recent Workouts Feed */}
      <section className="space-y-2.5 pt-2">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
          {t.today.recentToday}
        </h2>

        {workouts.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 p-6 text-center text-xs font-medium text-slate-500">
            {t.common.noData}
          </div>
        ) : (
          <div className="space-y-2.5">
            {workouts.slice(0, 5).map((w) => (
              <div
                key={w.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex items-center justify-between gap-3"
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
                    <div className="text-[10px] font-semibold text-sky-700 mt-0.5">
                      {w.run_details.surface === "trail" ? "⛰️ Trail" : "🏃 Road"} •{" "}
                      {w.run_details.distance_km} km
                      {w.run_details.elevation_m
                        ? ` • +${w.run_details.elevation_m}m D+`
                        : ""}
                      {w.run_details.avg_hr ? ` • HR ${w.run_details.avg_hr} bpm` : ""}
                    </div>
                  )}
                  {w.race_details && (
                    <div className="text-[10px] font-semibold text-amber-800 mt-0.5">
                      🏁 {w.race_details.division || "Open"} • {w.race_details.total_stations} stations
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setFlexWorkout(w)}
                  aria-label={t.today.shareFlexCard}
                  className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#00b8b0] hover:bg-[#e8fbfa] hover:text-[#009690] flex items-center justify-center shrink-0 transition"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <ManualLogModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        onShareCard={(w) => setFlexWorkout(w)}
      />
      <FlexCardModal
        workout={flexWorkout}
        onClose={() => setFlexWorkout(null)}
      />
      <PaywallModal
        open={paywallState.open}
        reason={paywallState.reason}
        onClose={() => setPaywallState({ open: false })}
      />
    </div>
  );
}
