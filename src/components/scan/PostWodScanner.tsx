"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Share2,
  Trophy,
  RotateCcw,
  AlertCircle,
  Plus,
  Trash2,
  MapPin,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { useI18n } from "@/contexts/I18nContext";
import { ScoreInputFields } from "@/components/scan/ScoreInputFields";
import { compressImageToBase64 } from "@/lib/image-compress";
import { hasProAccess } from "@/lib/access-control";
import { getLocalDateString } from "@/lib/locale";
import { isNewPersonalRecord } from "@/lib/fitness-math";
import { detectScoreKind, getPartLabel } from "@/lib/score-utils";
import type {
  AthWorkout,
  PartType,
  PostWodExtractedEntry,
  ScoreKind,
  WorkoutLevel,
} from "@/types/arilog";

interface PostWodScannerProps {
  onRequirePaywall: (reason?: string) => void;
  onShareCard: (workout: AthWorkout) => void;
}

interface DraftPostEntry extends PostWodExtractedEntry {
  _key: string;
  scoreKind: ScoreKind;
}

export function PostWodScanner({
  onRequirePaywall,
  onShareCard,
}: PostWodScannerProps) {
  const { profile, getIdToken } = useAuth();
  const { workouts, addWorkout } = useWorkouts();
  const { t, format } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [scanning, setScanning] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [expandPreview, setExpandPreview] = useState(false);
  const [foundMatch, setFoundMatch] = useState<boolean>(true);
  const [sessionGym, setSessionGym] = useState<string>(profile?.home_gym || "");
  const [drafts, setDrafts] = useState<DraftPostEntry[]>([]);
  const [savedList, setSavedList] = useState<AthWorkout[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const aliasesText = profile?.board_aliases?.length
    ? profile.board_aliases.join(", ")
    : profile?.display_name || "You";

  const recentGyms = useMemo(() => {
    const set = new Set<string>();
    if (profile?.home_gym?.trim()) set.add(profile.home_gym.trim());
    for (const w of workouts) {
      if (w.gym_name?.trim()) set.add(w.gym_name.trim());
    }
    return Array.from(set);
  }, [workouts, profile?.home_gym]);

  function triggerPicker() {
    if (profile && !hasProAccess(profile)) {
      onRequirePaywall();
      return;
    }
    inputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setError(null);
    setDrafts([]);
    setSavedList([]);
    setScanning(true);

    try {
      const base64 = await compressImageToBase64(file);
      setPreview(base64);

      const token = await getIdToken();
      const res = await fetch("/api/ai/post-wod", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageBase64: base64,
          aliases: profile?.board_aliases || [],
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

      const rawEntries: PostWodExtractedEntry[] = Array.isArray(data.entries)
        ? data.entries
        : [];
      const detectedGym =
        rawEntries.find((x) => x.gym_name?.trim())?.gym_name?.trim() ||
        profile?.home_gym ||
        "";

      setSessionGym(detectedGym);
      setFoundMatch(Boolean(data.found));
      setDrafts(
        rawEntries.map((entry, idx) => ({
          ...entry,
          part_label: entry.part_label || getPartLabel(idx),
          gym_name: entry.gym_name?.trim() || detectedGym,
          _key: `${Date.now()}-${idx}`,
          scoreKind: detectScoreKind(
            entry.part_type,
            entry.score_display,
            entry.score_numeric
          ),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setScanning(false);
    }
  }

  function updateDraft(idx: number, patch: Partial<DraftPostEntry>) {
    setDrafts((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  function handleSessionGymChange(nextGym: string) {
    setSessionGym(nextGym);
    setDrafts((prev) => prev.map((d) => ({ ...d, gym_name: nextGym })));
  }

  function addExtraPart() {
    setDrafts((prev) => [
      ...prev,
      {
        _key: `${Date.now()}-${prev.length}`,
        part_label: getPartLabel(prev.length),
        matched_alias: null,
        gym_name: sessionGym || profile?.home_gym || "",
        wod_title: "",
        part_type: "metcon",
        movement: "",
        score_display: "",
        score_numeric: 0,
        reps: null,
        unit: profile?.preferred_unit || "kg",
        level: "Rx",
        notes: "",
        scoreKind: "time",
      },
    ]);
  }

  function removeDraft(idx: number) {
    setDrafts((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  async function handleSaveAll() {
    if (drafts.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const localDate = getLocalDateString(new Date(), profile?.timezone);
      const createdItems: AthWorkout[] = [];
      let runningHistory = [...workouts];

      for (const d of drafts) {
        const finalGym = (d.gym_name || sessionGym || profile?.home_gym || "").trim();
        const partPrefix =
          drafts.length > 1 && d.part_label
            ? d.wod_title.toLowerCase().startsWith(d.part_label.toLowerCase())
              ? ""
              : `${d.part_label}: `
            : "";
        const titleBase = d.wod_title.trim() || d.movement.trim() || "Class WOD";
        const candidate = {
          date: localDate,
          gym_name: finalGym,
          wod_title: `${partPrefix}${titleBase}`,
          part_type: d.part_type,
          movement: d.movement.trim() || titleBase,
          score_display:
            d.score_display.trim() ||
            (d.score_numeric > 0 ? `${d.score_numeric} ${d.unit}` : "Completed"),
          score_numeric: Number(d.score_numeric) || 0,
          reps: d.reps ?? null,
          unit: d.unit || profile?.preferred_unit || "kg",
          level: d.level || "Rx",
          notes: d.notes.trim(),
          race_details: d.race_details ?? null,
          run_details: d.run_details ?? null,
        };
        const isPr = isNewPersonalRecord(candidate, runningHistory);
        const created = await addWorkout({ ...candidate, is_pr: isPr });
        createdItems.push(created);
        runningHistory = [created, ...runningHistory];
      }

      setSavedList(createdItems);
      setDrafts([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setDrafts([]);
    setSavedList([]);
    setPreview(null);
    setExpandPreview(false);
    setError(null);
  }

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {drafts.length === 0 && savedList.length === 0 && (
        <div className="rounded-3xl border border-slate-300/90 bg-white p-6 text-center shadow-md shadow-slate-900/5">
          <div className="h-14 w-14 rounded-2xl bg-[#0b1215] text-[#14c5bd] flex items-center justify-center mx-auto mb-3.5 shadow-sm">
            <Trophy className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-black text-slate-950">
            {t.today.postWodHeroTitle}
          </h2>
          <p className="text-xs font-medium text-slate-600 mt-1.5 leading-relaxed max-w-xs mx-auto">
            {format(t.today.postWodHeroDesc, { aliases: aliasesText })}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border-2 border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700 text-left">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={scanning}
            onClick={triggerPicker}
            className="mt-5 w-full h-12 rounded-xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Camera className="h-4 w-4" />
            {scanning ? t.today.scanningPost : t.today.takePhotoBtn}
          </button>
        </div>
      )}

      {/* Editable Multi-Part Review Form */}
      {drafts.length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-950">
              {t.today.reviewExtracted}
            </h3>
            <button
              type="button"
              onClick={reset}
              className="text-xs font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.common.cancel}
            </button>
          </div>

          {preview && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandPreview((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold text-slate-600"
              >
                <span>Whiteboard Photo Reference</span>
                {expandPreview ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              <div
                className={`${
                  expandPreview ? "max-h-[420px]" : "max-h-28"
                } overflow-hidden transition-all border-t border-slate-200`}
              >
                <img
                  src={preview}
                  alt="Post-WOD Board"
                  className="w-full h-full object-contain cursor-pointer"
                  onClick={() => setExpandPreview((v) => !v)}
                />
              </div>
            </div>
          )}

          {!foundMatch && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{t.today.noAliasMatch}</span>
            </div>
          )}

          {/* Shared Gym Picker (auto-filled from board or profile.home_gym) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 mb-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#009690]" />
              {t.manual.gymName}
            </label>
            <input
              type="text"
              list="post-wod-gyms"
              value={sessionGym}
              onChange={(e) => handleSessionGymChange(e.target.value)}
              placeholder={profile?.home_gym || t.manual.gymPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:outline-none"
            />
            <datalist id="post-wod-gyms">
              {recentGyms.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {drafts.map((d, idx) => (
            <div
              key={d._key}
              className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="rounded-lg bg-[#0b1215] text-[#14c5bd] px-2 py-0.5 text-[10px] font-black">
                    {d.part_label || getPartLabel(idx)}
                  </span>
                  {d.matched_alias && (
                    <span className="inline-block rounded-full bg-[#e8fbfa] border border-[#00b8b0]/30 text-[#007e78] px-2.5 py-0.5 text-[10px] font-bold">
                      Alias: {d.matched_alias}
                    </span>
                  )}
                </div>
                {drafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeDraft(idx)}
                    aria-label="Remove part"
                    className="h-7 w-7 rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-red-300 hover:text-red-600 flex items-center justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {t.manual.wodTitle}
                  </label>
                  <input
                    type="text"
                    value={d.wod_title}
                    onChange={(e) =>
                      updateDraft(idx, { wod_title: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {t.manual.partType}
                  </label>
                  <select
                    value={d.part_type}
                    onChange={(e) => {
                      const nextType = e.target.value as PartType;
                      updateDraft(idx, {
                        part_type: nextType,
                        scoreKind:
                          nextType === "weightlifting"
                            ? "weight"
                            : d.scoreKind === "weight"
                            ? "time"
                            : d.scoreKind,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                  >
                    <option value="weightlifting">Weightlifting</option>
                    <option value="metcon">Metcon</option>
                    <option value="gymnastics">Gymnastics</option>
                    <option value="cardio">Cardio / Erg</option>
                    <option value="hybrid_race">Hybrid Race / Sim</option>
                    <option value="running">Running</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  {t.manual.movement}
                </label>
                <input
                  type="text"
                  value={d.movement}
                  onChange={(e) =>
                    updateDraft(idx, { movement: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                />
              </div>

              {/* Contextual Score Inputs (Weight / Time mm:ss / AMRAP / Reps / Distance) */}
              <ScoreInputFields
                compact
                scoreKind={d.scoreKind}
                onScoreKindChange={(kind) =>
                  updateDraft(idx, { scoreKind: kind })
                }
                scoreDisplay={d.score_display}
                scoreNumeric={d.score_numeric}
                reps={d.reps}
                unit={d.unit}
                onChange={(payload) => updateDraft(idx, payload)}
              />

              {/* Extracted Run Summary Preview */}
              {d.run_details && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] text-sky-900 flex flex-wrap items-center gap-2">
                  <span className="font-black">
                    {d.run_details.surface === "trail" ? "⛰️ Trail" : "🏃 Road"} •{" "}
                    {d.run_details.distance_km} km
                  </span>
                  {d.run_details.elevation_m ? (
                    <span className="font-bold text-emerald-800">
                      • +{d.run_details.elevation_m}m D+
                    </span>
                  ) : null}
                  {d.run_details.pace_per_km && (
                    <span className="font-bold">• {d.run_details.pace_per_km}</span>
                  )}
                  {d.run_details.avg_hr && (
                    <span className="font-bold">• HR {d.run_details.avg_hr} bpm</span>
                  )}
                </div>
              )}

              {/* Extracted Race Splits Preview */}
              {d.race_details && d.race_details.splits.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-1">
                  <div className="text-[10px] font-black uppercase text-amber-800">
                    🏁 {d.race_details.division || "Open"} • {d.race_details.splits.length} splits extracted
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {d.race_details.splits.map((sp, sIdx) => (
                      <div
                        key={sIdx}
                        className="rounded-lg bg-white/80 px-2 py-1 text-[10px] flex items-center justify-between gap-1"
                      >
                        <span className="font-bold text-slate-700 truncate">
                          {sp.name}
                        </span>
                        <span className="font-black text-[#007e78] tabular-nums shrink-0">
                          {sp.time_display}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {t.manual.level}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(["Rx", "Scaled", "Rx+"] as WorkoutLevel[]).map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => updateDraft(idx, { level: lv })}
                        className={`rounded-lg py-1.5 text-[11px] font-black border transition ${
                          d.level === lv
                            ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                            : "border-slate-200 bg-white text-slate-500"
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {t.manual.notes}
                  </label>
                  <input
                    type="text"
                    value={d.notes}
                    onChange={(e) =>
                      updateDraft(idx, { notes: e.target.value })
                    }
                    placeholder="Optional notes..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addExtraPart}
            className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-[#00b8b0] hover:bg-[#e8fbfa]/50 py-2.5 text-xs font-extrabold text-slate-600 hover:text-[#007e78] transition flex items-center justify-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            {t.today.addPartBtn.replace(/^\+\s*/, "")}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="w-full rounded-2xl bg-[#00b8b0] text-white font-black text-sm py-3.5 hover:bg-[#009690] transition shadow-md shadow-[#00b8b0]/25 disabled:opacity-50"
          >
            {saving
              ? t.common.saving
              : drafts.length > 1
              ? format(t.today.saveAllParts, { count: drafts.length })
              : t.today.saveWorkout}
          </button>
        </div>
      )}

      {/* Post-Save Celebration + Share Flex Card */}
      {savedList.length > 0 && (
        <div className="rounded-3xl border-2 border-[#00b8b0]/40 bg-[#e8fbfa] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#007e78] font-black text-sm">
              <CheckCircle2 className="h-5 w-5 text-[#00b8b0]" />
              {t.today.savedSuccess}
            </div>
            <button
              type="button"
              onClick={reset}
              className="text-xs font-bold text-slate-600 hover:text-slate-950"
            >
              {t.today.scanAnother}
            </button>
          </div>

          <div className="space-y-2.5">
            {savedList.map((w) => (
              <div
                key={w.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {w.is_pr && (
                      <span className="rounded-full bg-amber-400 text-slate-950 px-2 py-0.5 text-[10px] font-black">
                        {t.common.newPr}
                      </span>
                    )}
                    <span className="text-xs font-bold text-slate-400 uppercase">
                      {w.level}
                    </span>
                    {w.gym_name && (
                      <span className="text-[11px] font-medium text-slate-400 truncate">
                        • {w.gym_name}
                      </span>
                    )}
                  </div>
                  <div className="font-black text-sm text-slate-950 truncate mt-0.5">
                    {w.wod_title || w.movement}
                  </div>
                  <div className="text-lg font-black text-[#009690] tabular-nums">
                    {w.score_display}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onShareCard(w)}
                  className="rounded-xl bg-[#00b8b0] text-white font-black text-xs px-3.5 py-2.5 flex items-center gap-1.5 shrink-0 hover:bg-[#009690] shadow-sm"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {t.today.shareFlexCard}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
