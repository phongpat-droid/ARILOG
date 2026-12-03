"use client";

import React, { useEffect, useState } from "react";
import { useI18n } from "@/contexts/I18nContext";
import { estimate1RM, formatWeight } from "@/lib/fitness-math";
import {
  buildAmrapScore,
  buildTimeScore,
  buildWeightScore,
  parseAmrapFields,
  parseDistanceUnit,
  parseTimeFields,
} from "@/lib/score-utils";
import type { ScoreKind, WeightUnit } from "@/types/arilog";

export interface ScoreChangePayload {
  score_display: string;
  score_numeric: number;
  reps: number | null;
  unit: WeightUnit;
}

interface ScoreInputFieldsProps {
  scoreKind: ScoreKind;
  onScoreKindChange: (kind: ScoreKind) => void;
  allowedKinds?: ScoreKind[];
  scoreDisplay: string;
  scoreNumeric: number;
  reps: number | null;
  unit: WeightUnit;
  onChange: (payload: ScoreChangePayload) => void;
  compact?: boolean;
}

const ALL_KINDS: ScoreKind[] = ["weight", "time", "amrap", "reps", "distance"];

export function ScoreInputFields({
  scoreKind,
  onScoreKindChange,
  allowedKinds = ALL_KINDS,
  scoreDisplay,
  scoreNumeric,
  reps,
  unit,
  onChange,
  compact = false,
}: ScoreInputFieldsProps) {
  const { t } = useI18n();

  // Local text inputs so user typing never jumps
  const [weightStr, setWeightStr] = useState(() =>
    scoreKind === "weight" && scoreNumeric > 0 ? String(scoreNumeric) : ""
  );
  const [setRepsStr, setSetRepsStr] = useState(() =>
    reps && reps > 0 ? String(reps) : "1"
  );

  const initTime = parseTimeFields(scoreDisplay, scoreNumeric);
  const [minStr, setMinStr] = useState(() =>
    scoreKind === "time" ? initTime.minutes : ""
  );
  const [secStr, setSecStr] = useState(() =>
    scoreKind === "time" ? initTime.seconds : ""
  );

  const initAmrap = parseAmrapFields(scoreDisplay, scoreNumeric);
  const [roundsStr, setRoundsStr] = useState(() =>
    scoreKind === "amrap" ? initAmrap.rounds : ""
  );
  const [extraRepsStr, setExtraRepsStr] = useState(() =>
    scoreKind === "amrap" ? initAmrap.extraReps : ""
  );

  const [totalRepsStr, setTotalRepsStr] = useState(() =>
    scoreKind === "reps" && scoreNumeric > 0 ? String(scoreNumeric) : ""
  );

  const [distValStr, setDistValStr] = useState(() =>
    scoreKind === "distance" && scoreNumeric > 0 ? String(scoreNumeric) : ""
  );
  const [distUnit, setDistUnit] = useState<"m" | "km" | "cal">(() =>
    parseDistanceUnit(scoreDisplay)
  );

  // Sync local fields when switching scoreKind externally
  useEffect(() => {
    if (scoreKind === "weight") {
      if (!weightStr && scoreNumeric > 0) setWeightStr(String(scoreNumeric));
    } else if (scoreKind === "time") {
      if (!minStr && !secStr && (scoreDisplay || scoreNumeric > 0)) {
        const p = parseTimeFields(scoreDisplay, scoreNumeric);
        setMinStr(p.minutes);
        setSecStr(p.seconds);
      }
    } else if (scoreKind === "amrap") {
      if (!roundsStr && !extraRepsStr && (scoreDisplay || scoreNumeric > 0)) {
        const p = parseAmrapFields(scoreDisplay, scoreNumeric);
        setRoundsStr(p.rounds);
        setExtraRepsStr(p.extraReps);
      }
    } else if (scoreKind === "reps") {
      if (!totalRepsStr && scoreNumeric > 0) {
        setTotalRepsStr(String(Math.round(scoreNumeric)));
      }
    } else if (scoreKind === "distance") {
      if (!distValStr && scoreNumeric > 0) {
        setDistValStr(String(scoreNumeric));
        setDistUnit(parseDistanceUnit(scoreDisplay));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoreKind]);

  const kindLabels: Record<ScoreKind, string> = {
    weight: t.manual.scoreTypeWeight,
    time: t.manual.scoreTypeTime,
    amrap: t.manual.scoreTypeAmrap,
    reps: t.manual.scoreTypeReps,
    distance: t.manual.scoreTypeDistance,
  };

  function handleKindSwitch(next: ScoreKind) {
    onScoreKindChange(next);
    if (next === "weight") {
      const w = parseFloat(weightStr) || 0;
      const r = parseInt(setRepsStr, 10) || 1;
      const built = buildWeightScore(w, unit, r);
      onChange({ ...built, reps: r, unit });
    } else if (next === "time") {
      const built = buildTimeScore(minStr, secStr);
      onChange({ ...built, reps: null, unit });
    } else if (next === "amrap") {
      const built = buildAmrapScore(roundsStr, extraRepsStr);
      onChange({ ...built, reps: null, unit });
    } else if (next === "reps") {
      const n = parseInt(totalRepsStr, 10) || 0;
      onChange({
        score_display: n > 0 ? `${n} reps` : "",
        score_numeric: n,
        reps: n > 0 ? n : null,
        unit,
      });
    } else if (next === "distance") {
      const n = parseFloat(distValStr) || 0;
      onChange({
        score_display: n > 0 ? `${n} ${distUnit}` : "",
        score_numeric: n,
        reps: null,
        unit,
      });
    }
  }

  function handleWeightUpdate(
    nextWeightStr: string,
    nextRepsStr: string,
    nextUnit: WeightUnit
  ) {
    setWeightStr(nextWeightStr);
    setSetRepsStr(nextRepsStr);
    const w = parseFloat(nextWeightStr) || 0;
    const r = nextRepsStr.trim() ? Math.max(1, parseInt(nextRepsStr, 10) || 1) : 1;
    const built = buildWeightScore(w, nextUnit, r);
    onChange({
      ...built,
      reps: r,
      unit: nextUnit,
    });
  }

  function handleTimeUpdate(nextMin: string, nextSec: string) {
    setMinStr(nextMin);
    setSecStr(nextSec);
    const built = buildTimeScore(nextMin, nextSec);
    onChange({ ...built, reps: null, unit });
  }

  function handleAmrapUpdate(nextRounds: string, nextExtra: string) {
    setRoundsStr(nextRounds);
    setExtraRepsStr(nextExtra);
    const built = buildAmrapScore(nextRounds, nextExtra);
    onChange({ ...built, reps: null, unit });
  }

  function handleTotalRepsUpdate(nextStr: string) {
    setTotalRepsStr(nextStr);
    const n = Math.max(0, parseInt(nextStr, 10) || 0);
    onChange({
      score_display: n > 0 ? `${n} reps` : "",
      score_numeric: n,
      reps: n > 0 ? n : null,
      unit,
    });
  }

  function handleDistanceUpdate(nextVal: string, nextUnit: "m" | "km" | "cal") {
    setDistValStr(nextVal);
    setDistUnit(nextUnit);
    const n = Math.max(0, parseFloat(nextVal) || 0);
    onChange({
      score_display: n > 0 ? `${n} ${nextUnit}` : "",
      score_numeric: n,
      reps: null,
      unit,
    });
  }

  const weightNum = parseFloat(weightStr) || 0;
  const setRepsNum = parseInt(setRepsStr, 10) || 1;
  const est1Rm =
    scoreKind === "weight" && weightNum > 0
      ? estimate1RM(weightNum, setRepsNum)
      : null;

  const inputClass = compact
    ? "w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:outline-none"
    : "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-2">
      {/* Score Type Pill Selector */}
      {allowedKinds.length > 1 && (
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.manual.scoreTypeLabel}
          </label>
          <div className="flex flex-wrap gap-1">
            {allowedKinds.map((kind) => {
              const active = scoreKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleKindSwitch(kind)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition ${
                    active
                      ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                      : "border-slate-200 bg-white text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {kindLabels[kind]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* WEIGHT INPUT */}
      {scoreKind === "weight" && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.weightLabel}
              </label>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={weightStr}
                onChange={(e) =>
                  handleWeightUpdate(e.target.value, setRepsStr, unit)
                }
                placeholder={unit === "kg" ? "80" : "185"}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.unit}
              </label>
              <select
                value={unit}
                onChange={(e) =>
                  handleWeightUpdate(
                    weightStr,
                    setRepsStr,
                    e.target.value as WeightUnit
                  )
                }
                className={inputClass}
              >
                <option value="kg">kg</option>
                <option value="lbs">lbs</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.reps}
              </label>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={setRepsStr}
                onChange={(e) =>
                  handleWeightUpdate(weightStr, e.target.value, unit)
                }
                placeholder="1"
                className={inputClass}
              />
            </div>
          </div>

          {est1Rm && est1Rm > 0 && (
            <div className="rounded-xl bg-[#e8fbfa] border border-[#00b8b0]/30 px-3 py-1.5 flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#007e78]">
                {setRepsNum <= 1 ? t.manual.actual1RmBadge : t.manual.est1RmPreview}
              </span>
              <span className="font-black text-slate-950 tabular-nums">
                {formatWeight(est1Rm, unit)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* TIME INPUT (mm:ss) */}
      {scoreKind === "time" && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.minutesLabel}
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={minStr}
                onChange={(e) => handleTimeUpdate(e.target.value, secStr)}
                placeholder="12"
                className={inputClass}
              />
            </div>
            <div className="pb-2 text-lg font-black text-slate-400">:</div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.secondsLabel}
              </label>
              <input
                type="number"
                min={0}
                max={59}
                inputMode="numeric"
                value={secStr}
                onChange={(e) => handleTimeUpdate(minStr, e.target.value)}
                placeholder="30"
                className={inputClass}
              />
            </div>
          </div>
          {scoreDisplay && (
            <div className="text-[11px] font-bold text-[#007e78] flex items-center justify-between px-1">
              <span className="text-slate-500">{t.manual.scoreDisplay}:</span>
              <span className="tabular-nums font-black">{scoreDisplay}</span>
            </div>
          )}
        </div>
      )}

      {/* AMRAP INPUT (Rounds + Reps) */}
      {scoreKind === "amrap" && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.roundsLabel}
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={roundsStr}
                onChange={(e) => handleAmrapUpdate(e.target.value, extraRepsStr)}
                placeholder="6"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.extraRepsLabel}
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={extraRepsStr}
                onChange={(e) => handleAmrapUpdate(roundsStr, e.target.value)}
                placeholder="10"
                className={inputClass}
              />
            </div>
          </div>
          {scoreDisplay && (
            <div className="text-[11px] font-bold text-[#007e78] flex items-center justify-between px-1">
              <span className="text-slate-500">{t.manual.scoreDisplay}:</span>
              <span className="tabular-nums font-black">{scoreDisplay}</span>
            </div>
          )}
        </div>
      )}

      {/* TOTAL REPS INPUT */}
      {scoreKind === "reps" && (
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.manual.totalRepsLabel}
          </label>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={totalRepsStr}
            onChange={(e) => handleTotalRepsUpdate(e.target.value)}
            placeholder="100"
            className={inputClass}
          />
        </div>
      )}

      {/* DISTANCE / CALORIES INPUT */}
      {scoreKind === "distance" && (
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              {t.manual.distanceLabel}
            </label>
            <input
              type="number"
              step="any"
              min={0}
              inputMode="decimal"
              value={distValStr}
              onChange={(e) => handleDistanceUpdate(e.target.value, distUnit)}
              placeholder="2000"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              {t.manual.distanceUnitLabel}
            </label>
            <select
              value={distUnit}
              onChange={(e) =>
                handleDistanceUpdate(
                  distValStr,
                  e.target.value as "m" | "km" | "cal"
                )
              }
              className={inputClass}
            >
              <option value="m">m</option>
              <option value="km">km</option>
              <option value="cal">cal</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
