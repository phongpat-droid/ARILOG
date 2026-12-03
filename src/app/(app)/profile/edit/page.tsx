"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Check, MapPin, Activity, Target, Award, Flag } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { SubpageHeader } from "@/components/layout/SubpageHeader";
import {
  ATHLETE_SKILL_GROUPS,
  ATHLETE_SKILL_OPTIONS,
} from "@/lib/score-utils";
import type {
  ExperienceLevel,
  Gender,
  TrainingDiscipline,
  TrainingGoal,
} from "@/types/arilog";

const INJURY_CHIPS = ["Knee", "Lower Back", "Shoulder", "Wrist"];

export default function EditProfileSubpage() {
  const router = useRouter();
  const { profile, updateUserProfile } = useAuth();
  const { t, lang } = useI18n();

  const [displayName, setDisplayName] = useState("");
  const [homeGym, setHomeGym] = useState("");
  const [aliases, setAliases] = useState<string[]>([]);
  const [aliasInput, setAliasInput] = useState("");
  const [gender, setGender] = useState<Gender>("prefer_not_to_say");
  const [bodyweight, setBodyweight] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [bodyFatPct, setBodyFatPct] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [experience, setExperience] = useState<ExperienceLevel>("intermediate");
  const [trainingGoal, setTrainingGoal] =
    useState<TrainingGoal>("general_fitness");
  const [trainingDays, setTrainingDays] = useState<number | null>(null);
  const [disciplines, setDisciplines] = useState<TrainingDiscipline[]>([
    "functional_fitness",
    "weightlifting",
  ]);
  const [targetRaceName, setTargetRaceName] = useState("");
  const [targetRaceDate, setTargetRaceDate] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkillInput, setCustomSkillInput] = useState("");
  const [injuryNotes, setInjuryNotes] = useState("");
  const [gymCode, setGymCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setHomeGym(profile.home_gym || "");
    setAliases(profile.board_aliases);
    setGender(profile.gender);
    setBodyweight(profile.bodyweight ? String(profile.bodyweight) : "");
    setHeightCm(profile.height_cm ? String(profile.height_cm) : "");
    setBodyFatPct(profile.body_fat_pct ? String(profile.body_fat_pct) : "");
    setBirthYear(profile.birth_year ? String(profile.birth_year) : "");
    setExperience(profile.experience_level);
    setTrainingGoal(profile.training_goal || "general_fitness");
    setTrainingDays(profile.training_days_per_week ?? null);
    setDisciplines(
      profile.disciplines?.length
        ? profile.disciplines
        : ["functional_fitness", "weightlifting"]
    );
    setTargetRaceName(profile.target_race_name || "");
    setTargetRaceDate(profile.target_race_date || "");
    setSkills(profile.skills || []);
    setInjuryNotes(profile.injury_notes);
    setGymCode(profile.connected_gym_code || "");
  }, [profile]);

  function addAlias() {
    const cleaned = aliasInput.trim();
    if (!cleaned) return;
    if (!aliases.includes(cleaned)) {
      setAliases([...aliases, cleaned]);
    }
    setAliasInput("");
  }

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  function addCustomSkill() {
    const cleaned = customSkillInput.trim();
    if (!cleaned) return;
    if (!skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSkills((prev) => [...prev, cleaned]);
    }
    setCustomSkillInput("");
  }

  function toggleDiscipline(d: TrainingDiscipline) {
    setDisciplines((prev) => {
      if (prev.includes(d)) {
        return prev.length > 1 ? prev.filter((x) => x !== d) : prev;
      }
      return [...prev, d];
    });
  }

  function appendInjuryChip(chip: string) {
    if (injuryNotes.toLowerCase().includes(chip.toLowerCase())) return;
    setInjuryNotes((prev) => (prev.trim() ? `${prev.trim()}, ${chip}` : chip));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const bw = parseFloat(bodyweight);
      const h = parseFloat(heightCm);
      const bf = parseFloat(bodyFatPct);
      const by = parseInt(birthYear, 10);

      const finalAliases = aliasInput.trim()
        ? Array.from(new Set([...aliases, aliasInput.trim()]))
        : aliases;

      const finalSkills = customSkillInput.trim()
        ? Array.from(new Set([...skills, customSkillInput.trim()]))
        : skills;

      await updateUserProfile({
        display_name: displayName.trim() || "Athlete",
        home_gym: homeGym.trim(),
        board_aliases: finalAliases,
        gender,
        bodyweight: Number.isFinite(bw) && bw > 0 ? bw : null,
        height_cm: Number.isFinite(h) && h >= 100 && h <= 250 ? h : null,
        body_fat_pct: Number.isFinite(bf) && bf >= 3 && bf <= 65 ? bf : null,
        birth_year:
          Number.isFinite(by) && by >= 1930 && by <= new Date().getFullYear()
            ? by
            : null,
        experience_level: experience,
        training_goal: trainingGoal,
        training_days_per_week: trainingDays,
        disciplines,
        target_race_name: targetRaceName.trim(),
        target_race_date: targetRaceDate.trim() || null,
        skills: finalSkills,
        injury_notes: injuryNotes.trim(),
        connected_gym_code: gymCode.trim() || null,
      });

      setSavedToast(true);
      setTimeout(() => router.push("/profile"), 650);
    } finally {
      setSaving(false);
    }
  }

  const goalOptions: { value: TrainingGoal; label: string }[] = [
    { value: "strength", label: t.profile.goalStrength },
    { value: "recomp", label: t.profile.goalRecomp },
    { value: "competition", label: t.profile.goalCompetition },
    { value: "endurance", label: t.profile.goalEndurance },
    { value: "gymnastics", label: t.profile.goalGymnastics },
    { value: "general_fitness", label: t.profile.goalGeneral },
  ];

  const disciplineOptions: { value: TrainingDiscipline; label: string }[] = [
    { value: "functional_fitness", label: t.profile.discFunctional },
    { value: "weightlifting", label: t.profile.discWeightlifting },
    { value: "hybrid_race", label: t.profile.discHybridRace },
    { value: "running", label: t.profile.discRunning },
  ];

  return (
    <div className="space-y-4">
      <SubpageHeader title={t.profile.editProfileBtn} fallbackHref="/profile" />

      <form onSubmit={handleSave} className="space-y-4">
        {/* Section 1: Identity & Home Gym */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#007e78]">
            <MapPin className="h-4 w-4 text-[#00b8b0]" />
            Athlete & Home Gym
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t.auth.nameLabel}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Regular / Home Gym */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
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

          {/* Board Aliases */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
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
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={addAlias}
                className="rounded-xl bg-slate-950 px-3.5 text-xs font-black text-[#00b8b0] flex items-center gap-1"
              >
                <Plus className="h-4 w-4" />
                {t.onboarding.addAlias}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {aliases.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#e8fbfa] border border-[#00b8b0]/35 px-3 py-1 text-xs font-bold text-[#007e78]"
                >
                  {a}
                  <button
                    type="button"
                    onClick={() => setAliases(aliases.filter((x) => x !== a))}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Connected Gym Code (optional)
            </label>
            <input
              type="text"
              value={gymCode}
              onChange={(e) => setGymCode(e.target.value.toUpperCase())}
              placeholder="e.g. ARIFIT-BKK"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Section 2: Body Metrics */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#007e78]">
            <Activity className="h-4 w-4 text-[#00b8b0]" />
            {t.profile.bodyMetricsSection}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.onboarding.bodyweightLabel} ({profile?.preferred_unit || "kg"})
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={bodyweight}
                onChange={(e) => setBodyweight(e.target.value)}
                placeholder={profile?.preferred_unit === "lbs" ? "160" : "72"}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.profile.heightLabel}
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="175"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.profile.bodyFatLabel}
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={bodyFatPct}
                onChange={(e) => setBodyFatPct(e.target.value)}
                placeholder="18"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.profile.birthYearLabel}
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="1992"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {t.onboarding.genderLabel}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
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

        {/* Section 3: Training Goal, Experience & Frequency */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#007e78]">
            <Target className="h-4 w-4 text-[#00b8b0]" />
            {t.profile.trainingSection}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t.onboarding.title2}
            </label>
            <select
              value={experience}
              onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            >
              <option value="beginner">{t.onboarding.expBeginnerTitle}</option>
              <option value="intermediate">
                {t.onboarding.expIntermediateTitle}
              </option>
              <option value="advanced">{t.onboarding.expAdvancedTitle}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t.profile.goalLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {goalOptions.map((g) => {
                const active = trainingGoal === g.value;
                return (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setTrainingGoal(g.value)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      active
                        ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t.profile.daysPerWeekLabel}
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                const active = trainingDays === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setTrainingDays(active ? null : d)}
                    className={`rounded-xl border py-2 text-xs font-black tabular-nums transition ${
                      active
                        ? "border-[#00b8b0] bg-[#00b8b0] text-white shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 3B: Disciplines & Next Target Race */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#007e78]">
            <Flag className="h-4 w-4 text-[#00b8b0]" />
            {t.profile.disciplinesSection}
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {t.profile.disciplinesHint}
          </p>
          <div className="flex flex-wrap gap-2">
            {disciplineOptions.map((d) => {
              const active = disciplines.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDiscipline(d.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold flex items-center gap-1.5 transition ${
                    active
                      ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  {d.label}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="text-xs font-black text-slate-800">
              {t.profile.targetRaceSection}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {t.profile.targetRaceNameLabel}
                </label>
                <input
                  type="text"
                  value={targetRaceName}
                  onChange={(e) => setTargetRaceName(e.target.value)}
                  placeholder={t.profile.targetRaceNamePlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {t.profile.targetRaceDateLabel}
                </label>
                <input
                  type="date"
                  value={targetRaceDate}
                  onChange={(e) => setTargetRaceDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Mastered Skills (Categorized + Custom Skill Input) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#007e78]">
              <Award className="h-4 w-4 text-[#00b8b0]" />
              {t.profile.skillsSection}
            </div>
            {skills.length > 0 && (
              <span className="rounded-full bg-[#e8fbfa] border border-[#00b8b0]/30 px-2.5 py-0.5 text-[10px] font-black text-[#007e78] tabular-nums">
                {skills.length}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {t.profile.skillsHint}
          </p>

          <div className="space-y-3.5">
            {ATHLETE_SKILL_GROUPS.map((group) => (
              <div key={group.id} className="space-y-2">
                <div className="text-[11px] font-black text-slate-700">
                  {lang === "th" ? group.labelTh : group.labelEn}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {group.skills.map((skill) => {
                    const active = skills.includes(skill);
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 transition ${
                          active
                            ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {active && <Check className="h-3 w-3 stroke-[3]" />}
                        {skill}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Custom / Legacy Skills */}
          {(() => {
            const presetSet = new Set<string>(ATHLETE_SKILL_OPTIONS);
            const customSkills = skills.filter((s) => !presetSet.has(s));
            return (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                {customSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customSkills.map((cs) => (
                      <span
                        key={cs}
                        className="inline-flex items-center gap-1 rounded-full bg-[#e8fbfa] border border-[#00b8b0]/40 px-2.5 py-1 text-[11px] font-bold text-[#007e78]"
                      >
                        {cs}
                        <button
                          type="button"
                          onClick={() => toggleSkill(cs)}
                          aria-label={`Remove ${cs}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customSkillInput}
                    onChange={(e) => setCustomSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomSkill();
                      }
                    }}
                    placeholder={
                      lang === "th"
                        ? "เพิ่มทักษะอื่นเอง (เช่น Freestanding HSPU, Swim 1500m)"
                        : "Add custom skill (e.g. Freestanding HSPU, Sandbag Clean)"
                    }
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomSkill}
                    className="rounded-xl bg-slate-950 px-3 text-xs font-black text-[#00b8b0] flex items-center gap-1 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t.onboarding.addAlias}
                  </button>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Section 5: Injuries */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <label className="block text-xs font-bold text-slate-700">
            {t.onboarding.title3}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {INJURY_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => appendInjuryChip(chip)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800"
              >
                + {chip}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={injuryNotes}
            onChange={(e) => setInjuryNotes(e.target.value)}
            placeholder={t.onboarding.injuryOtherPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-[#00b8b0] text-white font-black text-sm py-3.5 hover:bg-[#009690] transition shadow-md shadow-[#00b8b0]/25 flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {savedToast ? (
            <>
              <Check className="h-4 w-4" />
              Saved!
            </>
          ) : saving ? (
            t.common.saving
          ) : (
            t.common.save
          )}
        </button>
      </form>
    </div>
  );
}
