"use client";

import React, { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  Plus,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import {
  RACE_PRESETS,
  buildInitialSplits,
  formatDurationHms,
  parseHmsToSec,
  parseTimeDisplayToSec,
  resolveStationTarget,
  splitDurationToHms,
} from "@/lib/race-presets";
import type {
  Gender,
  RaceDetails,
  RacePresetId,
  WorkoutLevel,
  WorkoutStationSplit,
} from "@/types/arilog";

interface RaceBuilderFieldsProps {
  gender: Gender;
  wodTitle: string;
  scoreNumeric: number;
  raceDetails: RaceDetails;
  onChange: (patch: {
    wod_title: string;
    movement: string;
    score_display: string;
    score_numeric: number;
    level: WorkoutLevel;
    race_details: RaceDetails;
  }) => void;
}

const PRESET_ORDER: RacePresetId[] = [
  "hybrid_8",
  "ten_zone",
  "functional_throwdown",
  "custom_race",
];

export function RaceBuilderFields({
  gender,
  wodTitle,
  scoreNumeric,
  raceDetails,
  onChange,
}: RaceBuilderFieldsProps) {
  const { t, lang, format } = useI18n();

  const initTime = splitDurationToHms(scoreNumeric);
  const [hrStr, setHrStr] = useState(initTime.hours);
  const [minStr, setMinStr] = useState(initTime.minutes);
  const [secStr, setSecStr] = useState(initTime.seconds);
  const [showSplits, setShowSplits] = useState(
    raceDetails.preset === "functional_throwdown" ||
      raceDetails.preset === "custom_race"
  );

  const preset = RACE_PRESETS[raceDetails.preset];

  function computeEffectiveScore(
    nextHr: string,
    nextMin: string,
    nextSec: string,
    splits: WorkoutStationSplit[]
  ): { score_display: string; score_numeric: number } {
    const manualSec = parseHmsToSec(nextHr, nextMin, nextSec);
    if (manualSec > 0) {
      return {
        score_display: formatDurationHms(manualSec),
        score_numeric: manualSec,
      };
    }
    const sumSec = splits.reduce((acc, s) => acc + (s.time_sec || 0), 0);
    if (sumSec > 0) {
      return {
        score_display: formatDurationHms(sumSec),
        score_numeric: sumSec,
      };
    }
    // For multi-event throwdowns without a single finish time, allow saving if splits have scores
    const completedEvents = splits.filter((s) => s.time_display.trim()).length;
    if (completedEvents > 0) {
      return {
        score_display: `${completedEvents} ${completedEvents === 1 ? "event" : "events"} logged`,
        score_numeric: completedEvents,
      };
    }
    return { score_display: "", score_numeric: 0 };
  }

  function deriveLevel(details: RaceDetails): WorkoutLevel {
    const div = (details.division || "").toLowerCase();
    if (div.includes("pro") || div.includes("rx+")) return "Rx+";
    const anyScaled =
      div.includes("scaled") ||
      div.includes("modified") ||
      details.splits.some((s) => s.status === "scaled" || s.status === "modified");
    return anyScaled ? "Scaled" : "Rx";
  }

  function buildMovementSummary(details: RaceDetails): string {
    const cfg = RACE_PRESETS[details.preset];
    const base = cfg.nameEn;
    const count = details.splits.length;
    if (details.preset === "functional_throwdown") {
      return `${base} (${count} events)`;
    }
    const runTag =
      details.run_between_m && details.run_between_m > 0
        ? ` + ${details.run_between_m}m runs`
        : "";
    return `${base} (${count} stations${runTag})`;
  }

  function emit(
    nextDetails: RaceDetails,
    nextTitle?: string,
    nextHr = hrStr,
    nextMin = minStr,
    nextSec = secStr
  ) {
    const score = computeEffectiveScore(nextHr, nextMin, nextSec, nextDetails.splits);
    const cfg = RACE_PRESETS[nextDetails.preset];
    const autoTitle =
      nextTitle !== undefined
        ? nextTitle
        : wodTitle.trim() ||
          `${cfg.nameEn}${nextDetails.is_competition ? " (Race)" : " Sim"}`;
    onChange({
      wod_title: autoTitle,
      movement: buildMovementSummary(nextDetails),
      score_display: score.score_display,
      score_numeric: score.score_numeric,
      level: deriveLevel(nextDetails),
      race_details: {
        ...nextDetails,
        total_stations: nextDetails.splits.length,
      },
    });
  }

  function handlePresetChange(nextPresetId: RacePresetId) {
    const cfg = RACE_PRESETS[nextPresetId];
    const defaultDiv = cfg.divisions[0] || "Open";
    const defaultSub = cfg.subFormats[0];
    const nextSplits = buildInitialSplits(nextPresetId, defaultDiv, gender);
    const nextDetails: RaceDetails = {
      preset: nextPresetId,
      sub_format: defaultSub?.label || "",
      division: defaultDiv,
      is_competition: raceDetails.is_competition,
      run_between_m: defaultSub?.runBetweenM ?? 0,
      total_stations: nextSplits.length,
      splits: nextSplits,
    };
    if (
      nextPresetId === "functional_throwdown" ||
      nextPresetId === "custom_race"
    ) {
      setShowSplits(true);
    }
    emit(
      nextDetails,
      `${cfg.nameEn}${nextDetails.is_competition ? "" : " Sim"}`
    );
  }

  function handleDivisionChange(nextDiv: string) {
    const isScaledDiv =
      nextDiv.toLowerCase().includes("scaled") ||
      nextDiv.toLowerCase().includes("modified");
    const updatedSplits = raceDetails.splits.map((sp) => {
      const tpl = preset.stations.find((s) => s.name === sp.name);
      return {
        ...sp,
        target: tpl ? resolveStationTarget(tpl, nextDiv, gender) : sp.target,
        status: isScaledDiv ? ("scaled" as const) : sp.status,
      };
    });
    emit({ ...raceDetails, division: nextDiv, splits: updatedSplits });
  }

  function handleSubFormatChange(subId: string) {
    const sub = preset.subFormats.find((f) => f.id === subId);
    if (!sub) return;
    let nextSplits = raceDetails.splits;
    if (raceDetails.preset === "hybrid_8") {
      if (sub.id === "full_8") {
        nextSplits = buildInitialSplits("hybrid_8", raceDetails.division || "Open", gender, 8);
      } else if (sub.id === "half_4") {
        nextSplits = buildInitialSplits("hybrid_8", raceDetails.division || "Open", gender, 4);
      }
    } else if (raceDetails.preset === "ten_zone" && sub.id !== "partial") {
      nextSplits = buildInitialSplits("ten_zone", raceDetails.division || "Open", gender, 10);
    }
    emit({
      ...raceDetails,
      sub_format: sub.label,
      run_between_m: sub.runBetweenM,
      splits: nextSplits,
    });
  }

  function togglePresetStation(stationName: string) {
    const exists = raceDetails.splits.some((s) => s.name === stationName);
    let nextSplits: WorkoutStationSplit[];
    if (exists) {
      if (raceDetails.splits.length <= 1) return;
      nextSplits = raceDetails.splits.filter((s) => s.name !== stationName);
    } else {
      const tpl = preset.stations.find((s) => s.name === stationName);
      const newSplit: WorkoutStationSplit = {
        name: stationName,
        target: tpl
          ? resolveStationTarget(tpl, raceDetails.division || "Open", gender)
          : "",
        time_display: "",
        time_sec: null,
        status: "rx",
      };
      // Keep canonical station ordering
      const orderIdx = new Map(preset.stations.map((s, i) => [s.name, i]));
      nextSplits = [...raceDetails.splits, newSplit].sort(
        (a, b) => (orderIdx.get(a.name) ?? 99) - (orderIdx.get(b.name) ?? 99)
      );
    }
    emit({ ...raceDetails, splits: nextSplits });
  }

  function updateSplit(idx: number, patch: Partial<WorkoutStationSplit>) {
    const nextSplits = raceDetails.splits.map((s, i) => {
      if (i !== idx) return s;
      const merged = { ...s, ...patch };
      if (patch.time_display !== undefined) {
        merged.time_sec = parseTimeDisplayToSec(patch.time_display);
      }
      return merged;
    });
    emit({ ...raceDetails, splits: nextSplits });
  }

  function addCustomSplit() {
    const nextIdx = raceDetails.splits.length + 1;
    const defaultName =
      raceDetails.preset === "functional_throwdown"
        ? `Event ${nextIdx}`
        : `Station ${nextIdx}`;
    const nextSplits: WorkoutStationSplit[] = [
      ...raceDetails.splits,
      {
        name: defaultName,
        target: "",
        time_display: "",
        time_sec: null,
        status: "rx",
      },
    ];
    setShowSplits(true);
    emit({ ...raceDetails, splits: nextSplits });
  }

  function removeSplit(idx: number) {
    if (raceDetails.splits.length <= 1) return;
    const nextSplits = raceDetails.splits.filter((_, i) => i !== idx);
    emit({ ...raceDetails, splits: nextSplits });
  }

  function handleTimeChange(nextH: string, nextM: string, nextS: string) {
    setHrStr(nextH);
    setMinStr(nextM);
    setSecStr(nextS);
    emit(raceDetails, undefined, nextH, nextM, nextS);
  }

  return (
    <div className="space-y-3">
      {/* 1. Race / Sim Format Cards */}
      <div>
        <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
          {t.manual.raceFormatLabel}
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {PRESET_ORDER.map((id) => {
            const cfg = RACE_PRESETS[id];
            const active = raceDetails.preset === id;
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
      </div>

      {/* 2. Sim vs Official Race + Event Title */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            emit({ ...raceDetails, is_competition: false })
          }
          className={`rounded-xl border py-2 text-xs font-black transition ${
            !raceDetails.is_competition
              ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
              : "border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          {t.manual.raceSimBtn}
        </button>
        <button
          type="button"
          onClick={() =>
            emit({ ...raceDetails, is_competition: true })
          }
          className={`rounded-xl border py-2 text-xs font-black flex items-center justify-center gap-1 transition ${
            raceDetails.is_competition
              ? "border-amber-400 bg-amber-50 text-amber-800"
              : "border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          {t.manual.raceOfficialBtn}
        </button>
      </div>

      <div>
        <label className="block text-[11px] font-bold text-slate-600 mb-1">
          {t.manual.wodTitle}
        </label>
        <input
          type="text"
          value={wodTitle}
          onChange={(e) => emit(raceDetails, e.target.value)}
          placeholder={lang === "th" ? preset.nameTh : preset.nameEn}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
        />
      </div>

      {/* 3. Division & Preset Mode */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.manual.raceDivisionLabel}
          </label>
          <select
            value={raceDetails.division || preset.divisions[0]}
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
              preset.subFormats.find((f) => f.label === raceDetails.sub_format)
                ?.id || preset.subFormats[0]?.id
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

      {/* 4. Run Between Stations (for Hybrid 8 & 10-Zone & Custom) */}
      {raceDetails.preset !== "functional_throwdown" && (
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.manual.raceRunBetweenLabel}
          </label>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[1000, 800, 500, 160, 0].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => emit({ ...raceDetails, run_between_m: m })}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition ${
                  (raceDetails.run_between_m ?? 0) === m
                    ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                {m === 0 ? "No Run" : `${m}m`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5. Quick Station Selector Chips (for 8-Station or 10-Zone Partial X-Station Sim!) */}
      {(raceDetails.preset === "hybrid_8" ||
        raceDetails.preset === "ten_zone") && (
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1.5">
            {format(t.manual.raceStationsToggle, {
              count: raceDetails.splits.length,
            })}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {preset.stations.map((st) => {
              const active = raceDetails.splits.some((s) => s.name === st.name);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => togglePresetStation(st.name)}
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

      {/* 6. Total Finish Time (hh:mm:ss) */}
      <div>
        <label className="block text-[10px] font-bold text-slate-500 mb-1">
          {t.manual.raceTotalTimeLabel}
        </label>
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-end gap-1.5">
          <div>
            <span className="block text-[9px] font-bold text-slate-400 mb-0.5">
              {t.manual.hoursLabel}
            </span>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={hrStr}
              onChange={(e) => handleTimeChange(e.target.value, minStr, secStr)}
              placeholder="1"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>
          <span className="pb-2 font-black text-slate-400">:</span>
          <div>
            <span className="block text-[9px] font-bold text-slate-400 mb-0.5">
              {t.manual.minutesLabel}
            </span>
            <input
              type="number"
              min={0}
              max={59}
              inputMode="numeric"
              value={minStr}
              onChange={(e) => handleTimeChange(hrStr, e.target.value, secStr)}
              placeholder="12"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>
          <span className="pb-2 font-black text-slate-400">:</span>
          <div>
            <span className="block text-[9px] font-bold text-slate-400 mb-0.5">
              {t.manual.secondsLabel}
            </span>
            <input
              type="number"
              min={0}
              max={59}
              inputMode="numeric"
              value={secStr}
              onChange={(e) => handleTimeChange(hrStr, minStr, e.target.value)}
              placeholder="35"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 7. Expandable Station / Event Splits Editor (for Rx / Scaled / Modified per station!) */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSplits((v) => !v)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-extrabold text-slate-700 hover:text-slate-950"
        >
          <span>
            {t.manual.raceSplitsTitle} ({raceDetails.splits.length})
          </span>
          {showSplits ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showSplits && (
          <div className="border-t border-slate-200 p-2.5 space-y-2">
            {raceDetails.splits.map((sp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={sp.name}
                    onChange={(e) => updateSplit(idx, { name: e.target.value })}
                    placeholder="Station / Event name"
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  {raceDetails.splits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSplit(idx)}
                      className="h-6 w-6 rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={sp.target}
                    onChange={(e) =>
                      updateSplit(idx, { target: e.target.value })
                    }
                    placeholder="Load/Reps (50m @ 152kg)"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={sp.time_display}
                    onChange={(e) =>
                      updateSplit(idx, { time_display: e.target.value })
                    }
                    placeholder="Split (03:45 / score)"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                  />
                  <select
                    value={sp.status}
                    onChange={(e) =>
                      updateSplit(idx, {
                        status: e.target.value as WorkoutStationSplit["status"],
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] font-bold text-slate-800 focus:border-[#00b8b0] focus:outline-none"
                  >
                    <option value="rx">Rx</option>
                    <option value="scaled">Scaled</option>
                    <option value="modified">Modified</option>
                  </select>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addCustomSplit}
              className="w-full rounded-xl border border-dashed border-slate-300 bg-white hover:border-[#00b8b0] py-2 text-[11px] font-extrabold text-[#007e78] flex items-center justify-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.manual.raceAddStationBtn.replace(/^\+\s*/, "")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
