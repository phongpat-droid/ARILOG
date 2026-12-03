"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Flag, Settings } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import { Avatar } from "@/components/profile/Avatar";
import { getEffectiveTier } from "@/lib/access-control";
import { getLocalDateString } from "@/lib/locale";
import { getDaysUntilDate } from "@/lib/race-presets";
import type { AthUser, AthWorkout } from "@/types/arilog";

interface ProfileOverviewProps {
  profile: AthUser;
  photoURL?: string | null;
  workouts: AthWorkout[];
  loading: boolean;
}

export function ProfileOverview({ profile, photoURL, workouts, loading }: ProfileOverviewProps) {
  const { t, format } = useI18n();

  const tier = getEffectiveTier(profile);
  const tierLabel = {
    lifetime_vip: t.common.vipBadge,
    pro: t.common.proBadge,
    trial: t.common.trialBadge,
    free: t.common.freeBadge,
  }[tier];
  const levelLabel = {
    beginner: t.onboarding.expBeginnerTitle,
    intermediate: t.onboarding.expIntermediateTitle,
    advanced: t.onboarding.expAdvancedTitle,
  }[profile.experience_level];

  const month = getLocalDateString(new Date(), profile.timezone).slice(0, 7);
  const thisMonth = workouts.filter((w) => w.date.startsWith(month));
  const runKm = thisMonth.reduce((sum, w) => sum + (w.run_details?.distance_km || 0), 0);
  const latestPr = workouts
    .filter((w) => w.is_pr)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const raceDays = getDaysUntilDate(profile.target_race_date);
  const upcoming = raceDays !== null && raceDays >= 0;

  const chips = [
    profile.height_cm && `${profile.height_cm} cm`,
    profile.bodyweight && `${profile.bodyweight} ${profile.preferred_unit}`,
    profile.body_fat_pct && format(t.profile.bodyFatShort, { value: profile.body_fat_pct }),
    profile.training_days_per_week &&
      format(t.profile.daysPerWeek, { days: profile.training_days_per_week }),
    profile.skills.length > 0 && format(t.profile.skillsCount, { count: profile.skills.length }),
  ].filter(Boolean) as string[];

  const stats = [
    { label: t.profile.statSessions, value: String(thisMonth.length) },
    { label: t.profile.statRunKm, value: String(Math.round(runKm * 10) / 10) },
    {
      label: t.profile.statLatestPr,
      value: latestPr ? latestPr.score_display : "—",
      detail: latestPr?.movement || latestPr?.wod_title,
    },
  ];

  return (
    <div className="space-y-3">
      <h1 className="sr-only">{t.profile.title}</h1>

      <section className="rounded-3xl bg-[#0b1215] p-4 text-white shadow-md flex items-center gap-3.5">
        <Avatar name={profile.display_name} photoURL={photoURL} className="h-16 w-16 text-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-black leading-tight break-words">{profile.display_name}</p>
          <p className="text-xs text-slate-300 truncate">
            {[profile.home_gym, levelLabel].filter(Boolean).join(" • ")}
          </p>
          <span className="mt-1.5 inline-block rounded-full border border-[#14c5bd]/60 bg-[#00b8b0]/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#6df0e9]">
            {tierLabel}
          </span>
        </div>
        <Link
          href="/profile/settings"
          aria-label={t.profile.openSettings}
          className="self-start rounded-xl bg-slate-800 p-2.5 text-slate-200 hover:text-[#14c5bd] shrink-0"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </section>

      <Link
        href="/profile/edit"
        className="flex items-center gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4 shadow-sm"
      >
        <Flag className="h-5 w-5 text-amber-600 shrink-0" />
        <span className="min-w-0 flex-1">
          {upcoming && profile.target_race_name ? (
            <>
              <span className="block text-sm font-black text-amber-950 break-words">
                {profile.target_race_name}
              </span>
              <span className="block text-xs font-bold text-amber-800 tabular-nums">
                {raceDays === 0 ? t.profile.raceDay : format(t.profile.daysToRace, { days: raceDays })}
              </span>
            </>
          ) : (
            <span className="block text-xs font-bold text-amber-900">{t.profile.noRaceCta}</span>
          )}
        </span>
        <ChevronRight className="h-4 w-4 text-amber-600 shrink-0" />
      </Link>

      <div className="grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="min-w-0 rounded-2xl border border-slate-200 bg-white px-2 py-3 text-center shadow-sm"
          >
            <p className="text-base font-black text-slate-950 tabular-nums truncate">
              {loading ? "…" : stat.value}
            </p>
            {!loading && stat.detail && (
              <p className="text-[10px] font-bold text-[#007e78] truncate">{stat.detail}</p>
            )}
            <p className="mt-0.5 text-[10px] font-semibold text-slate-500 leading-tight">{stat.label}</p>
          </div>
        ))}
      </div>

      <Link
        href="/profile/edit"
        className="block rounded-3xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#00b8b0] transition space-y-2"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="text-sm font-black text-slate-950">{t.profile.aboutTitle}</span>
          <span className="flex items-center gap-1 text-[11px] font-bold text-[#007e78]">
            {t.common.edit}
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </span>
        {chips.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 tabular-nums"
              >
                {chip}
              </span>
            ))}
          </span>
        )}
        <span className="block text-[11px] text-slate-500 break-words">
          {t.profile.aliasesLabel}: {profile.board_aliases.join(", ") || "—"}
        </span>
        {profile.injury_notes && (
          <span className="block text-[11px] text-slate-500 break-words">
            {t.profile.injuryLabel}: {profile.injury_notes}
          </span>
        )}
      </Link>
    </div>
  );
}
