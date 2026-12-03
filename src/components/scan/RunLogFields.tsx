"use client";

import React, { useState } from "react";
import { Gauge, Heart, Mountain, Route } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import {
  RUN_DISTANCE_PRESETS,
  TRAIL_DISTANCE_PRESETS,
  calculateEffortKm,
  calculatePacePerKm,
  formatDurationHms,
  parseHmsToSec,
  splitDurationToHms,
} from "@/lib/race-presets";
import type {
  RunDetails,
  RunSurface,
  RunType,
  TrailTerrain,
} from "@/types/arilog";

interface RunLogFieldsProps {
  runDetails: RunDetails;
  onChange: (patch: {
    wod_title: string;
    movement: string;
    score_display: string;
    score_numeric: number;
    run_details: RunDetails;
  }) => void;
}

export function RunLogFields({ runDetails, onChange }: RunLogFieldsProps) {
  const { t } = useI18n();

  const initTime = splitDurationToHms(runDetails.duration_sec);
  const [surface, setSurface] = useState<RunSurface>(
    runDetails.surface || "road"
  );
  const [distStr, setDistStr] = useState(
    runDetails.distance_km > 0 ? String(runDetails.distance_km) : ""
  );
  const [hrStr, setHrStr] = useState(initTime.hours);
  const [minStr, setMinStr] = useState(initTime.minutes);
  const [secStr, setSecStr] = useState(initTime.seconds);
  const [avgHrStr, setAvgHrStr] = useState(
    runDetails.avg_hr ? String(runDetails.avg_hr) : ""
  );
  const [elevStr, setElevStr] = useState(
    runDetails.elevation_m ? String(runDetails.elevation_m) : ""
  );
  const [terrain, setTerrain] = useState<TrailTerrain>(
    runDetails.terrain || "moderate"
  );
  const [usesPoles, setUsesPoles] = useState<boolean>(
    Boolean(runDetails.uses_poles)
  );
  const [rpeStr, setRpeStr] = useState(
    runDetails.rpe ? String(runDetails.rpe) : ""
  );
  const [raceName, setRaceName] = useState(runDetails.race_name || "");

  const runTypeOptions: { id: RunType; label: string }[] = [
    { id: "easy", label: t.manual.runEasy },
    { id: "tempo", label: t.manual.runTempo },
    { id: "interval", label: t.manual.runInterval },
    { id: "long_run", label: t.manual.runLong },
    { id: "compromised", label: t.manual.runCompromised },
    { id: "race", label: t.manual.runRace },
  ];

  const terrainOptions: { id: TrailTerrain; label: string }[] = [
    { id: "runnable", label: t.manual.trailTerrainRunnable },
    { id: "moderate", label: t.manual.trailTerrainModerate },
    { id: "technical", label: t.manual.trailTerrainTechnical },
  ];

  function emit(next: {
    surface?: RunSurface;
    run_type?: RunType;
    dist?: string;
    h?: string;
    m?: string;
    s?: string;
    avgHr?: string;
    elev?: string;
    terrain?: TrailTerrain;
    poles?: boolean;
    rpe?: string;
    eventName?: string;
  }) {
    const sf = next.surface ?? surface;
    const rt = next.run_type ?? runDetails.run_type;
    const dStr = next.dist !== undefined ? next.dist : distStr;
    const hVal = next.h !== undefined ? next.h : hrStr;
    const mVal = next.m !== undefined ? next.m : minStr;
    const sVal = next.s !== undefined ? next.s : secStr;
    const hrVal = next.avgHr !== undefined ? next.avgHr : avgHrStr;
    const elVal = next.elev !== undefined ? next.elev : elevStr;
    const terVal = next.terrain ?? terrain;
    const polesVal = next.poles !== undefined ? next.poles : usesPoles;
    const rpeVal = next.rpe !== undefined ? next.rpe : rpeStr;
    const evName = next.eventName !== undefined ? next.eventName : raceName;

    const km = Math.max(0, parseFloat(dStr) || 0);
    const totalSec = parseHmsToSec(hVal, mVal, sVal);
    const pace = calculatePacePerKm(km, totalSec);
    const timeDisp = formatDurationHms(totalSec);

    const distTag =
      km > 0 ? `${Number.isInteger(km) ? km : km.toFixed(1)}K` : "Run";
    const surfacePrefix = sf === "trail" ? "Trail " : "";
    const typeLabel =
      rt === "race"
        ? sf === "trail"
          ? "Trail Race"
          : "Road Race"
        : rt === "compromised"
        ? "Compromised Run"
        : rt === "long_run"
        ? `${surfacePrefix}Long Run`
        : rt === "tempo"
        ? `${surfacePrefix}Tempo Run`
        : rt === "interval"
        ? `${surfacePrefix}Interval Run`
        : `${surfacePrefix}Easy Run`;

    const title = evName.trim() || `${distTag} ${typeLabel}`;
    const movement = km > 0 ? `${distTag} ${surfacePrefix}Run` : `${surfacePrefix}Run`;
    const scoreDisplay =
      timeDisp && pace
        ? `${timeDisp} (${pace})`
        : timeDisp
        ? timeDisp
        : km > 0
        ? `${km} km`
        : "";

    const avgHrNum = parseInt(hrVal, 10);
    const elevNum = parseInt(elVal, 10);
    const rpeNum = parseFloat(rpeVal);

    onChange({
      wod_title: title,
      movement,
      score_display: scoreDisplay,
      score_numeric: totalSec > 0 ? totalSec : km,
      run_details: {
        run_type: rt,
        surface: sf,
        distance_km: km,
        duration_sec: totalSec,
        pace_per_km: pace,
        avg_hr: Number.isFinite(avgHrNum) && avgHrNum > 0 ? avgHrNum : null,
        elevation_m: Number.isFinite(elevNum) && elevNum > 0 ? elevNum : null,
        terrain: sf === "trail" ? terVal : null,
        uses_poles: sf === "trail" ? polesVal : null,
        rpe:
          Number.isFinite(rpeNum) && rpeNum >= 1 && rpeNum <= 10
            ? rpeNum
            : null,
        race_name: evName.trim(),
      },
    });
  }

  const kmNum = parseFloat(distStr) || 0;
  const elevNum = parseInt(elevStr, 10) || 0;
  const livePace = calculatePacePerKm(
    kmNum,
    parseHmsToSec(hrStr, minStr, secStr)
  );
  const effortKm =
    surface === "trail" ? calculateEffortKm(kmNum, elevNum) : null;

  return (
    <div className="space-y-3">
      {/* Surface Toggle: Road vs Trail */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setSurface("road");
            emit({ surface: "road" });
          }}
          className={`rounded-lg py-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
            surface === "road"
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
            setSurface("trail");
            emit({ surface: "trail" });
          }}
          className={`rounded-lg py-2 text-xs font-black flex items-center justify-center gap-1.5 transition ${
            surface === "trail"
              ? "bg-emerald-900 text-emerald-300 shadow-xs"
              : "text-slate-600 hover:text-slate-950"
          }`}
        >
          <Mountain className="h-3.5 w-3.5" />
          {t.manual.runSurfaceTrail}
        </button>
      </div>

      {/* Run Type Pills */}
      <div>
        <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
          {t.manual.runTypeLabel}
        </label>
        <div className="flex flex-wrap gap-1.5">
          {runTypeOptions.map((opt) => {
            const active = runDetails.run_type === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => emit({ run_type: opt.id })}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Distance (+ Elevation Gain prominently when Trail) */}
      <div className={surface === "trail" ? "grid grid-cols-2 gap-2" : ""}>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {t.manual.runDistanceKm}
          </label>
          <input
            type="number"
            step="any"
            min={0}
            inputMode="decimal"
            value={distStr}
            onChange={(e) => {
              setDistStr(e.target.value);
              emit({ dist: e.target.value });
            }}
            placeholder={surface === "trail" ? "25" : "5.0, 10.0, 21.1..."}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
          />
        </div>

        {surface === "trail" && (
          <div>
            <label className="block text-[11px] font-bold text-emerald-800 mb-1">
              {t.manual.trailElevationGain}
            </label>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={elevStr}
              onChange={(e) => {
                setElevStr(e.target.value);
                emit({ elev: e.target.value });
              }}
              placeholder="1200"
              className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-sm font-bold text-slate-950 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Quick Distance Presets (Road vs Trail) */}
      <div className="flex flex-wrap gap-1.5">
        {surface === "road"
          ? RUN_DISTANCE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  const s = String(p.km);
                  setDistStr(s);
                  emit({ dist: s });
                }}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                  parseFloat(distStr) === p.km
                    ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                    : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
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
                  const d = String(p.km);
                  const g = String(p.defaultGainM);
                  setDistStr(d);
                  setElevStr(g);
                  emit({ dist: d, elev: g });
                }}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition ${
                  parseFloat(distStr) === p.km
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                }`}
              >
                {p.label} (+{p.defaultGainM}m)
              </button>
            ))}
      </div>

      {/* Live Trail Effort-km Card */}
      {effortKm && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between">
          <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
            <Mountain className="h-3.5 w-3.5 text-emerald-600" />
            {t.manual.trailEffortDistance}
          </span>
          <span className="text-xs font-black text-emerald-950 tabular-nums">
            ≈ {effortKm} km flat
          </span>
        </div>
      )}

      {/* Trail-only Technicality & Trekking Poles */}
      {surface === "trail" && (
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-2.5">
          <div>
            <label className="block text-[10px] font-bold text-emerald-900 mb-1">
              {t.manual.trailTerrainLabel}
            </label>
            <div className="grid grid-cols-3 gap-1">
              {terrainOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTerrain(opt.id);
                    emit({ terrain: opt.id });
                  }}
                  className={`rounded-lg border py-1.5 px-1 text-[10px] font-bold text-center transition ${
                    terrain === opt.id
                      ? "border-emerald-600 bg-emerald-700 text-white"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-900">
              {t.manual.trailPolesLabel}
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-white p-0.5 border border-emerald-200">
              <button
                type="button"
                onClick={() => {
                  setUsesPoles(false);
                  emit({ poles: false });
                }}
                className={`rounded-md px-2.5 py-1 text-[10px] font-black transition ${
                  !usesPoles
                    ? "bg-slate-800 text-white"
                    : "text-slate-500"
                }`}
              >
                {t.manual.trailPolesNo}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUsesPoles(true);
                  emit({ poles: true });
                }}
                className={`rounded-md px-2.5 py-1 text-[10px] font-black transition ${
                  usesPoles
                    ? "bg-emerald-700 text-white"
                    : "text-slate-500"
                }`}
              >
                {t.manual.trailPolesYes}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duration hh:mm:ss */}
      <div>
        <label className="block text-[11px] font-bold text-slate-600 mb-1">
          {t.manual.runDuration}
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
              onChange={(e) => {
                setHrStr(e.target.value);
                emit({ h: e.target.value });
              }}
              placeholder="0"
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
              onChange={(e) => {
                setMinStr(e.target.value);
                emit({ m: e.target.value });
              }}
              placeholder="25"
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
              onChange={(e) => {
                setSecStr(e.target.value);
                emit({ s: e.target.value });
              }}
              placeholder="30"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-950 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Auto-Pace Highlight */}
      {livePace && (
        <div className="rounded-xl bg-[#e8fbfa] border border-[#00b8b0]/35 px-3 py-2 flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#007e78] flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-[#00b8b0]" />
            {t.manual.runPaceAuto}
          </span>
          <span className="text-sm font-black text-slate-950 tabular-nums">
            {livePace}
          </span>
        </div>
      )}

      {/* Optional HR, Elevation (for Road), RPE */}
      <div className={surface === "road" ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"}>
        <div>
          <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500 mb-1">
            <Heart className="h-3 w-3 text-rose-500" />
            {t.manual.runAvgHr}
          </label>
          <input
            type="number"
            min={40}
            max={230}
            inputMode="numeric"
            value={avgHrStr}
            onChange={(e) => {
              setAvgHrStr(e.target.value);
              emit({ avgHr: e.target.value });
            }}
            placeholder="152"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
          />
        </div>
        {surface === "road" && (
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              {t.manual.runElevation}
            </label>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={elevStr}
              onChange={(e) => {
                setElevStr(e.target.value);
                emit({ elev: e.target.value });
              }}
              placeholder="50"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
          </div>
        )}
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-1">
            {t.manual.runRpe}
          </label>
          <input
            type="number"
            step="0.5"
            min={1}
            max={10}
            inputMode="decimal"
            value={rpeStr}
            onChange={(e) => {
              setRpeStr(e.target.value);
              emit({ rpe: e.target.value });
            }}
            placeholder="7.5"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums focus:border-[#00b8b0] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Optional Race / Route Name */}
      <div>
        <label className="block text-[10px] font-bold text-slate-500 mb-1">
          {t.manual.runEventName}
        </label>
        <input
          type="text"
          value={raceName}
          onChange={(e) => {
            setRaceName(e.target.value);
            emit({ eventName: e.target.value });
          }}
          placeholder={
            surface === "trail"
              ? "e.g. Doi Suthep 25K / Pong Yaeng Trail"
              : "e.g. Bangkok Midnight Half / Lumphini Park"
          }
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
        />
      </div>
    </div>
  );
}
