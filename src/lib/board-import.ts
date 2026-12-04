import type { AthWorkout, PartType, WorkoutLevel } from "@/types/arilog";

/**
 * Scores sent from a gym's ARIBOARD ("Save to ARILOG").
 * Link: https://log.ari.fit/import#s=<base64url JSON v1>. Keep in step with
 * arifit-member-coach src/lib/board/arilog.ts. Nothing is saved until the athlete confirms.
 */
export interface BoardScoreV1 {
  v: 1;
  src: "ariboard";
  date: string;
  gym: string;
  part: string;
  title: string;
  type: string;
  score: string;
  level: string;
  note: string;
}

const STORAGE_KEY = "arilog_board_import";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function decodeBoardScore(hash: string): BoardScoreV1 | null {
  const match = /(?:^#|&)s=([A-Za-z0-9_-]{1,4000})/.exec(hash);
  if (!match) return null;
  try {
    const binary = atob(match[1].replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    const date = text(raw.date, 10);
    const score = text(raw.score, 40);
    if (raw.v !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !score) return null;
    return {
      v: 1,
      src: "ariboard",
      date,
      gym: text(raw.gym, 80),
      part: text(raw.part, 10),
      title: text(raw.title, 80),
      type: text(raw.type, 20),
      score,
      level: text(raw.level, 20),
      note: text(raw.note, 120),
    };
  } catch {
    return null;
  }
}

export function storePendingImport(score: BoardScoreV1): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), score }));
}

export function readPendingImport(): BoardScoreV1 | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as {
      at?: number;
      score?: BoardScoreV1;
    } | null;
    if (!raw?.score || typeof raw.at !== "number" || Date.now() - raw.at > MAX_AGE_MS) {
      clearPendingImport();
      return null;
    }
    return raw.score;
  } catch {
    clearPendingImport();
    return null;
  }
}

export function clearPendingImport(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function level(value: string): WorkoutLevel {
  const key = value.toLowerCase().replace(/\s+/g, "");
  if (key === "rx+") return "Rx+";
  if (key === "rx") return "Rx";
  return "Scaled";
}

/** Turns a board score into a workout log entry (without uid). */
export function boardScoreToWorkout(
  score: BoardScoreV1,
  unit: AthWorkout["unit"]
): Omit<AthWorkout, "id" | "uid" | "created_at"> {
  const partType: PartType = score.type === "Load" ? "weightlifting" : "metcon";
  const title = score.title || "WOD";
  let display = score.score;
  let numeric = 0;
  const time = /^(\d{1,3}):(\d{2})$/.exec(score.score);
  const rounds = /^(\d{1,3})\s*\+\s*(\d{1,3})$/.exec(score.score);
  const number = /^(\d+(?:\.\d+)?)/.exec(score.score);
  if (score.type === "Time" && time) {
    numeric = Number(time[1]) * 60 + Number(time[2]);
  } else if (score.type === "Rounds+Reps" && rounds) {
    numeric = Number((Number(rounds[1]) + Math.min(Number(rounds[2]), 999) / 1000).toFixed(3));
    display = `${rounds[1]} rds + ${rounds[2]}`;
  } else if (number) {
    numeric = Number(number[1]);
    if (score.type === "Load" && !/[a-z]/i.test(score.score)) display = `${number[1]} ${unit}`;
    if (score.type === "Calories" && !/cal/i.test(score.score)) display = `${number[1]} cal`;
  }
  const mapped = level(score.level);
  const notes = [
    mapped !== score.level && score.level ? score.level : "",
    score.note,
    "ARIBOARD",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    date: score.date,
    gym_name: score.gym,
    wod_title: score.part ? `Part ${score.part}: ${title}` : title,
    part_type: partType,
    movement: title,
    score_display: display,
    score_numeric: numeric,
    reps: null,
    unit,
    level: mapped,
    notes,
    race_details: null,
    run_details: null,
  };
}
