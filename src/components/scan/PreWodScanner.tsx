"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Dumbbell,
  Timer,
  ShieldAlert,
  ShieldCheck,
  Ghost,
  Sparkles,
  RotateCcw,
  AlertTriangle,
  Plus,
  Trash2,
  Pencil,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  MapPin,
  Flag,
  FileText,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { PreRacePlanner } from "@/components/scan/PreRacePlanner";
import { SavedPlansList } from "@/components/scan/SavedPlansList";
import { loadSavedPlans, removeSavedPlan, savePlan, type SavedPlan } from "@/lib/saved-plans";
import { compressImageToBase64 } from "@/lib/image-compress";
import { hasProAccess } from "@/lib/access-control";
import { formatDisplayDate } from "@/lib/locale";
import { getPartLabel } from "@/lib/score-utils";
import type {
  PartType,
  PreWodBoardExtracted,
  PreWodMovementExtracted,
  PreWodPartExtracted,
  TacticalGamePlan,
} from "@/types/arilog";

interface PreWodScannerProps {
  onRequirePaywall: (reason?: string) => void;
}

function createEmptyMovement(): PreWodMovementExtracted {
  return {
    movement: "",
    percentage_1rm: null,
    reps: null,
    rx_weight_male_kg: null,
    rx_weight_female_kg: null,
    rx_weight_raw: null,
  };
}

function createEmptyPart(index: number): PreWodPartExtracted {
  return {
    part_label: getPartLabel(index),
    wod_title: "",
    part_type: "metcon",
    format: "",
    time_cap: null,
    movements: [createEmptyMovement()],
    acronyms_decoded: [],
    raw_summary: "",
  };
}

export function PreWodScanner({ onRequirePaywall }: PreWodScannerProps) {
  const { firebaseUser, profile, getIdToken } = useAuth();
  const uid = firebaseUser?.uid;
  const { t, lang } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [inputMode, setInputMode] = useState<"photo" | "race" | "text">("photo");
  const [workoutText, setWorkoutText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [expandPreview, setExpandPreview] = useState(false);
  const [draftBoard, setDraftBoard] = useState<PreWodBoardExtracted | null>(null);
  const [plan, setPlan] = useState<TacticalGamePlan | null>(null);
  const [selectedPartIdx, setSelectedPartIdx] = useState<number | "all">("all");
  const [error, setError] = useState<string | null>(null);
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [openedRace, setOpenedRace] = useState<SavedPlan | null>(null);
  const entryId = useRef("");
  const [openCount, setOpenCount] = useState(0);

  useEffect(() => {
    if (uid) setSavedPlans(loadSavedPlans(uid));
  }, [uid]);

  function remember(entry: Omit<SavedPlan, "id" | "createdAt">, id = String(Date.now())) {
    if (!uid) return;
    entryId.current = id;
    setSavedPlans(savePlan(uid, { ...entry, id, createdAt: new Date().toISOString() }));
  }

  function openSaved(saved: SavedPlan) {
    reset();
    entryId.current = saved.id;
    if (saved.racePlan) {
      setOpenedRace(saved);
      setOpenCount((n) => n + 1); // remount the planner even for the same entry
      setInputMode("race");
      return;
    }
    setDraftBoard(saved.board ?? null);
    setPlan(saved.plan ?? null);
    setSelectedPartIdx("all");
  }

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
    setPlan(null);
    setDraftBoard(null);
    setScanning(true);

    try {
      const base64 = await compressImageToBase64(file);
      setPreview(base64);

      const token = await getIdToken();
      const res = await fetch("/api/ai/pre-wod", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: "extract",
          imageBase64: base64,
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

      const extractedBoard = data.board as PreWodBoardExtracted;
      if (!extractedBoard.gym_name && profile?.home_gym) {
        extractedBoard.gym_name = profile.home_gym;
      }
      setDraftBoard(extractedBoard);
      // saved right away: the scan is already used at this point
      remember({ title: extractedBoard.class_title, board: extractedBoard });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setScanning(false);
    }
  }

  async function handleTextExtract(e: React.FormEvent) {
    e.preventDefault();
    if (profile && !hasProAccess(profile)) {
      onRequirePaywall();
      return;
    }
    if (!workoutText.trim()) return;

    setError(null);
    setPlan(null);
    setDraftBoard(null);
    setPreview(null);
    setScanning(true);

    try {
      const token = await getIdToken();
      const res = await fetch("/api/ai/pre-wod", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: "extract_text",
          workoutText: workoutText.trim(),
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

      const extractedBoard = data.board as PreWodBoardExtracted;
      if (!extractedBoard.gym_name && profile?.home_gym) {
        extractedBoard.gym_name = profile.home_gym;
      }
      setDraftBoard(extractedBoard);
      // saved right away: the scan is already used at this point
      remember({ title: extractedBoard.class_title, board: extractedBoard });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setScanning(false);
    }
  }

  async function handleConfirmAnalyze() {
    if (!draftBoard || draftBoard.parts.length === 0) return;
    setError(null);
    setAnalyzing(true);

    try {
      const token = await getIdToken();
      const res = await fetch("/api/ai/pre-wod", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: "analyze",
          board: draftBoard,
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

      setPlan(data.plan as TacticalGamePlan);
      remember(
        { title: draftBoard.class_title, board: draftBoard, plan: data.plan as TacticalGamePlan },
        entryId.current || undefined
      );
      setSelectedPartIdx("all");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setAnalyzing(false);
    }
  }

  function updatePart(partIdx: number, patch: Partial<PreWodPartExtracted>) {
    setDraftBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: prev.parts.map((p, i) => (i === partIdx ? { ...p, ...patch } : p)),
      };
    });
  }

  function addPart() {
    setDraftBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: [...prev.parts, createEmptyPart(prev.parts.length)],
      };
    });
  }

  function removePart(partIdx: number) {
    setDraftBoard((prev) => {
      if (!prev || prev.parts.length <= 1) return prev;
      return {
        ...prev,
        parts: prev.parts.filter((_, i) => i !== partIdx),
      };
    });
  }

  function updateMovement(
    partIdx: number,
    movIdx: number,
    patch: Partial<PreWodMovementExtracted>
  ) {
    setDraftBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: prev.parts.map((p, i) => {
          if (i !== partIdx) return p;
          return {
            ...p,
            movements: p.movements.map((m, mi) =>
              mi === movIdx ? { ...m, ...patch } : m
            ),
          };
        }),
      };
    });
  }

  function addMovement(partIdx: number) {
    setDraftBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: prev.parts.map((p, i) =>
          i === partIdx
            ? { ...p, movements: [...p.movements, createEmptyMovement()] }
            : p
        ),
      };
    });
  }

  function removeMovement(partIdx: number, movIdx: number) {
    setDraftBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: prev.parts.map((p, i) =>
          i === partIdx
            ? { ...p, movements: p.movements.filter((_, mi) => mi !== movIdx) }
            : p
        ),
      };
    });
  }

  function reset() {
    setPlan(null);
    setDraftBoard(null);
    setPreview(null);
    setExpandPreview(false);
    setError(null);
  }

  const visiblePlans =
    plan && selectedPartIdx !== "all"
      ? [plan.parts[selectedPartIdx]].filter(Boolean)
      : plan?.parts || [];

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* STAGE 1: 3-Mode Pre-Plan Input Switcher */}
      {!draftBoard && !plan && (
        <div className="space-y-3">
          {/* Sub-Mode Pills: Scan Board | Race / Run | Paste WOD */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 border border-slate-200 shadow-xs">
            {(
              [
                { id: "photo", label: t.today.preModePhoto, icon: Camera },
                { id: "race", label: t.today.preModeRace, icon: Flag },
                { id: "text", label: t.today.preModeText, icon: FileText },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = inputMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setInputMode(m.id);
                    setOpenedRace(null);
                    setError(null);
                  }}
                  className={`rounded-xl py-2 px-1.5 text-[11px] font-black flex items-center justify-center gap-1 transition ${
                    active
                      ? "bg-[#e8fbfa] text-[#007e78] border border-[#00b8b0]/40 shadow-2xs"
                      : "text-slate-600 hover:text-slate-950 border border-transparent"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* MODE 1: PHOTO SCANNER */}
          {inputMode === "photo" && (
            <div className="rounded-3xl border border-slate-300/90 bg-white p-6 text-center shadow-md shadow-slate-900/5">
              <div className="h-14 w-14 rounded-2xl bg-[#0b1215] text-[#14c5bd] flex items-center justify-center mx-auto mb-3.5 shadow-sm">
                <Camera className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-black text-slate-950">
                {t.today.preWodHeroTitle}
              </h2>
              <p className="text-xs font-medium text-slate-600 mt-1.5 leading-relaxed max-w-xs mx-auto">
                {t.today.preWodHeroDesc}
              </p>

              {preview && scanning && (
                <div className="mt-4 rounded-2xl overflow-hidden border border-slate-300 max-h-40">
                  <img
                    src={preview}
                    alt="WOD Whiteboard Preview"
                    className="w-full h-full object-cover opacity-60"
                  />
                </div>
              )}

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
                {scanning ? t.today.scanningPre : t.today.takePhotoBtn}
              </button>
            </div>
          )}

          {/* MODE 2: PRE-RACE / RUNNING PACING PLANNER */}
          {inputMode === "race" && (
            <PreRacePlanner
              key={openCount}
              initialPlan={openedRace?.racePlan}
              onPlanReady={(racePlan) => remember({ title: racePlan.title, racePlan })}
              onRequirePaywall={onRequirePaywall}
            />
          )}

          {/* MODE 3: PASTE / TYPE WOD TEXT */}
          {inputMode === "text" && (
            <form
              onSubmit={handleTextExtract}
              className="rounded-3xl border border-slate-300/90 bg-white p-5 shadow-md shadow-slate-900/5 space-y-3.5"
            >
              <div>
                <h2 className="text-base font-black text-slate-950">
                  {t.today.preTextTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {t.today.preTextDesc}
                </p>
              </div>

              <textarea
                rows={6}
                value={workoutText}
                onChange={(e) => setWorkoutText(e.target.value)}
                placeholder={t.today.preTextPlaceholder}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none leading-relaxed"
              />

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={scanning || !workoutText.trim()}
                className="w-full h-12 rounded-xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {scanning ? t.today.scanningPre : t.today.preTextSubmitBtn}
              </button>
            </form>
          )}
        </div>
      )}

      {!draftBoard && !plan && (
        <SavedPlansList
          plans={savedPlans}
          onOpen={openSaved}
          onRemove={(id) => uid && setSavedPlans(removeSavedPlan(uid, id))}
        />
      )}

      {/* STAGE 2: Review & Edit Multi-Part Board Before AI Analysis */}
      {draftBoard && !plan && (
        <div className="rounded-3xl border-2 border-[#00b8b0]/40 bg-white p-4 shadow-lg shadow-slate-900/5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-slate-950">
                {t.today.preReviewTitle}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {t.today.preReviewHint}
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="h-8 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 text-xs font-bold flex items-center gap-1 shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.common.cancel}
            </button>
          </div>

          {/* Collapsible Whiteboard Photo Reference */}
          {preview && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandPreview((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold text-slate-600 hover:text-slate-950"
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
                  expandPreview ? "max-h-[420px]" : "max-h-32"
                } overflow-hidden transition-all border-t border-slate-200 bg-slate-900/5`}
              >
                <img
                  src={preview}
                  alt="Whiteboard reference"
                  className="w-full h-full object-contain cursor-pointer"
                  onClick={() => setExpandPreview((v) => !v)}
                />
              </div>
            </div>
          )}

          {/* Class Title & Gym */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.today.classTitleLabel}
              </label>
              <input
                type="text"
                value={draftBoard.class_title}
                onChange={(e) =>
                  setDraftBoard({ ...draftBoard, class_title: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                {t.manual.gymName}
              </label>
              <input
                type="text"
                value={draftBoard.gym_name}
                onChange={(e) =>
                  setDraftBoard({ ...draftBoard, gym_name: e.target.value })
                }
                placeholder={profile?.home_gym || t.manual.gymPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {/* Editable Parts List */}
          <div className="space-y-3">
            {draftBoard.parts.map((part, pIdx) => (
              <div
                key={pIdx}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={part.part_label}
                      onChange={(e) =>
                        updatePart(pIdx, { part_label: e.target.value })
                      }
                      className="w-20 rounded-lg bg-[#0b1215] text-[#14c5bd] px-2 py-1 text-[11px] font-black text-center focus:outline-none"
                    />
                    <select
                      value={part.part_type}
                      onChange={(e) =>
                        updatePart(pIdx, {
                          part_type: e.target.value as PartType,
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-800 focus:border-[#00b8b0] focus:outline-none"
                    >
                      <option value="weightlifting">Weightlifting</option>
                      <option value="metcon">Metcon</option>
                      <option value="gymnastics">Gymnastics</option>
                      <option value="cardio">Cardio / Erg</option>
                      <option value="hybrid_race">Hybrid Race / Sim</option>
                      <option value="running">Running</option>
                    </select>
                  </div>
                  {draftBoard.parts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePart(pIdx)}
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
                      value={part.wod_title}
                      onChange={(e) =>
                        updatePart(pIdx, { wod_title: e.target.value })
                      }
                      placeholder="e.g. Back Squat / Fran"
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {t.today.formatLabel}
                    </label>
                    <input
                      type="text"
                      value={part.format}
                      onChange={(e) =>
                        updatePart(pIdx, { format: e.target.value })
                      }
                      placeholder="AMRAP 15 / 5x3 @ 80%"
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#00b8b0] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Movements Editor */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      {t.today.movementsHeading}
                    </span>
                    <button
                      type="button"
                      onClick={() => addMovement(pIdx)}
                      className="text-[11px] font-extrabold text-[#009690] hover:text-[#007e78] flex items-center gap-0.5"
                    >
                      <Plus className="h-3 w-3" />
                      {t.today.addMovementBtn.replace(/^\+\s*/, "")}
                    </button>
                  </div>

                  {part.movements.map((m, mIdx) => (
                    <div
                      key={mIdx}
                      className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={m.movement}
                          onChange={(e) =>
                            updateMovement(pIdx, mIdx, {
                              movement: e.target.value,
                            })
                          }
                          placeholder="Movement (e.g. Front Squat, Thruster)"
                          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => removeMovement(pIdx, mIdx)}
                          aria-label="Remove movement"
                          className="h-7 w-7 rounded-lg text-slate-400 hover:text-red-600 flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 mb-0.5">
                            Reps
                          </label>
                          <input
                            type="text"
                            value={m.reps ?? ""}
                            onChange={(e) =>
                              updateMovement(pIdx, mIdx, {
                                reps: e.target.value || null,
                              })
                            }
                            placeholder="5x3 / 21-15-9"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 mb-0.5">
                            {t.today.percent1RmShort}
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            value={m.percentage_1rm ?? ""}
                            onChange={(e) =>
                              updateMovement(pIdx, mIdx, {
                                percentage_1rm: e.target.value
                                  ? parseFloat(e.target.value)
                                  : null,
                              })
                            }
                            placeholder="80"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] tabular-nums text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 mb-0.5">
                            {t.today.rxMaleShort}
                          </label>
                          <input
                            type="number"
                            step="any"
                            inputMode="decimal"
                            value={m.rx_weight_male_kg ?? ""}
                            onChange={(e) =>
                              updateMovement(pIdx, mIdx, {
                                rx_weight_male_kg: e.target.value
                                  ? parseFloat(e.target.value)
                                  : null,
                              })
                            }
                            placeholder="43"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] tabular-nums text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 mb-0.5">
                            {t.today.rxFemaleShort}
                          </label>
                          <input
                            type="number"
                            step="any"
                            inputMode="decimal"
                            value={m.rx_weight_female_kg ?? ""}
                            onChange={(e) =>
                              updateMovement(pIdx, mIdx, {
                                rx_weight_female_kg: e.target.value
                                  ? parseFloat(e.target.value)
                                  : null,
                              })
                            }
                            placeholder="30"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] tabular-nums text-slate-900 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Part Summary */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    {t.today.summaryLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={part.raw_summary}
                    onChange={(e) =>
                      updatePart(pIdx, { raw_summary: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#00b8b0] focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addPart}
            className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-[#00b8b0] hover:bg-[#e8fbfa]/50 py-2.5 text-xs font-extrabold text-slate-600 hover:text-[#007e78] transition flex items-center justify-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            {t.today.addPartBtn.replace(/^\+\s*/, "")}
          </button>

          <button
            type="button"
            disabled={analyzing}
            onClick={handleConfirmAnalyze}
            className="w-full h-12 rounded-2xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            {analyzing ? t.today.analyzingPre : t.today.confirmAnalyzeBtn}
          </button>
        </div>
      )}

      {/* STAGE 3: Multi-Part Tactical Game Plan */}
      {plan && (
        <div className="space-y-3">
          {/* Top Summary Header */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {plan.gym_name && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[10px] font-bold">
                      <MapPin className="h-3 w-3 text-[#009690]" />
                      {plan.gym_name}
                    </span>
                  )}
                  {plan.parts.length > 1 && (
                    <span className="rounded-full bg-[#0b1215] text-[#14c5bd] px-2.5 py-0.5 text-[10px] font-black">
                      {plan.parts.length} PARTS
                    </span>
                  )}
                  {plan.is_newcomer && (
                    <span className="rounded-full bg-sky-50 border border-sky-200 text-sky-700 px-2.5 py-0.5 text-[10px] font-bold">
                      {t.today.newcomerBadge}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-black text-slate-950 mt-1 truncate">
                  {plan.class_title || "Today's Game Plan"}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {draftBoard && (
                  <button
                    type="button"
                    onClick={() => setPlan(null)}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#00b8b0] hover:text-[#007e78] text-[11px] font-extrabold flex items-center gap-1"
                    title={t.today.editAndReanalyze}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t.common.edit}
                  </button>
                )}
                <button
                  type="button"
                  onClick={reset}
                  className="h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 flex items-center justify-center"
                  title={t.today.scanAnother}
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Part Switcher Pills (when multi-part class) */}
            {plan.parts.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedPartIdx("all")}
                  className={`rounded-xl px-3 py-1.5 text-xs font-black whitespace-nowrap transition ${
                    selectedPartIdx === "all"
                      ? "bg-[#0b1215] text-[#14c5bd]"
                      : "bg-slate-100 text-slate-600 hover:text-slate-950"
                  }`}
                >
                  {t.today.allPartsTab} ({plan.parts.length})
                </button>
                {plan.parts.map((partPlan, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedPartIdx(idx)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-black whitespace-nowrap transition ${
                      selectedPartIdx === idx
                        ? "bg-[#00b8b0] text-white"
                        : "bg-slate-100 text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {partPlan.extracted.part_label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Per-Part 3-Line Tactical Game Plan Cards */}
          {visiblePlans.map((partPlan, idx) => (
            <div
              key={`${partPlan.extracted.part_label}-${idx}`}
              className="rounded-3xl border-2 border-[#00b8b0]/40 bg-white p-4 shadow-lg shadow-slate-900/5 space-y-3"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="rounded-full bg-[#0b1215] text-[#14c5bd] px-2.5 py-0.5 text-[10px] font-black uppercase">
                    {partPlan.extracted.part_label}
                  </span>
                  <span className="rounded-full bg-[#e8fbfa] text-[#007e78] px-2.5 py-0.5 text-[10px] font-black uppercase">
                    {partPlan.extracted.part_type}
                  </span>
                  <span className="rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[10px] font-bold">
                    {partPlan.extracted.format}
                  </span>
                </div>
                <h4 className="text-lg font-black text-slate-950">
                  {partPlan.extracted.wod_title || "Workout Part"}
                </h4>
                {partPlan.extracted.raw_summary && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {partPlan.extracted.raw_summary}
                  </p>
                )}
              </div>

              {/* Line 1: TARGET LOAD */}
              <div className="rounded-2xl border border-[#00b8b0]/35 bg-[#e8fbfa]/70 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#007e78]">
                  <Dumbbell className="h-3.5 w-3.5 text-[#00b8b0]" />
                  {t.today.targetLoadLabel}
                </div>

                {partPlan.target_load.calculated_weight_display && (
                  <div className="text-3xl font-black text-slate-950 tabular-nums mt-1 leading-none">
                    {partPlan.target_load.calculated_weight_display}
                  </div>
                )}

                <p className="text-sm font-extrabold text-slate-900 mt-1.5">
                  {partPlan.target_load.headline}
                </p>
                {partPlan.target_load.detail && (
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                    {partPlan.target_load.detail}
                  </p>
                )}

                {partPlan.target_load.warning && (
                  <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{partPlan.target_load.warning}</span>
                  </div>
                )}
              </div>

              {/* Line 2: PACING & GHOST PACER */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-sky-700">
                  <Timer className="h-3.5 w-3.5" />
                  {t.today.pacingLabel}
                </div>
                <p className="text-sm font-extrabold text-slate-950 mt-1">
                  {partPlan.pacing_and_ghost.headline}
                </p>
                {partPlan.pacing_and_ghost.strategy && (
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                    {partPlan.pacing_and_ghost.strategy}
                  </p>
                )}

                {partPlan.pacing_and_ghost.ghost_pacer && (
                  <div className="mt-2.5 rounded-xl border border-sky-200 bg-white px-3 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Ghost className="h-4 w-4 text-sky-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-sky-700 uppercase">
                          {t.today.ghostPacerTitle}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {partPlan.pacing_and_ghost.ghost_pacer.wod_title} •{" "}
                          {formatDisplayDate(
                            partPlan.pacing_and_ghost.ghost_pacer.date,
                            lang
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-black text-slate-950 tabular-nums">
                        {partPlan.pacing_and_ghost.ghost_pacer.score_display}
                      </div>
                      <div className="text-[10px] font-bold text-sky-700">
                        {partPlan.pacing_and_ghost.ghost_pacer.level}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Line 3: INJURY ALERT */}
              <div
                className={`rounded-2xl border p-3.5 ${
                  partPlan.injury_alert.has_risk
                    ? "border-amber-300 bg-amber-50"
                    : "border-emerald-200 bg-emerald-50/70"
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider ${
                    partPlan.injury_alert.has_risk
                      ? "text-amber-700"
                      : "text-emerald-700"
                  }`}
                >
                  {partPlan.injury_alert.has_risk ? (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  {t.today.injuryLabel}
                </div>
                <p className="text-sm font-extrabold text-slate-950 mt-1">
                  {partPlan.injury_alert.has_risk
                    ? partPlan.injury_alert.headline
                    : t.today.injuryClear}
                </p>
                {partPlan.injury_alert.has_risk && (
                  <>
                    <p className="text-xs text-amber-900 mt-0.5">
                      {partPlan.injury_alert.detail}
                    </p>
                    {partPlan.injury_alert.substitute && (
                      <div className="mt-2 inline-block rounded-lg bg-amber-200/70 px-2.5 py-1 text-xs font-bold text-amber-950">
                        Sub: {partPlan.injury_alert.substitute}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Acronyms Decoded */}
              {partPlan.extracted.acronyms_decoded &&
                partPlan.extracted.acronyms_decoded.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                      {t.today.acronymsTitle}
                    </div>
                    <div className="space-y-1">
                      {partPlan.extracted.acronyms_decoded.map((item) => (
                        <div key={item.term} className="text-xs text-slate-700">
                          <span className="font-black text-[#009690]">
                            {item.term}:
                          </span>{" "}
                          {item.meaning}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          ))}

          {plan.newcomer_prompt && (
            <div className="rounded-2xl border border-[#00b8b0]/30 bg-[#e8fbfa] p-3 flex items-center gap-2 text-xs font-bold text-[#007e78]">
              <Sparkles className="h-4 w-4 text-[#00b8b0] shrink-0" />
              <span>{plan.newcomer_prompt}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
