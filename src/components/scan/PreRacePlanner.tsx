"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Flag,
  Flame,
  Footprints,
  Gauge,
  Ghost,
  Mountain,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { hasProAccess } from "@/lib/access-control";
import { formatDisplayDate } from "@/lib/locale";
import {
  RACE_PRESETS,
  RUN_DISTANCE_PRESETS,
  TRAIL_DISTANCE_PRESETS,
  calculateEffortKm,
  resolveStationTarget,
} from "@/lib/race-presets";
import type {
  Gender,
  RaceGamePlan,
  RacePresetId,
  RunSurface,
  RunType,
  TrailTerrain,
} from "@/types/arilog";

interface PreRacePlannerProps {
  onRequirePaywall: (reason?: string) => void;
  initialPlan?: RaceGamePlan;
  onPlanReady?: (plan: RaceGamePlan) => void;
}

interface PlannerStation {
  name: string;
  target: string;
}

const PRESET_ORDER: RacePresetId[] = [
  "hybrid_8",
  "ten_zone",
  "functional_throwdown",
  "custom_race",
];

function buildStationsForPreset(
  presetId: RacePresetId,
  division: string,
  gender: Gender,
  limit?: number
): PlannerStation[] {
  const cfg = RACE_PRESETS[presetId];
  const src = limit ? cfg.stations.slice(0, limit) : cfg.stations;
  return src.map((s) => ({
    name: s.name,
    target: resolveStationTarget(s, division, gender),
  }));
}

export function PreRacePlanner({ onRequirePaywall, initialPlan, onPlanReady }: PreRacePlannerProps) {
  const { profile, getIdToken } = useAuth();
  const { t, lang, format } = useI18n();

  const gender: Gender = profile?.gender || "prefer_not_to_say";

  const [planKind, setPlanKind] = useState<"hybrid_race" | "running">(
    "hybrid_race"
  );
  const [presetId, setPresetId] = useState<RacePresetId>("hybrid_8");
  const [isCompetition, setIsCompetition] = useState(true);
  const [division, setDivision] = useState("Open");
  const [subFormat, setSubFormat] = useState(
    RACE_PRESETS.hybrid_8.subFormats[0].label
  );
  const [runBetweenM, setRunBetweenM] = useState(1000);
  const [stations, setStations] = useState<PlannerStation[]>(() =>
    buildStationsForPreset("hybrid_8", "Open", gender)
  );

  // Running fields (Road & Trail)
  const [runSurface, setRunSurface] = useState<RunSurface>("road");
  const [runType, setRunType] = useState<RunType>("race");
  const [distanceKm, setDistanceKm] = useState("10");
  const [elevationGainM, setElevationGainM] = useState("1200");
  const [trailTerrain, setTrailTerrain] = useState<TrailTerrain>("moderate");
  const [usesPoles, setUsesPoles] = useState(false);
  const [cutoffTime, setCutoffTime] = useState("");

  // Shared fields
  const [targetTime, setTargetTime] = useState("");
  const [extraNotes, setExtraNotes] = useState("");

  const [generating, setGenerating] = useState(false);
  const [racePlan, setRacePlan] = useState<RaceGamePlan | null>(initialPlan ?? null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preset = RACE_PRESETS[presetId];

  function handlePresetChange(nextId: RacePresetId) {
    const cfg = RACE_PRESETS[nextId];
    const nextDiv = cfg.divisions[0] || "Open";
    const nextSub = cfg.subFormats[0];
    setPresetId(nextId);
    setDivision(nextDiv);
    setSubFormat(nextSub?.label || "");
    setRunBetweenM(nextSub?.runBetweenM ?? 0);
    setStations(buildStationsForPreset(nextId, nextDiv, gender));
  }

  function handleDivisionChange(nextDiv: string) {
    setDivision(nextDiv);
    setStations((prev) =>
      prev.map((st) => {
        const tpl = preset.stations.find((s) => s.name === st.name);
        return {
          ...st,
          target: tpl ? resolveStationTarget(tpl, nextDiv, gender) : st.target,
        };
      })
    );
  }

  function handleSubFormatChange(subId: string) {
    const sf = preset.subFormats.find((f) => f.id === subId);
    if (!sf) return;
    setSubFormat(sf.label);
    setRunBetweenM(sf.runBetweenM);
    if (presetId === "hybrid_8") {
      if (sf.id === "full_8") {
        setStations(buildStationsForPreset("hybrid_8", division, gender, 8));
      } else if (sf.id === "half_4") {
        setStations(buildStationsForPreset("hybrid_8", division, gender, 4));
      }
    } else if (presetId === "ten_zone" && sf.id !== "partial") {
      setStations(buildStationsForPreset("ten_zone", division, gender, 10));
    }
  }

  function toggleStation(stationName: string) {
    setStations((prev) => {
      const exists = prev.some((s) => s.name === stationName);
      if (exists) {
        if (prev.length <= 1) return prev;
        return prev.filter((s) => s.name !== stationName);
      }
      const tpl = preset.stations.find((s) => s.name === stationName);
      const added: PlannerStation = {
        name: stationName,
        target: tpl ? resolveStationTarget(tpl, division, gender) : "",
      };
      const orderIdx = new Map(preset.stations.map((s, i) => [s.name, i]));
      return [...prev, added].sort(
        (a, b) => (orderIdx.get(a.name) ?? 99) - (orderIdx.get(b.name) ?? 99)
      );
    });
  }

  function updateStationRow(idx: number, patch: Partial<PlannerStation>) {
    setStations((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  }

  function addStationRow() {
    setStations((prev) => [
      ...prev,
      {
        name:
          presetId === "functional_throwdown"
            ? `Event ${prev.length + 1}`
            : `Station ${prev.length + 1}`,
        target: "",
      },
    ]);
  }

  function removeStationRow(idx: number) {
    setStations((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (profile && !hasProAccess(profile)) {
      onRequirePaywall();
      return;
    }

    if (planKind === "running") {
      const km = parseFloat(distanceKm);
      if (!Number.isFinite(km) || km <= 0) {
        setError(
          lang === "th"
            ? "กรุณาระบุระยะทางวิ่ง (กม.)"
            : "Please enter a valid run distance (km)."
        );
        return;
      }
    }

    setError(null);
    setGenerating(true);

    try {
      const token = await getIdToken();
      const raceRequest =
        planKind === "hybrid_race"
          ? {
              planKind: "hybrid_race" as const,
              preset: presetId,
              division,
              subFormat,
              isCompetition,
              runBetweenM,
              stations: stations.filter((s) => s.name.trim()),
              eventTitle: `${preset.nameEn}${isCompetition ? "" : " Sim"}`,
              targetTime: targetTime.trim(),
              extraNotes: extraNotes.trim(),
            }
          : {
              planKind: "running" as const,
              surface: runSurface,
              runType,
              distanceKm: parseFloat(distanceKm) || 5,
              elevationGainM:
                runSurface === "trail"
                  ? parseInt(elevationGainM, 10) || 0
                  : null,
              terrain: runSurface === "trail" ? trailTerrain : null,
              usesPoles: runSurface === "trail" ? usesPoles : null,
              cutoffTime:
                runSurface === "trail" && cutoffTime.trim()
                  ? cutoffTime.trim()
                  : null,
              eventTitle: `${distanceKm}K ${
                runSurface === "trail"
                  ? "Trail Race"
                  : runType === "race"
                  ? "Road Race"
                  : runType
              }`,
              targetTime: targetTime.trim(),
              extraNotes: extraNotes.trim(),
            };

      const res = await fetch("/api/ai/pre-wod", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: "race_plan",
          raceRequest,
          lang,
        }),
      });

      const data = await res.json();
      if (res.status === 402 || data.code === "PAYWALL_REQUIRED") {
        onRequirePaywall(data.error);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || t.common.errorGeneric);
      }

      setRacePlan(data.racePlan as RaceGamePlan);
      onPlanReady?.(data.racePlan as RaceGamePlan);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopyPacingSheet() {
    if (!racePlan) return;
    const lines = [
      `🏁 ${racePlan.title} (${racePlan.subtitle})`,
      `⏱ ${t.today.racePlanEstFinish}: ${racePlan.estimated_finish_time}`,
      `🎯 ${racePlan.headline_strategy}`,
      `🏃 ${racePlan.run_or_engine_pacing}`,
      "",
      ...racePlan.station_plans.map(
        (s) => `• ${s.station} [${s.target_pace_or_time}] — ${s.strategy}`
      ),
      "",
      racePlan.bottleneck_warning ? `⚠️ ${racePlan.bottleneck_warning}` : "",
      `💧 ${racePlan.fatigue_and_fueling}`,
      "— Planned via ARILOG",
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  const runTypeOptions: { id: RunType; label: string }[] = [
    { id: "race", label: t.manual.runRace },
    { id: "tempo", label: t.manual.runTempo },
    { id: "interval", label: t.manual.runInterval },
    { id: "long_run", label: t.manual.runLong },
    { id: "compromised", label: t.manual.runCompromised },
  ];

  // RESULT VIEW: Scannable 10-Second Pacing Sheet
  if (racePlan) {
    return (
      <div className="space-y-3">
        <div className="rounded-3xl bg-[#0b1215] text-white p-5 shadow-lg space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#14c5bd]/20 text-[#14c5bd] px-2.5 py-0.5 text-[10px] font-black uppercase">
                {racePlan.plan_kind === "running" ? "🏃 RUN PLAN" : "🏁 RACE PLAN"}
              </span>
              <h3 className="text-lg font-black text-white mt-1.5 leading-tight">
                {racePlan.title}
              </h3>
              {racePlan.subtitle && (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {racePlan.subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setRacePlan(null)}
                className="h-8 px-2.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:border-[#14c5bd] text-[11px] font-bold flex items-center gap-1"
                title={t.today.racePlanEditBtn}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t.common.edit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRacePlan(null);
                  setTargetTime("");
                  setExtraNotes("");
                }}
                className="h-8 w-8 rounded-xl border border-slate-700 bg-slate-900 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Estimated Finish Time */}
          <div className="rounded-2xl bg-slate-900/90 border border-[#14c5bd]/35 p-3.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#14c5bd]">
              {t.today.racePlanEstFinish}
            </div>
            <div className="text-3xl font-black text-white tabular-nums mt-0.5">
              {racePlan.estimated_finish_time}
            </div>
            <p className="text-xs text-slate-300 mt-1 leading-snug">
              {racePlan.headline_strategy}
            </p>
          </div>

          {/* Ghost Pacer */}
          {racePlan.ghost_pacer && (
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/50 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Ghost className="h-4 w-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-sky-300 uppercase">
                    {t.today.ghostPacerTitle}
                  </div>
                  <div className="text-xs text-slate-300 truncate">
                    {racePlan.ghost_pacer.title} •{" "}
                    {formatDisplayDate(racePlan.ghost_pacer.date, lang)}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-black text-white tabular-nums">
                  {racePlan.ghost_pacer.score_display}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Run / Engine Pacing Card */}
        <div className="rounded-2xl border border-[#00b8b0]/35 bg-[#e8fbfa] p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#007e78]">
            <Gauge className="h-3.5 w-3.5 text-[#00b8b0]" />
            {t.today.racePlanRunPacing}
          </div>
          <p className="text-sm font-extrabold text-slate-950 mt-1 leading-snug">
            {racePlan.run_or_engine_pacing}
          </p>
        </div>

        {/* Station-by-Station / Split Pacing Sheet */}
        {racePlan.station_plans.length > 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-500">
              <Timer className="h-3.5 w-3.5 text-[#009690]" />
              {t.today.racePlanSplitsTitle}
            </div>
            <div className="space-y-2">
              {racePlan.station_plans.map((sp, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-950">
                      {sp.station}
                    </span>
                    <span className="rounded-lg bg-[#0b1215] text-[#14c5bd] px-2.5 py-0.5 text-[11px] font-black tabular-nums shrink-0">
                      {sp.target_pace_or_time}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-snug">
                    {sp.strategy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottleneck Watch */}
        {racePlan.bottleneck_warning && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              {t.today.racePlanBottleneck}
            </div>
            <p className="text-xs font-bold text-amber-950 leading-relaxed">
              {racePlan.bottleneck_warning}
            </p>
          </div>
        )}

        {/* Fatigue Carryover & Fueling */}
        {racePlan.fatigue_and_fueling && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-sky-800">
              <Flame className="h-3.5 w-3.5 text-sky-600" />
              {t.today.racePlanFatigueFuel}
            </div>
            <p className="text-xs font-medium text-sky-950 leading-relaxed">
              {racePlan.fatigue_and_fueling}
            </p>
          </div>
        )}

        {/* Injury Alert */}
        <div
          className={`rounded-2xl border p-3.5 ${
            racePlan.injury_alert.has_risk
              ? "border-amber-300 bg-amber-50"
              : "border-emerald-200 bg-emerald-50/70"
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider ${
              racePlan.injury_alert.has_risk
                ? "text-amber-700"
                : "text-emerald-700"
            }`}
          >
            {racePlan.injury_alert.has_risk ? (
              <ShieldAlert className="h-3.5 w-3.5" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            {t.today.injuryLabel}
          </div>
          <p className="text-sm font-extrabold text-slate-950 mt-1">
            {racePlan.injury_alert.has_risk
              ? racePlan.injury_alert.headline
              : t.today.injuryClear}
          </p>
          {racePlan.injury_alert.has_risk && (
            <>
              <p className="text-xs text-amber-900 mt-0.5">
                {racePlan.injury_alert.detail}
              </p>
              {racePlan.injury_alert.substitute && (
                <div className="mt-2 inline-block rounded-lg bg-amber-200/70 px-2.5 py-1 text-xs font-bold text-amber-950">
                  Sub: {racePlan.injury_alert.substitute}
                </div>
              )}
            </>
          )}
        </div>

        {/* Copy / Adjust Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyPacingSheet}
            className="h-11 rounded-xl bg-[#009e96] hover:bg-[#00857e] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                {t.today.racePlanCopied}
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                {t.today.racePlanCopyBtn}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setRacePlan(null)}
            className="h-11 rounded-xl border border-slate-300 bg-white hover:border-[#009e96] text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Pencil className="h-3.5 w-3.5" />
            {t.today.racePlanEditBtn}
          </button>
        </div>
      </div>
    );
  }

  // SETUP FORM VIEW
  return (
    <form
      onSubmit={handleGenerate}
      className="rounded-3xl border border-slate-300/90 bg-white p-5 shadow-md shadow-slate-900/5 space-y-4"
    >
      <div>
        <h2 className="text-base font-black text-slate-950">
          {t.today.preRaceTitle}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
          {t.today.preRaceDesc}
        </p>
      </div>

      {/* Sub-toggle: Hybrid Race / Throwdown vs Running / Road Race */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setPlanKind("hybrid_race")}
          className={`rounded-lg py-2 px-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
            planKind === "hybrid_race"
              ? "bg-[#0b1215] text-[#14c5bd] shadow-xs"
              : "text-slate-600 hover:text-slate-950"
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          {t.today.preRaceTabHybrid}
        </button>
        <button
          type="button"
          onClick={() => setPlanKind("running")}
          className={`rounded-lg py-2 px-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
            planKind === "running"
              ? "bg-[#0b1215] text-[#14c5bd] shadow-xs"
              : "text-slate-600 hover:text-slate-950"
          }`}
        >
          <Footprints className="h-3.5 w-3.5" />
          {t.today.preRaceTabRun}
        </button>
      </div>

      {/* HYBRID RACE / THROWDOWN BUILDER */}
      {planKind === "hybrid_race" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_ORDER.map((id) => {
              const cfg = RACE_PRESETS[id];
              const active = presetId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePresetChange(id)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    active
                      ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <div className="text-[11px] font-black leading-tight">
                    {lang === "th" ? cfg.nameTh : cfg.nameEn}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsCompetition(true)}
              className={`rounded-xl border py-2 text-xs font-black transition ${
                isCompetition
                  ? "border-amber-400 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              {t.manual.raceOfficialBtn}
            </button>
            <button
              type="button"
              onClick={() => setIsCompetition(false)}
              className={`rounded-xl border py-2 text-xs font-black transition ${
                !isCompetition
                  ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                  : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              {t.manual.raceSimBtn}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.raceDivisionLabel}
              </label>
              <select
                value={division}
                onChange={(e) => handleDivisionChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              >
                {preset.divisions.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.raceSubFormatLabel}
              </label>
              <select
                value={
                  preset.subFormats.find((f) => f.label === subFormat)?.id ||
                  preset.subFormats[0]?.id
                }
                onChange={(e) => handleSubFormatChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              >
                {preset.subFormats.map((sf) => (
                  <option key={sf.id} value={sf.id}>
                    {sf.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Station Toggles for 8-Station / 10-Zone */}
          {(presetId === "hybrid_8" || presetId === "ten_zone") && (
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1.5">
                {format(t.manual.raceStationsToggle, { count: stations.length })}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {preset.stations.map((st) => {
                  const active = stations.some((s) => s.name === st.name);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => toggleStation(st.name)}
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-bold flex items-center gap-1 transition ${
                        active
                          ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                          : "border-slate-200 bg-slate-50 text-slate-400 line-through"
                      }`}
                    >
                      {active && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      {st.name.replace(/^Zone \d+:\s*/, "")}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Editable Events / Stations for Throwdown & Custom Race */}
          {(presetId === "functional_throwdown" ||
            presetId === "custom_race") && (
            <div className="space-y-2">
              {stations.map((st, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={st.name}
                    onChange={(e) =>
                      updateStationRow(idx, { name: e.target.value })
                    }
                    placeholder="Event / Station name"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={st.target}
                    onChange={(e) =>
                      updateStationRow(idx, { target: e.target.value })
                    }
                    placeholder="Format / Load"
                    className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  {stations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStationRow(idx)}
                      className="h-7 w-7 rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addStationRow}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-[#00b8b0] py-2 text-[11px] font-extrabold text-[#007e78] flex items-center justify-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.manual.raceAddStationBtn.replace(/^\+\s*/, "")}
              </button>
            </div>
          )}
        </div>
      )}

      {/* RUNNING / ROAD & TRAIL RACE BUILDER */}
      {planKind === "running" && (
        <div className="space-y-3">
          {/* Road vs Trail Surface Toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setRunSurface("road");
                if (parseFloat(distanceKm) > 43) setDistanceKm("10");
              }}
              className={`rounded-lg py-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
                runSurface === "road"
                  ? "bg-[#0b1215] text-[#14c5bd] shadow-xs"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              {t.manual.runSurfaceRoad}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunSurface("trail");
                if (distanceKm === "10") {
                  setDistanceKm("25");
                  setElevationGainM("1200");
                }
              }}
              className={`rounded-lg py-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
                runSurface === "trail"
                  ? "bg-emerald-900 text-emerald-300 shadow-xs"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              <Mountain className="h-3.5 w-3.5" />
              {t.manual.runSurfaceTrail}
            </button>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1.5">
              {t.manual.runTypeLabel}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {runTypeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRunType(opt.id)}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    runType === opt.id
                      ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className={runSurface === "trail" ? "grid grid-cols-2 gap-2" : ""}>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.runDistanceKm}
              </label>
              <input
                type="number"
                step="any"
                min={0.1}
                inputMode="decimal"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder={runSurface === "trail" ? "25" : "10"}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>

            {runSurface === "trail" && (
              <div>
                <label className="block text-[10px] font-bold text-emerald-800 mb-1">
                  {t.manual.trailElevationGain}
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={elevationGainM}
                  onChange={(e) => setElevationGainM(e.target.value)}
                  placeholder="1200"
                  className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-sm font-bold text-slate-950 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {runSurface === "road"
              ? RUN_DISTANCE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setDistanceKm(String(p.km))}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                      parseFloat(distanceKm) === p.km
                        ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    {p.label}
                  </button>
                ))
              : TRAIL_DISTANCE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setDistanceKm(String(p.km));
                      setElevationGainM(String(p.defaultGainM));
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                      parseFloat(distanceKm) === p.km
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    {p.label} (+{p.defaultGainM}m)
                  </button>
                ))}
          </div>

          {/* Trail Effort-km Preview + Terrain + Poles + Cut-off */}
          {runSurface === "trail" && (
            <div className="space-y-2.5">
              {(() => {
                const eff = calculateEffortKm(
                  parseFloat(distanceKm) || 0,
                  parseInt(elevationGainM, 10) || 0
                );
                return eff ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                      <Mountain className="h-3.5 w-3.5 text-emerald-600" />
                      {t.manual.trailEffortDistance}
                    </span>
                    <span className="text-xs font-black text-emerald-950 tabular-nums">
                      ≈ {eff} km flat
                    </span>
                  </div>
                ) : null;
              })()}

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-emerald-900 mb-1">
                    {t.manual.trailTerrainLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "runnable", label: t.manual.trailTerrainRunnable },
                        { id: "moderate", label: t.manual.trailTerrainModerate },
                        { id: "technical", label: t.manual.trailTerrainTechnical },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTrailTerrain(opt.id)}
                        className={`rounded-lg border py-1.5 px-1 text-[10px] font-bold text-center transition ${
                          trailTerrain === opt.id
                            ? "border-emerald-600 bg-emerald-700 text-white"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 items-end">
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-900 mb-1">
                      {t.manual.trailPolesLabel}
                    </label>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-white p-0.5 border border-emerald-200">
                      <button
                        type="button"
                        onClick={() => setUsesPoles(false)}
                        className={`rounded-md py-1.5 text-[10px] font-black transition ${
                          !usesPoles ? "bg-slate-800 text-white" : "text-slate-500"
                        }`}
                      >
                        {t.manual.trailPolesNo}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUsesPoles(true)}
                        className={`rounded-md py-1.5 text-[10px] font-black transition ${
                          usesPoles ? "bg-emerald-700 text-white" : "text-slate-500"
                        }`}
                      >
                        {t.manual.trailPolesYes}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-900 mb-1">
                      {t.manual.trailCutoffLabel}
                    </label>
                    <input
                      type="text"
                      value={cutoffTime}
                      onChange={(e) => setCutoffTime(e.target.value)}
                      placeholder={t.manual.trailCutoffPlaceholder}
                      className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Target Time & Conditions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.today.preRaceTargetTimeLabel}
          </label>
          <input
            type="text"
            value={targetTime}
            onChange={(e) => setTargetTime(e.target.value)}
            placeholder={t.today.preRaceTargetTimePlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.today.preRaceExtraNotesLabel}
          </label>
          <input
            type="text"
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder={t.today.preRaceExtraNotesPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={generating}
        className="w-full h-12 rounded-xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30 flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <Sparkles className="h-4 w-4" />
        {generating ? t.today.preRaceGenerating : t.today.preRaceGenerateBtn}
      </button>
    </form>
  );
}
