"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Plus,
  X,
  ShieldAlert,
  Sparkles,
  Flame,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { detectDefaultUnit, getDeviceTimezone } from "@/lib/locale";
import type { ExperienceLevel, Gender, WeightUnit } from "@/types/arilog";

const INJURY_PRESETS = ["Knee", "Lower Back", "Shoulder", "Wrist"];

export default function OnboardingPage() {
  const router = useRouter();
  const { firebaseUser, profile, loading, updateUserProfile } = useAuth();
  const { t, format } = useI18n();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [aliases, setAliases] = useState<string[]>([]);
  const [aliasInput, setAliasInput] = useState("");
  const [homeGym, setHomeGym] = useState("");
  const [gender, setGender] = useState<Gender>("prefer_not_to_say");
  const [bodyweight, setBodyweight] = useState("");
  const [unit, setUnit] = useState<WeightUnit>("kg");
  const [experience, setExperience] = useState<ExperienceLevel>("intermediate");
  const [selectedInjuries, setSelectedInjuries] = useState<string[]>([]);
  const [extraInjuryNote, setExtraInjuryNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) {
      router.replace("/login");
      return;
    }
    if (profile) {
      if (profile.onboarding_completed) {
        router.replace("/today");
        return;
      }
      setAliases(
        profile.board_aliases.length > 0
          ? profile.board_aliases
          : [profile.display_name.split(/\s+/)[0] || "Athlete"]
      );
      setUnit(profile.preferred_unit || detectDefaultUnit());
      setGender(profile.gender || "prefer_not_to_say");
      setExperience(profile.experience_level || "intermediate");
    }
  }, [loading, firebaseUser, profile, router]);

  function addAlias() {
    const cleaned = aliasInput.trim();
    if (!cleaned) return;
    if (!aliases.includes(cleaned)) {
      setAliases([...aliases, cleaned]);
    }
    setAliasInput("");
  }

  function removeAlias(target: string) {
    setAliases(aliases.filter((a) => a !== target));
  }

  function toggleInjury(area: string) {
    setSelectedInjuries((prev) =>
      prev.includes(area) ? prev.filter((x) => x !== area) : [...prev, area]
    );
  }

  async function finishOnboarding() {
    setSaving(true);
    try {
      const combinedNotes = [...selectedInjuries, extraInjuryNote.trim()]
        .filter(Boolean)
        .join(", ");

      const finalAliases = aliasInput.trim()
        ? Array.from(new Set([...aliases, aliasInput.trim()]))
        : aliases;

      const bwNum = parseFloat(bodyweight);

      await updateUserProfile({
        board_aliases:
          finalAliases.length > 0
            ? finalAliases
            : [profile?.display_name || "Athlete"],
        home_gym: homeGym.trim(),
        gender,
        bodyweight: Number.isFinite(bwNum) && bwNum > 0 ? bwNum : null,
        preferred_unit: unit,
        timezone: getDeviceTimezone(),
        experience_level: experience,
        injury_notes: combinedNotes,
        onboarding_completed: true,
      });

      router.replace("/today");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#e2ecef] text-slate-900 flex flex-col justify-between">
      <div>
        {/* ARIFIT Dark Top Banner */}
        <div className="bg-[#0b1215] text-white px-5 pt-5 pb-10 rounded-b-3xl shadow-md">
          <div className="max-w-md mx-auto">
            <div className="flex items-center justify-between mb-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((step - 1) as 1 | 2 | 3)}
                  className="h-9 flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-white hover:border-[#14c5bd]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t.common.back}
                </button>
              ) : (
                <span className="text-base font-black tracking-tight">
                  <span className="text-[#14c5bd]">ARI</span>
                  <span className="text-white">LOG</span>
                  <span className="text-slate-400 font-bold text-xs ml-1.5">
                    SETUP
                  </span>
                </span>
              )}
              <span className="text-xs font-bold text-slate-300 tabular-nums">
                {format(t.onboarding.stepOf, { step })}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-2 rounded-full transition-all ${
                    idx <= step ? "bg-[#14c5bd]" : "bg-slate-700"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-md mx-auto px-4 -mt-5">
          <div className="rounded-3xl border border-slate-300/90 bg-white p-5 shadow-xl shadow-slate-900/10">
          {/* Step 1: Aliases, Gender, Bodyweight, Unit */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-950">
                  {t.onboarding.title1}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {t.onboarding.subtitle1}
                </p>
              </div>

              {/* Aliases */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {t.onboarding.aliasLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addAlias();
                      }
                    }}
                    placeholder={t.onboarding.aliasPlaceholder}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addAlias}
                    className="rounded-xl bg-slate-950 hover:bg-slate-800 px-3.5 text-xs font-extrabold text-[#00b8b0] flex items-center gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    {t.onboarding.addAlias}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {aliases.map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#e8fbfa] border border-[#00b8b0]/35 px-3 py-1 text-xs font-bold text-[#007e78]"
                    >
                      {a}
                      <button
                        type="button"
                        onClick={() => removeAlias(a)}
                        className="hover:text-slate-950"
                        aria-label={`Remove ${a}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Regular / Home Gym */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t.onboarding.homeGymLabel}
                </label>
                <input
                  type="text"
                  value={homeGym}
                  onChange={(e) => setHomeGym(e.target.value)}
                  placeholder={t.onboarding.homeGymPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {t.onboarding.homeGymHint}
                </p>
              </div>

              {/* Unit Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {t.onboarding.unitLabel}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(["kg", "lbs"] as WeightUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`rounded-xl py-3 text-sm font-black uppercase border-2 transition ${
                        unit === u
                          ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                          : "border-slate-200 bg-slate-50 text-slate-500"
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bodyweight + Gender */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t.onboarding.bodyweightLabel} ({unit})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={bodyweight}
                    onChange={(e) => setBodyweight(e.target.value)}
                    placeholder={unit === "kg" ? "72" : "160"}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t.onboarding.genderLabel}
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  >
                    <option value="male">{t.onboarding.genderMale}</option>
                    <option value="female">{t.onboarding.genderFemale}</option>
                    <option value="other">{t.onboarding.genderOther}</option>
                    <option value="prefer_not_to_say">
                      {t.onboarding.genderPreferNot}
                    </option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Experience Level */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-950">
                  {t.onboarding.title2}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {t.onboarding.subtitle2}
                </p>
              </div>

              <div className="space-y-2.5">
                {(
                  [
                    {
                      id: "beginner",
                      title: t.onboarding.expBeginnerTitle,
                      desc: t.onboarding.expBeginnerDesc,
                    },
                    {
                      id: "intermediate",
                      title: t.onboarding.expIntermediateTitle,
                      desc: t.onboarding.expIntermediateDesc,
                    },
                    {
                      id: "advanced",
                      title: t.onboarding.expAdvancedTitle,
                      desc: t.onboarding.expAdvancedDesc,
                    },
                  ] as { id: ExperienceLevel; title: string; desc: string }[]
                ).map((item) => {
                  const active = experience === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setExperience(item.id)}
                      className={`w-full text-left rounded-2xl border-2 p-4 transition flex items-start justify-between gap-3 ${
                        active
                          ? "border-[#00b8b0] bg-[#e8fbfa]"
                          : "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                      }`}
                    >
                      <div>
                        <div className="font-extrabold text-sm text-slate-950 flex items-center gap-2">
                          <Flame
                            className={`h-4 w-4 ${
                              active ? "text-[#00b8b0]" : "text-slate-400"
                            }`}
                          />
                          {item.title}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {item.desc}
                        </p>
                      </div>
                      <div
                        className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          active
                            ? "bg-[#00b8b0] text-white"
                            : "border-2 border-slate-300 bg-white"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3: Injuries */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-950">
                  {t.onboarding.title3}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {t.onboarding.subtitle3}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {INJURY_PRESETS.map((area) => {
                  const active = selectedInjuries.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleInjury(area)}
                      className={`rounded-2xl border-2 py-4 px-3 text-sm font-bold flex items-center justify-center gap-2 transition ${
                        active
                          ? "border-amber-500 bg-amber-50 text-amber-800"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <ShieldAlert className="h-4 w-4" />
                      {area}
                    </button>
                  );
                })}
              </div>

              <div>
                <textarea
                  rows={3}
                  value={extraInjuryNote}
                  onChange={(e) => setExtraInjuryNote(e.target.value)}
                  placeholder={t.onboarding.injuryOtherPlaceholder}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="w-full max-w-md mx-auto px-4 pt-5 pb-6 safe-bottom">
        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((step + 1) as 1 | 2 | 3)}
            className="w-full h-12 rounded-xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30"
          >
            {t.common.continue}
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={finishOnboarding}
            className="w-full h-12 rounded-xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {saving
              ? t.common.saving
              : format(t.onboarding.finishCta, {
                  // The trial was set when the account was made, so count what is left of it.
                  days: Math.max(
                    1,
                    Math.ceil(
                      (new Date(profile?.trial_ends_at ?? 0).getTime() - Date.now()) / 86_400_000
                    ) || 1
                  ),
                })}
          </button>
        )}
      </div>
    </main>
  );
}
