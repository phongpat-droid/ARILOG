import type { PartType, ScoreKind, WeightUnit } from "@/types/arilog";

export interface SkillCategoryGroup {
  id: string;
  labelEn: string;
  labelTh: string;
  skills: readonly string[];
}

export const ATHLETE_SKILL_GROUPS: readonly SkillCategoryGroup[] = [
  {
    id: "gymnastics",
    labelEn: "Gymnastics & Bodyweight",
    labelTh: "ยิมนาสติก & บอดี้เวท",
    skills: [
      "Strict Pull-up",
      "Kipping / Butterfly Pull-up",
      "Chest-to-Bar",
      "Toes-to-Bar",
      "Ring Dip",
      "Bar Muscle-up",
      "Ring Muscle-up",
      "Kipping HSPU",
      "Strict HSPU",
      "Wall Walk",
      "Handstand Walk",
      "Pistol Squat",
      "Rope Climb",
      "Legless Rope Climb",
      "Pegboard",
      "L-Sit / Ring Hold",
    ],
  },
  {
    id: "agility",
    labelEn: "Jump Rope & Plyometrics",
    labelTh: "กระโดดเชือก & ความคล่องแคล่ว",
    skills: [
      "Double-Under",
      "Triple-Under",
      "Crossover",
      "Box Jump (Rx)",
      "Burpee Box Jump-Over",
    ],
  },
  {
    id: "barbell",
    labelEn: "Olympic Lifting & Barbell",
    labelTh: "ยกน้ำหนัก & เทคนิคบาร์เบล",
    skills: [
      "Squat Snatch",
      "Power Snatch",
      "Squat Clean",
      "Power Clean",
      "Split Jerk",
      "Overhead Squat",
      "Kettlebell Snatch",
      "Devil Press / DB Snatch",
    ],
  },
  {
    id: "hybrid_trail",
    labelEn: "Hybrid Race & Trail",
    labelTh: "ทักษะ Hybrid Race & เทรล",
    skills: [
      "Heavy Sled Push / Pull",
      "Wall Ball (Unbroken 25+)",
      "Compromised Running",
      "Erg Pacing (Ski / Row)",
      "Trail Technical Downhill",
      "Trekking Poles (Power Hike)",
    ],
  },
] as const;

export const ATHLETE_SKILL_OPTIONS: readonly string[] =
  ATHLETE_SKILL_GROUPS.flatMap((g) => [...g.skills]);

export const COMMON_STRENGTH_MOVEMENTS = [
  "Back Squat",
  "Front Squat",
  "Deadlift",
  "Clean & Jerk",
  "Power Clean",
  "Snatch",
  "Power Snatch",
  "Bench Press",
  "Strict Press",
  "Push Press",
  "Overhead Squat",
  "Thruster",
] as const;

export const COMMON_BENCHMARK_WODS = [
  "Fran",
  "Grace",
  "Cindy",
  "Murph",
  "Helen",
  "Diane",
  "Annie",
  "DT",
  "Karen",
  "Isabel",
] as const;

export const COMMON_CARDIO_GYM_MOVEMENTS = [
  "5K Run",
  "2K Row",
  "1K Indoor Ski",
  "Air Bike",
  "Pull-up",
  "Toes-to-Bar",
  "Double-Under",
  "Handstand Push-up",
  "Bar Muscle-up",
  "Burpee",
] as const;

export const WOD_FORMATS = [
  "For Time",
  "AMRAP",
  "EMOM",
  "Chipper",
  "Interval",
] as const;

export function getPartLabel(index: number): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (index >= 0 && index < letters.length) {
    return `Part ${letters[index]}`;
  }
  return `Part ${index + 1}`;
}

/**
 * Infers the best user-facing score input kind from a workout's part_type and score string.
 */
export function detectScoreKind(
  partType: PartType,
  scoreDisplay: string,
  scoreNumeric?: number
): ScoreKind {
  const disp = (scoreDisplay || "").trim();
  if (partType === "weightlifting") return "weight";
  if (/\d+:\d{2}/.test(disp)) return "time";
  if (/\b(rds?|rounds?)\b/i.test(disp)) return "amrap";
  if (/\b(m|km|cal|cals?|mi)\b/i.test(disp)) return "distance";
  if (/\b(kg|lbs?)\b/i.test(disp)) return "weight";
  if (/\b(reps?)\b/i.test(disp)) return "reps";
  if (partType === "cardio") return "time";
  if (partType === "gymnastics") return "reps";
  if (scoreNumeric && scoreNumeric >= 60 && !disp) return "time";
  return "time";
}

export function parseTimeFields(
  scoreDisplay: string,
  scoreNumeric: number
): { minutes: string; seconds: string } {
  const match = (scoreDisplay || "").match(/(\d+):(\d{1,2})/);
  if (match) {
    return {
      minutes: String(parseInt(match[1], 10)),
      seconds: String(parseInt(match[2], 10)).padStart(2, "0"),
    };
  }
  if (scoreNumeric > 0) {
    const totalSec = Math.round(scoreNumeric);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return {
      minutes: String(m),
      seconds: String(s).padStart(2, "0"),
    };
  }
  return { minutes: "", seconds: "" };
}

export function buildTimeScore(
  minutesStr: string,
  secondsStr: string
): { score_display: string; score_numeric: number } {
  const m = Math.max(0, parseInt(minutesStr, 10) || 0);
  const s = Math.max(0, parseInt(secondsStr, 10) || 0);
  const totalSec = m * 60 + s;
  if (totalSec === 0 && !minutesStr.trim() && !secondsStr.trim()) {
    return { score_display: "", score_numeric: 0 };
  }
  const normM = Math.floor(totalSec / 60);
  const normS = totalSec % 60;
  return {
    score_display: `${normM}:${String(normS).padStart(2, "0")}`,
    score_numeric: totalSec,
  };
}

export function parseAmrapFields(
  scoreDisplay: string,
  scoreNumeric: number
): { rounds: string; extraReps: string } {
  const match = (scoreDisplay || "").match(
    /(\d+)\s*(?:rds?|rounds?)(?:\s*\+\s*(\d+))?/i
  );
  if (match) {
    return {
      rounds: match[1],
      extraReps: match[2] || "",
    };
  }
  if (scoreNumeric > 0) {
    const rounds = Math.floor(scoreNumeric);
    const frac = Math.round((scoreNumeric - rounds) * 1000);
    return {
      rounds: String(rounds),
      extraReps: frac > 0 ? String(frac) : "",
    };
  }
  return { rounds: "", extraReps: "" };
}

export function buildAmrapScore(
  roundsStr: string,
  extraRepsStr: string
): { score_display: string; score_numeric: number } {
  const rounds = Math.max(0, parseInt(roundsStr, 10) || 0);
  const extra = Math.max(0, parseInt(extraRepsStr, 10) || 0);
  if (rounds === 0 && extra === 0 && !roundsStr.trim() && !extraRepsStr.trim()) {
    return { score_display: "", score_numeric: 0 };
  }
  const display =
    extra > 0 ? `${rounds} rds + ${extra}` : `${rounds} rds`;
  const numeric = Number((rounds + Math.min(extra, 999) / 1000).toFixed(3));
  return { score_display: display, score_numeric: numeric };
}

export function buildWeightScore(
  weight: number,
  unit: WeightUnit,
  reps: number | null
): { score_display: string; score_numeric: number } {
  if (!weight || weight <= 0) {
    return { score_display: "", score_numeric: 0 };
  }
  const wText = Number.isInteger(weight) ? String(weight) : String(weight);
  const display =
    reps && reps > 1 ? `${wText} ${unit} × ${reps}` : `${wText} ${unit}`;
  return { score_display: display, score_numeric: weight };
}

export function parseDistanceUnit(scoreDisplay: string): "m" | "km" | "cal" {
  const lower = (scoreDisplay || "").toLowerCase();
  if (lower.includes("km")) return "km";
  if (lower.includes("cal")) return "cal";
  return "m";
}
