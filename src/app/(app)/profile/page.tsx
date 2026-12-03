"use client";

import React, { useState } from "react";
import { Sparkles, Clock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { PaywallModal } from "@/components/billing/PaywallModal";
import { ProfileOverview } from "@/components/profile/ProfileOverview";
import { getCoachCooldownStatus, hasProAccess } from "@/lib/access-control";
import { formatDisplayDate } from "@/lib/locale";

export default function ProfileAndCoachPage() {
  const { firebaseUser, profile, getIdToken } = useAuth();
  const { workouts, loading } = useWorkouts();
  const { t, lang, format } = useI18n();

  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | undefined>();
  const [analyzing, setAnalyzing] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  if (!profile) return null;

  const isPro = hasProAccess(profile);
  const cooldown = getCoachCooldownStatus(profile);
  const insight = profile.cached_coach_insight;

  async function handleAnalyzeTraining() {
    if (!isPro) {
      setPaywallReason(undefined);
      setPaywallOpen(true);
      return;
    }
    setCoachError(null);
    setAnalyzing(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ lang }),
      });
      const data = await res.json();
      if (res.status === 402 || data.code === "PAYWALL_REQUIRED") {
        setPaywallReason(data.error);
        setPaywallOpen(true);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || t.common.errorGeneric);
      }
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-4">
      <ProfileOverview
        profile={profile}
        photoURL={firebaseUser?.photoURL}
        workouts={workouts}
        loading={loading}
      />

      {/* 1. AI Personal Coach Card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-3.5">
        <div className="flex items-start gap-2.5">
          <div className="h-10 w-10 rounded-2xl bg-[#e8fbfa] border border-[#00b8b0]/30 text-[#00b8b0] flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-950">
              {t.profile.coachTitle}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              {t.profile.coachSubtitle}
            </p>
          </div>
        </div>

        {coachError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {coachError}
          </div>
        )}

        <button
          type="button"
          disabled={analyzing || (isPro && !cooldown.canRequest)}
          onClick={handleAnalyzeTraining}
          className="w-full rounded-2xl bg-[#00b8b0] text-white font-black text-xs py-3.5 hover:bg-[#009690] active:scale-[0.99] transition shadow-md shadow-[#00b8b0]/25 disabled:opacity-45 flex items-center justify-center gap-2"
        >
          <Sparkles className="h-4 w-4" />
          {analyzing ? t.profile.analyzingBtn : t.profile.analyzeBtn}
        </button>

        {!cooldown.canRequest && isPro && (
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {format(t.profile.cooldownText, { days: cooldown.daysRemaining })}
          </p>
        )}

        {insight && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3 text-xs">
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
              <span>{t.profile.coachInsightLabel} ({insight.language.toUpperCase()})</span>
              <span>{formatDisplayDate(insight.updated_at, lang)}</span>
            </div>
            <p className="text-slate-800 leading-relaxed font-semibold">
              {insight.summary}
            </p>

            {insight.strengths.length > 0 && (
              <div>
                <div className="text-[10px] font-black uppercase text-[#007e78] mb-1">
                  {t.profile.strengthsHeading}
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {insight.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {insight.weaknesses.length > 0 && (
              <div>
                <div className="text-[10px] font-black uppercase text-amber-700 mb-1">
                  {t.profile.weaknessesHeading}
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {insight.weaknesses.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {insight.progression_plan.length > 0 && (
              <div>
                <div className="text-[10px] font-black uppercase text-sky-700 mb-1">
                  {t.profile.planHeading}
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {insight.progression_plan.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <PaywallModal
        open={paywallOpen}
        reason={paywallReason}
        onClose={() => setPaywallOpen(false)}
      />
    </div>
  );
}
