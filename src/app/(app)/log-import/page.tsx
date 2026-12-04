"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useWorkouts } from "@/contexts/WorkoutsContext";
import { isNewPersonalRecord } from "@/lib/fitness-math";
import {
  boardScoreToWorkout,
  clearPendingImport,
  readPendingImport,
  type BoardScoreV1,
} from "@/lib/board-import";

/** Confirms a score sent from a gym's ARIBOARD before it goes into the athlete's log. */
export default function LogImportPage() {
  const router = useRouter();
  const { t } = useI18n();
  const { profile } = useAuth();
  const { workouts, addWorkout } = useWorkouts();
  const [score, setScore] = useState<BoardScoreV1 | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setScore(readPendingImport());
    setReady(true);
  }, []);

  if (!ready) return null;

  if (saved) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-sm">
        <p className="text-base font-black text-slate-950">{t.boardImport.saved}</p>
        <Link
          href="/today"
          className="mt-4 inline-flex rounded-xl bg-[#009e96] px-4 py-2.5 text-sm font-black text-white hover:bg-[#00857e]"
        >
          {t.boardImport.viewLog}
        </Link>
      </div>
    );
  }

  if (!score) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-5 text-center text-sm font-bold text-slate-700 shadow-sm">
        {t.boardImport.invalid}
      </div>
    );
  }

  const workout = boardScoreToWorkout(score, profile?.preferred_unit ?? "kg");
  const rows: [string, string][] = [
    [t.boardImport.gym, score.gym],
    [t.boardImport.date, score.date],
    [t.boardImport.workout, workout.wod_title],
    [t.boardImport.score, workout.score_display],
    [t.boardImport.level, score.level || workout.level],
    [t.boardImport.note, score.note],
  ];

  async function save() {
    if (!score) return;
    setSaving(true);
    setError(null);
    try {
      await addWorkout({ ...workout, is_pr: isNewPersonalRecord(workout, workouts) });
      clearPendingImport();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    clearPendingImport();
    router.replace("/today");
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <h1 className="text-base font-black text-slate-950">{t.boardImport.title}</h1>
      <p className="mt-1 text-xs font-semibold text-slate-600">{t.boardImport.subtitle}</p>
      <dl className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
              <dt className="text-xs font-bold text-slate-500">{label}</dt>
              <dd className="text-right text-sm font-black text-slate-900 break-words">{value}</dd>
            </div>
          ))}
      </dl>
      {error && <p className="mt-3 text-xs font-bold text-red-600">{error}</p>}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={cancel}
          disabled={saving}
          className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {t.boardImport.cancel}
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="flex-1 rounded-xl bg-[#009e96] px-4 py-2.5 text-sm font-black text-white hover:bg-[#00857e] disabled:opacity-50"
        >
          {saving ? t.common.saving : t.boardImport.save}
        </button>
      </div>
    </div>
  );
}
