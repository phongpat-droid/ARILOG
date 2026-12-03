import type { AthWorkout, StrengthRecord, WeightUnit } from "@/types/arilog";

const KG_TO_LBS = 2.2046226218;

export function kgToLbs(kg: number): number {
  return kg * KG_TO_LBS;
}

export function lbsToKg(lbs: number): number {
  return lbs / KG_TO_LBS;
}

export function convertWeight(
  value: number,
  from: WeightUnit,
  to: WeightUnit
): number {
  if (from === to) return value;
  return from === "kg" ? kgToLbs(value) : lbsToKg(value);
}

/**
 * Rounds barbell loads sensibly: 0.5 kg steps for kg, 1 lb steps (or 2.5 when >20) for lbs.
 */
export function roundBarbellWeight(value: number, unit: WeightUnit): number {
  if (unit === "kg") {
    return Math.round(value * 2) / 2;
  }
  return Math.round(value);
}

export function formatWeight(value: number, unit: WeightUnit): string {
  const rounded = roundBarbellWeight(value, unit);
  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${formatted} ${unit}`;
}

/**
 * Epley Estimated 1RM formula: Weight * (1 + Reps / 30).
 */
export function estimate1RM(weight: number, reps: number | null | undefined): number {
  const r = !reps || reps <= 1 ? 1 : reps;
  if (r === 1) return weight;
  return weight * (1 + r / 30);
}

/**
 * Checks if a YYYY-MM-DD record is older than 6 months (~183 days).
 */
export function isStalePR(dateStr: string): boolean {
  const parsed = new Date(`${dateStr}T00:00:00Z`).getTime();
  if (Number.isNaN(parsed)) return false;
  const sixMonthsMs = 183 * 24 * 60 * 60 * 1000;
  return Date.now() - parsed > sixMonthsMs;
}

export function normalizeMovementKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Aggregates best 1RM (actual or Epley estimated) per weightlifting movement.
 */
export function buildStrengthRecords(
  workouts: AthWorkout[],
  preferredUnit: WeightUnit
): StrengthRecord[] {
  const map = new Map<
    string,
    {
      displayName: string;
      best1RmKg: number;
      sourceWeightKg: number;
      sourceReps: number;
      date: string;
      workoutId: string;
      count: number;
    }
  >();

  for (const w of workouts) {
    if (w.part_type !== "weightlifting") continue;
    if (!w.movement || !w.score_numeric || w.score_numeric <= 0) continue;

    const key = normalizeMovementKey(w.movement);
    const weightKg = convertWeight(w.score_numeric, w.unit || "kg", "kg");
    const reps = w.reps && w.reps > 0 ? w.reps : 1;
    const est1RmKg = estimate1RM(weightKg, reps);

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        displayName: w.movement.trim(),
        best1RmKg: est1RmKg,
        sourceWeightKg: weightKg,
        sourceReps: reps,
        date: w.date,
        workoutId: w.id,
        count: 1,
      });
    } else {
      existing.count += 1;
      if (
        est1RmKg > existing.best1RmKg ||
        (Math.abs(est1RmKg - existing.best1RmKg) < 0.01 && w.date > existing.date)
      ) {
        existing.best1RmKg = est1RmKg;
        existing.sourceWeightKg = weightKg;
        existing.sourceReps = reps;
        existing.date = w.date;
        existing.workoutId = w.id;
        existing.displayName = w.movement.trim();
      }
    }
  }

  return Array.from(map.values())
    .map((item) => {
      const display1Rm = roundBarbellWeight(
        convertWeight(item.best1RmKg, "kg", preferredUnit),
        preferredUnit
      );
      const sourceDisplay = roundBarbellWeight(
        convertWeight(item.sourceWeightKg, "kg", preferredUnit),
        preferredUnit
      );
      return {
        movement: item.displayName,
        best_1rm_kg: item.best1RmKg,
        best_1rm_display: display1Rm,
        unit: preferredUnit,
        source_weight: sourceDisplay,
        source_reps: item.sourceReps,
        is_estimated: item.sourceReps > 1,
        date: item.date,
        is_stale: isStalePR(item.date),
        workout_id: item.workoutId,
        history_count: item.count,
      };
    })
    .sort((a, b) => b.best_1rm_kg - a.best_1rm_kg);
}

/**
 * Generates standard 50% - 95% barbell load table.
 */
export function buildPercentageTable(
  oneRmDisplay: number,
  unit: WeightUnit
): { percent: number; weight: number; formatted: string }[] {
  const percents = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50];
  return percents.map((percent) => {
    const raw = (oneRmDisplay * percent) / 100;
    const weight = roundBarbellWeight(raw, unit);
    return {
      percent,
      weight,
      formatted: formatWeight(weight, unit),
    };
  });
}

/**
 * Standard RTS (Reactive Training Systems) RPE percentage table (% of 1RM)
 * Rows = Reps (1..10), Columns = RPE (10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6)
 */
const RPE_PERCENT_TABLE: Record<number, Record<number, number>> = {
  1: { 10: 1.0, 9.5: 0.978, 9: 0.955, 8.5: 0.939, 8: 0.922, 7.5: 0.907, 7: 0.892, 6.5: 0.878, 6: 0.863 },
  2: { 10: 0.955, 9.5: 0.939, 9: 0.922, 8.5: 0.907, 8: 0.892, 7.5: 0.878, 7: 0.863, 6.5: 0.85, 6: 0.837 },
  3: { 10: 0.922, 9.5: 0.907, 9: 0.892, 8.5: 0.878, 8: 0.863, 7.5: 0.85, 7: 0.837, 6.5: 0.824, 6: 0.811 },
  4: { 10: 0.892, 9.5: 0.878, 9: 0.863, 8.5: 0.85, 8: 0.837, 7.5: 0.824, 7: 0.811, 6.5: 0.799, 6: 0.786 },
  5: { 10: 0.863, 9.5: 0.85, 9: 0.837, 8.5: 0.824, 8: 0.811, 7.5: 0.799, 7: 0.786, 6.5: 0.774, 6: 0.762 },
  6: { 10: 0.837, 9.5: 0.824, 9: 0.811, 8.5: 0.799, 8: 0.786, 7.5: 0.774, 7: 0.762, 6.5: 0.751, 6: 0.739 },
  7: { 10: 0.811, 9.5: 0.799, 9: 0.786, 8.5: 0.774, 8: 0.762, 7.5: 0.751, 7: 0.739, 6.5: 0.723, 6: 0.707 },
  8: { 10: 0.786, 9.5: 0.774, 9: 0.762, 8.5: 0.751, 8: 0.739, 7.5: 0.723, 7: 0.707, 6.5: 0.694, 6: 0.68 },
  9: { 10: 0.762, 9.5: 0.751, 9: 0.739, 8.5: 0.723, 8: 0.707, 7.5: 0.694, 7: 0.68, 6.5: 0.667, 6: 0.653 },
  10: { 10: 0.739, 9.5: 0.723, 9: 0.707, 8.5: 0.694, 8: 0.68, 7.5: 0.667, 7: 0.653, 6.5: 0.64, 6: 0.626 },
};

export function calculateRpeWeight(
  oneRmDisplay: number,
  reps: number,
  rpe: number,
  unit: WeightUnit
): { percent: number; weight: number; formatted: string } {
  const clampedReps = Math.min(10, Math.max(1, Math.round(reps)));
  const clampedRpe = Math.min(10, Math.max(6, Math.round(rpe * 2) / 2));
  const ratio = RPE_PERCENT_TABLE[clampedReps]?.[clampedRpe] ?? 0.8;
  const weight = roundBarbellWeight(oneRmDisplay * ratio, unit);
  return {
    percent: Math.round(ratio * 100),
    weight,
    formatted: formatWeight(weight, unit),
  };
}

/**
 * Determines if a new workout entry sets a Personal Record (PR) compared to existing logs.
 */
export function isNewPersonalRecord(
  candidate: Pick<
    AthWorkout,
    "part_type" | "movement" | "wod_title" | "score_numeric" | "reps" | "unit" | "score_display"
  >,
  existingWorkouts: AthWorkout[]
): boolean {
  if (!candidate.score_numeric || candidate.score_numeric <= 0) return false;

  if (candidate.part_type === "weightlifting") {
    const key = normalizeMovementKey(candidate.movement);
    const matching = existingWorkouts.filter(
      (w) =>
        w.part_type === "weightlifting" &&
        normalizeMovementKey(w.movement) === key &&
        w.score_numeric > 0
    );
    if (matching.length === 0) return true;

    const candidate1RmKg = estimate1RM(
      convertWeight(candidate.score_numeric, candidate.unit, "kg"),
      candidate.reps
    );
    const prevMaxKg = Math.max(
      ...matching.map((w) =>
        estimate1RM(convertWeight(w.score_numeric, w.unit, "kg"), w.reps)
      )
    );
    return candidate1RmKg > prevMaxKg + 0.05;
  }

  // For Metcon / Gymnastics / Cardio: compare by normalized wod_title (if non-empty) or movement
  const titleKey = normalizeMovementKey(candidate.wod_title || candidate.movement);
  if (!titleKey) return false;

  const matching = existingWorkouts.filter(
    (w) =>
      w.part_type === candidate.part_type &&
      normalizeMovementKey(w.wod_title || w.movement) === titleKey &&
      w.score_numeric > 0
  );
  if (matching.length === 0) return false; // Only badge PR on repeat benchmark/metcon

  const looksLikeTime = /\d+:\d{2}/.test(candidate.score_display);
  if (looksLikeTime) {
    // Faster time (lower seconds) is better
    const bestPrev = Math.min(...matching.map((w) => w.score_numeric));
    return candidate.score_numeric < bestPrev;
  }

  const bestPrev = Math.max(...matching.map((w) => w.score_numeric));
  return candidate.score_numeric > bestPrev;
}
