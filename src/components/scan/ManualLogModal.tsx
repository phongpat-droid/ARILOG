"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Trophy,
  Share2,
  Plus,
  Trash2,
  MapPin,
  Dumbbell,
  Flame,
  Activity,
  Flag,
  Footprints,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { useI18n } from "@/contexts/I18nContext";
import { ScoreInputFields } from "@/components/scan/ScoreInputFields";
import { RaceBuilderFields } from "@/components/scan/RaceBuilderFields";
import { RunLogFields } from "@/components/scan/RunLogFields";
import { getLocalDateString } from "@/lib/locale";
import { isNewPersonalRecord } from "@/lib/fitness-math";
import { buildInitialSplits, RACE_PRESETS } from "@/lib/race-presets";
import {
  COMMON_BENCHMARK_WODS,
  COMMON_CARDIO_GYM_MOVEMENTS,
  COMMON_STRENGTH_MOVEMENTS,
  getPartLabel,
} from "@/lib/score-utils";
import type {
  AthWorkout,
  Gender,
  PartType,
  RaceDetails,
  RunDetails,
  ScoreKind,
  WeightUnit,
  WorkoutLevel,
} from "@/types/arilog";

export type ManualLogTab = "strength" | "wod" | "race" | "run" | "cardio_gym";

interface ManualLogModalProps {
  open: boolean;
  onClose: () => void;
  onShareCard: (workout: AthWorkout) => void;
  initialMode?: ManualLogTab;
  initialMovement?: string;
}

interface ManualPartDraft {
  _key: string;
  tab: ManualLogTab;
  part_type: PartType;
  wod_title: string;
  movement: string;
  scoreKind: ScoreKind;
  score_display: string;
  score_numeric: number;
  reps: number | null;
  unit: WeightUnit;
  level: WorkoutLevel;
  notes: string;
  race_details: RaceDetails | null;
  run_details: RunDetails | null;
}

function createDefaultRaceDetails(gender: Gender): RaceDetails {
  const cfg = RACE_PRESETS.hybrid_8;
  const splits = buildInitialSplits("hybrid_8", "Open", gender);
  return {
    preset: "hybrid_8",
    sub_format: cfg.subFormats[0].label,
    division: "Open",
    is_competition: false,
    run_between_m: 1000,
    total_stations: splits.length,
    splits,
  };
}

function createDefaultRunDetails(): RunDetails {
  return {
    run_type: "easy",
    distance_km: 0,
    duration_sec: 0,
    pace_per_km: "",
    avg_hr: null,
    elevation_m: null,
    rpe: null,
    race_name: "",
  };
}

function createPartDraft(
  tab: ManualLogTab,
  unit: WeightUnit,
  gender: Gender,
  initialMovement = ""
): ManualPartDraft {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (tab === "strength") {
    return {
      _key: key,
      tab: "strength",
      part_type: "weightlifting",
      wod_title: "",
      movement: initialMovement,
      scoreKind: "weight",
      score_display: "",
      score_numeric: 0,
      reps: 1,
      unit,
      level: "Rx",
      notes: "",
      race_details: null,
      run_details: null,
    };
  }
  if (tab === "race") {
    const rd = createDefaultRaceDetails(gender);
    return {
      _key: key,
      tab: "race",
      part_type: "hybrid_race",
      wod_title: `${RACE_PRESETS.hybrid_8.nameEn} Sim`,
      movement: `${RACE_PRESETS.hybrid_8.nameEn} (${rd.splits.length} stations + 1000m runs)`,
      scoreKind: "time",
      score_display: "",
      score_numeric: 0,
      reps: null,
      unit,
      level: "Rx",
      notes: "",
      race_details: rd,
      run_details: null,
    };
  }
  if (tab === "run") {
    return {
      _key: key,
      tab: "run",
      part_type: "running",
      wod_title: "",
      movement: "Run",
      scoreKind: "time",
      score_display: "",
      score_numeric: 0,
      reps: null,
      unit,
      level: "Rx",
      notes: "",
      race_details: null,
      run_details: createDefaultRunDetails(),
    };
  }
  if (tab === "cardio_gym") {
    return {
      _key: key,
      tab: "cardio_gym",
      part_type: "cardio",
      wod_title: "",
      movement: initialMovement,
      scoreKind: "time",
      score_display: "",
      score_numeric: 0,
      reps: null,
      unit,
      level: "Rx",
      notes: "",
      race_details: null,
      run_details: null,
    };
  }
  return {
    _key: key,
    tab: "wod",
    part_type: "metcon",
    wod_title: "",
    movement: initialMovement,
    scoreKind: "time",
    score_display: "",
    score_numeric: 0,
    reps: null,
    unit,
    level: "Rx",
    notes: "",
    race_details: null,
    run_details: null,
  };
}

export function ManualLogModal({
  open,
  onClose,
  onShareCard,
  initialMode = "strength",
  initialMovement = "",
}: ManualLogModalProps) {
  const { profile } = useAuth();
  const { workouts, addWorkout } = useWorkouts();
  const { t, format } = useI18n();

  const defaultUnit: WeightUnit = profile?.preferred_unit || "kg";
  const gender: Gender = profile?.gender || "prefer_not_to_say";

  const [date, setDate] = useState(() =>
    getLocalDateString(new Date(), profile?.timezone)
  );
  const [gymName, setGymName] = useState(profile?.home_gym || "");
  const [parts, setParts] = useState<ManualPartDraft[]>(() => [
    createPartDraft(initialMode, defaultUnit, gender, initialMovement),
  ]);
  const [saving, setSaving] = useState(false);
  const [savedWorkouts, setSavedWorkouts] = useState<AthWorkout[]>([]);
  const [error, setError] = useState<string | null>(null);

  const recentGyms = useMemo(() => {
    const set = new Set<string>();
    if (profile?.home_gym?.trim()) set.add(profile.home_gym.trim());
    for (const w of workouts) {
      if (w.gym_name?.trim()) set.add(w.gym_name.trim());
    }
    return Array.from(set);
  }, [workouts, profile?.home_gym]);

  useEffect(() => {
    if (!open) return;
    setDate(getLocalDateString(new Date(), profile?.timezone));
    setGymName(profile?.home_gym || "");
    setParts([createPartDraft(initialMode, defaultUnit, gender, initialMovement)]);
    setSavedWorkouts([]);
    setError(null);
  }, [
    open,
    initialMode,
    initialMovement,
    profile?.home_gym,
    profile?.timezone,
    defaultUnit,
    gender,
  ]);

  if (!open) return null;

  function resetAndClose() {
    setSavedWorkouts([]);
    setError(null);
    onClose();
  }

  function updatePart(idx: number, patch: Partial<ManualPartDraft>) {
    setParts((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  function switchPartTab(idx: number, nextTab: ManualLogTab) {
    setParts((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (nextTab === "strength") {
          return {
            ...item,
            tab: "strength",
            part_type: "weightlifting",
            scoreKind: "weight",
            reps: item.reps && item.reps > 0 ? item.reps : 1,
            race_details: null,
            run_details: null,
          };
        }
        if (nextTab === "race") {
          const rd = item.race_details || createDefaultRaceDetails(gender);
          return {
            ...item,
            tab: "race",
            part_type: "hybrid_race",
            wod_title: item.wod_title || `${RACE_PRESETS[rd.preset].nameEn} Sim`,
            movement: `${RACE_PRESETS[rd.preset].nameEn} (${rd.splits.length} stations)`,
            scoreKind: "time",
            race_details: rd,
            run_details: null,
          };
        }
        if (nextTab === "run") {
          return {
            ...item,
            tab: "run",
            part_type: "running",
            movement: "Run",
            scoreKind: "time",
            race_details: null,
            run_details: item.run_details || createDefaultRunDetails(),
          };
        }
        if (nextTab === "wod") {
          return {
            ...item,
            tab: "wod",
            part_type: "metcon",
            scoreKind: item.scoreKind === "weight" ? "time" : item.scoreKind,
            race_details: null,
            run_details: null,
          };
        }
        return {
          ...item,
          tab: "cardio_gym",
          part_type:
            item.part_type === "gymnastics" ? "gymnastics" : "cardio",
          scoreKind: item.scoreKind === "weight" ? "time" : item.scoreKind,
          race_details: null,
          run_details: null,
        };
      })
    );
  }

  function addAnotherPart() {
    const lastTab = parts[parts.length - 1]?.tab;
    const nextTab: ManualLogTab =
      lastTab === "strength"
        ? "wod"
        : lastTab === "wod"
        ? "run"
        : "cardio_gym";
    setParts((prev) => [...prev, createPartDraft(nextTab, defaultUnit, gender)]);
  }

  function removePart(idx: number) {
    setParts((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const prefix = parts.length > 1 ? `${getPartLabel(i)}: ` : "";

      if (p.tab === "run") {
        if (!p.run_details || (p.run_details.distance_km <= 0 && p.run_details.duration_sec <= 0)) {
          setError(`${prefix}Please enter run distance or duration.`);
          return;
        }
      } else if (p.tab === "race") {
        const hasSplitScore = p.race_details?.splits.some((s) => s.time_display.trim());
        if (p.score_numeric <= 0 && !hasSplitScore) {
          setError(`${prefix}Please enter total finish time or at least one station/event split.`);
          return;
        }
      } else {
        if (!p.movement.trim() && !p.wod_title.trim()) {
          setError(`${prefix}Please enter a movement or WOD title.`);
          return;
        }
        if (!p.score_numeric || p.score_numeric <= 0) {
          setError(`${prefix}Please enter a valid score.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const sessionDate = date || getLocalDateString(new Date(), profile?.timezone);
      const finalGym = (gymName || profile?.home_gym || "").trim();
      const createdList: AthWorkout[] = [];
      let runningHistory = [...workouts];

      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const partPrefix = parts.length > 1 ? `${getPartLabel(i)}: ` : "";
        const titleBase =
          p.wod_title.trim() ||
          p.movement.trim() ||
          (p.tab === "strength"
            ? "Strength PR"
            : p.tab === "race"
            ? "Hybrid Race Sim"
            : p.tab === "run"
            ? "Run"
            : "Solo WOD");
        const movementName = p.movement.trim() || titleBase;

        const candidate = {
          date: sessionDate,
          gym_name: finalGym,
          wod_title: `${partPrefix}${titleBase}`,
          part_type: p.part_type,
          movement: movementName,
          score_display:
            p.score_display.trim() ||
            (p.part_type === "weightlifting"
              ? `${p.score_numeric} ${p.unit}`
              : String(p.score_numeric)),
          score_numeric: p.score_numeric,
          reps: p.reps,
          unit: p.unit,
          level: p.level,
          notes: p.notes.trim(),
          race_details: p.tab === "race" ? p.race_details : null,
          run_details: p.tab === "run" ? p.run_details : null,
        };

        const pr = isNewPersonalRecord(candidate, runningHistory);
        const created = await addWorkout({ ...candidate, is_pr: pr });
        createdList.push(created);
        runningHistory = [created, ...runningHistory];
      }

      setSavedWorkouts(createdList);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-black text-slate-950">
            {t.manual.title}
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={t.common.close}
            className="h-8 w-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {savedWorkouts.length > 0 ? (
          <div className="py-2 space-y-4">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[#007e78] font-black text-base">
                <CheckCircle2 className="h-5 w-5 text-[#00b8b0]" />
                {t.today.savedSuccess}
              </div>
            </div>

            <div className="space-y-2">
              {savedWorkouts.map((w) => (
                <div
                  key={w.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {w.is_pr && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 text-slate-950 px-2 py-0.5 text-[10px] font-black">
                          <Trophy className="h-3 w-3" />
                          {t.common.newPr}
                        </span>
                      )}
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        {w.part_type.replace("_", " ")} • {w.level}
                      </span>
                    </div>
                    <div className="text-sm font-black text-slate-950 truncate mt-0.5">
                      {w.wod_title}
                    </div>
                    <div className="text-base font-black text-[#009690] tabular-nums">
                      {w.score_display}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetAndClose();
                      onShareCard(w);
                    }}
                    className="rounded-xl bg-[#00b8b0] text-white font-black text-xs px-3 py-2.5 flex items-center gap-1.5 shrink-0 shadow-sm"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    {t.today.shareFlexCard}
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={resetAndClose}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-bold text-xs py-3"
            >
              {t.common.done}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {error}
              </div>
            )}

            {/* Shared Session Date & Gym/Location */}
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  {t.manual.date}
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-[10px] font-bold text-slate-600 mb-1">
                  <MapPin className="h-3 w-3 text-[#009690]" />
                  {t.manual.gymName}
                </label>
                <input
                  type="text"
                  list="manual-log-gyms"
                  value={gymName}
                  onChange={(e) => setGymName(e.target.value)}
                  placeholder={profile?.home_gym || t.manual.gymPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:outline-none"
                />
                <datalist id="manual-log-gyms">
                  {recentGyms.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Parts List (supports 1 to 4+ parts in a single session) */}
            <div className="space-y-3">
              {parts.map((part, idx) => (
                <div
                  key={part._key}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-3"
                >
                  {parts.length > 1 && (
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-[#0b1215] text-[#14c5bd] px-2.5 py-0.5 text-[10px] font-black">
                        {getPartLabel(idx)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removePart(idx)}
                        aria-label="Remove part"
                        className="h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 text-slate-400 hover:border-red-300 hover:text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* 5-Tab Mode Selector per Part */}
                  <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
                    {(
                      [
                        { id: "strength", label: t.manual.tabStrength, icon: Dumbbell },
                        { id: "wod", label: t.manual.tabWod, icon: Flame },
                        { id: "race", label: t.manual.tabRace, icon: Flag },
                        { id: "run", label: t.manual.tabRun, icon: Footprints },
                        { id: "cardio_gym", label: t.manual.tabCardioGym, icon: Activity },
                      ] as const
                    ).map((tabItem) => {
                      const Icon = tabItem.icon;
                      const active = part.tab === tabItem.id;
                      return (
                        <button
                          key={tabItem.id}
                          type="button"
                          onClick={() => switchPartTab(idx, tabItem.id)}
                          className={`rounded-lg py-2 px-2.5 text-[11px] font-black flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition ${
                            active
                              ? "bg-[#0b1215] text-[#14c5bd] shadow-xs"
                              : "text-slate-600 hover:text-slate-950"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{tabItem.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: STRENGTH / PR */}
                  {part.tab === "strength" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t.manual.movement}
                        </label>
                        <input
                          type="text"
                          value={part.movement}
                          onChange={(e) =>
                            updatePart(idx, { movement: e.target.value })
                          }
                          placeholder="Back Squat, Front Squat, Clean & Jerk..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {COMMON_STRENGTH_MOVEMENTS.slice(0, 8).map((mov) => (
                            <button
                              key={mov}
                              type="button"
                              onClick={() => updatePart(idx, { movement: mov })}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold border transition ${
                                part.movement.toLowerCase() === mov.toLowerCase()
                                  ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                                  : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                              }`}
                            >
                              {mov}
                            </button>
                          ))}
                        </div>
                      </div>

                      <ScoreInputFields
                        scoreKind="weight"
                        onScoreKindChange={() => {}}
                        allowedKinds={["weight"]}
                        scoreDisplay={part.score_display}
                        scoreNumeric={part.score_numeric}
                        reps={part.reps}
                        unit={part.unit}
                        onChange={(payload) => updatePart(idx, payload)}
                      />

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t.manual.wodTitle} (optional)
                        </label>
                        <input
                          type="text"
                          value={part.wod_title}
                          onChange={(e) =>
                            updatePart(idx, { wod_title: e.target.value })
                          }
                          placeholder="e.g. Heavy 1RM Test / 5x3 Strength"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* TAB 2: WOD / METCON */}
                  {part.tab === "wod" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t.manual.wodTitle}
                        </label>
                        <input
                          type="text"
                          value={part.wod_title}
                          onChange={(e) =>
                            updatePart(idx, { wod_title: e.target.value })
                          }
                          placeholder="Fran, Murph, AMRAP 15..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {COMMON_BENCHMARK_WODS.slice(0, 7).map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => updatePart(idx, { wod_title: b })}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold border transition ${
                                part.wod_title.toLowerCase() === b.toLowerCase()
                                  ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                                  : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t.manual.movement}
                        </label>
                        <input
                          type="text"
                          value={part.movement}
                          onChange={(e) =>
                            updatePart(idx, { movement: e.target.value })
                          }
                          placeholder="Thruster & Pull-up, Wall Ball & Row..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <ScoreInputFields
                        scoreKind={part.scoreKind}
                        onScoreKindChange={(k) =>
                          updatePart(idx, { scoreKind: k })
                        }
                        allowedKinds={["time", "amrap", "reps", "weight"]}
                        scoreDisplay={part.score_display}
                        scoreNumeric={part.score_numeric}
                        reps={part.reps}
                        unit={part.unit}
                        onChange={(payload) => updatePart(idx, payload)}
                      />
                    </div>
                  )}

                  {/* TAB 3: HYBRID RACE / SIM / THROWDOWN */}
                  {part.tab === "race" && part.race_details && (
                    <RaceBuilderFields
                      gender={gender}
                      wodTitle={part.wod_title}
                      scoreNumeric={part.score_numeric}
                      raceDetails={part.race_details}
                      onChange={(patch) => updatePart(idx, patch)}
                    />
                  )}

                  {/* TAB 4: RUNNING & ROAD RACE */}
                  {part.tab === "run" && part.run_details && (
                    <RunLogFields
                      runDetails={part.run_details}
                      onChange={(patch) => updatePart(idx, patch)}
                    />
                  )}

                  {/* TAB 5: GYMNASTICS / CARDIO ERG */}
                  {part.tab === "cardio_gym" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-1.5">
                        {(["cardio", "gymnastics"] as const).map((pt) => (
                          <button
                            key={pt}
                            type="button"
                            onClick={() =>
                              updatePart(idx, {
                                part_type: pt,
                                scoreKind: pt === "gymnastics" ? "reps" : "time",
                              })
                            }
                            className={`rounded-xl py-1.5 text-xs font-black border transition ${
                              part.part_type === pt
                                ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                                : "border-slate-200 bg-slate-50 text-slate-500"
                            }`}
                          >
                            {pt === "cardio"
                              ? t.manual.partCardio
                              : t.manual.partGymnastics}
                          </button>
                        ))}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t.manual.movement}
                        </label>
                        <input
                          type="text"
                          value={part.movement}
                          onChange={(e) =>
                            updatePart(idx, { movement: e.target.value })
                          }
                          placeholder="2K Row, 1K Indoor Ski, Max Pull-ups..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {COMMON_CARDIO_GYM_MOVEMENTS.slice(0, 8).map((mov) => (
                            <button
                              key={mov}
                              type="button"
                              onClick={() => updatePart(idx, { movement: mov })}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold border transition ${
                                part.movement.toLowerCase() === mov.toLowerCase()
                                  ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                                  : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                              }`}
                            >
                              {mov}
                            </button>
                          ))}
                        </div>
                      </div>

                      <ScoreInputFields
                        scoreKind={part.scoreKind}
                        onScoreKindChange={(k) =>
                          updatePart(idx, { scoreKind: k })
                        }
                        allowedKinds={["time", "reps", "distance"]}
                        scoreDisplay={part.score_display}
                        scoreNumeric={part.score_numeric}
                        reps={part.reps}
                        unit={part.unit}
                        onChange={(payload) => updatePart(idx, payload)}
                      />
                    </div>
                  )}

                  {/* Level & Notes */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        {t.manual.level}
                      </label>
                      <div className="grid grid-cols-3 gap-1">
                        {(["Rx", "Scaled", "Rx+"] as WorkoutLevel[]).map(
                          (lv) => (
                            <button
                              key={lv}
                              type="button"
                              onClick={() => updatePart(idx, { level: lv })}
                              className={`rounded-lg py-1.5 text-[11px] font-black border transition ${
                                part.level === lv
                                  ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                                  : "border-slate-200 bg-slate-50 text-slate-500"
                              }`}
                            >
                              {lv}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        {t.manual.notes}
                      </label>
                      <input
                        type="text"
                        value={part.notes}
                        onChange={(e) =>
                          updatePart(idx, { notes: e.target.value })
                        }
                        placeholder="Felt solid, splits, pacing..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Another Part Button */}
            <button
              type="button"
              onClick={addAnotherPart}
              className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-[#00b8b0] hover:bg-[#e8fbfa]/50 py-2.5 text-xs font-extrabold text-slate-600 hover:text-[#007e78] transition flex items-center justify-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              {t.manual.addAnotherPart.replace(/^\+\s*/, "")}
            </button>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-2xl bg-[#00b8b0] text-white font-black text-sm py-3.5 hover:bg-[#009690] transition shadow-md shadow-[#00b8b0]/25 disabled:opacity-50"
            >
              {saving
                ? t.common.saving
                : parts.length > 1
                ? format(t.today.saveAllParts, { count: parts.length })
                : t.today.saveWorkout}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
