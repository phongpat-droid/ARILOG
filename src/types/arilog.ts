import type { StripeSubscriptionState } from "@/lib/billing-config";

export type WeightUnit = "kg" | "lbs";
export type Language = "en" | "th";
export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type Gender = "male" | "female" | "other" | "prefer_not_to_say";
export type SubscriptionTier = "trial" | "free" | "pro" | "lifetime_vip";
export type PartType =
  | "weightlifting"
  | "metcon"
  | "gymnastics"
  | "cardio"
  | "hybrid_race"
  | "running";
export type WorkoutLevel = "Rx" | "Scaled" | "Rx+";
export type CurrencyCode = "thb" | "usd";
export type BillingInterval = "month" | "year";
export type TrainingGoal =
  | "strength"
  | "recomp"
  | "competition"
  | "gymnastics"
  | "endurance"
  | "general_fitness";

export type TrainingDiscipline =
  | "functional_fitness"
  | "weightlifting"
  | "hybrid_race"
  | "running";

export type RacePresetId =
  | "hybrid_8"
  | "ten_zone"
  | "functional_throwdown"
  | "custom_race";

export type RunType =
  | "easy"
  | "tempo"
  | "interval"
  | "long_run"
  | "compromised"
  | "race";

export type RunSurface = "road" | "trail";
export type TrailTerrain = "runnable" | "moderate" | "technical";

export type ScoreKind = "weight" | "time" | "amrap" | "reps" | "distance";

export interface WorkoutStationSplit {
  name: string;
  target: string; // e.g. "50m @ 152kg", "1000m", "Event 1: For Time"
  time_display: string; // e.g. "03:45" or "145 reps"
  time_sec: number | null;
  status: "rx" | "scaled" | "modified";
  notes?: string;
}

export interface RaceDetails {
  preset: RacePresetId;
  sub_format?: string; // e.g. "Full 8 Stations", "Half Sim (4)", "10-Zone 5K", "Qualifier"
  division?: string; // e.g. "Open", "Pro", "Doubles", "Relay", "Rx", "Intermediate", "Scaled", "Team"
  is_competition: boolean;
  run_between_m?: number | null;
  total_stations: number;
  splits: WorkoutStationSplit[];
}

export interface RunDetails {
  run_type: RunType;
  surface?: RunSurface;
  distance_km: number;
  duration_sec: number;
  pace_per_km: string; // e.g. "4:45 /km"
  avg_hr?: number | null;
  elevation_m?: number | null;
  terrain?: TrailTerrain | null;
  uses_poles?: boolean | null;
  rpe?: number | null;
  race_name?: string;
}

export interface AiScanUsage {
  month: string; // YYYY-MM (UTC)
  count: number;
}

export interface CachedCoachInsight {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  progression_plan: string[];
  language: Language;
  updated_at: string; // ISO UTC string on client
}

export interface AthUser {
  uid: string;
  email: string | null;
  display_name: string;
  board_aliases: string[];
  home_gym: string;
  preferred_unit: WeightUnit;
  preferred_lang: Language;
  timezone: string;
  experience_level: ExperienceLevel;
  bodyweight: number | null;
  height_cm: number | null;
  body_fat_pct: number | null;
  birth_year: number | null;
  training_goal: TrainingGoal;
  training_days_per_week: number | null;
  disciplines: TrainingDiscipline[];
  target_race_name: string;
  target_race_date: string | null; // YYYY-MM-DD
  skills: string[];
  gender: Gender;
  injury_notes: string;
  onboarding_completed: boolean;
  subscription_tier: SubscriptionTier;
  trial_ends_at: string; // ISO UTC string
  promo_code_used: string | null;
  stripe_customer_id: string | null;
  /** Written by the Stripe webhook only. */
  stripe_subscription: StripeSubscriptionState | null;
  ai_scan_usage: AiScanUsage;
  cached_coach_insight: CachedCoachInsight | null;
  connected_gym_code: string | null;
  created_at: string; // ISO UTC string
  updated_at: string; // ISO UTC string
}

export interface AthWorkout {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD in user's local timezone
  created_at: string; // ISO UTC string
  gym_name: string;
  wod_title: string;
  part_type: PartType;
  movement: string; // Normalized standard English movement name
  score_display: string;
  score_numeric: number;
  reps: number | null;
  unit: WeightUnit;
  level: WorkoutLevel;
  is_pr?: boolean;
  notes: string;
  race_details?: RaceDetails | null;
  run_details?: RunDetails | null;
}

export interface PreWodMovementExtracted {
  movement: string; // Normalized English name
  percentage_1rm: number | null;
  reps: string | null;
  rx_weight_male_kg: number | null;
  rx_weight_female_kg: number | null;
  rx_weight_raw: string | null;
}

export interface PreWodPartExtracted {
  part_label: string; // e.g., "Part A", "Part B", "Part C", "Part D"
  wod_title: string;
  part_type: PartType;
  format: string; // e.g., "AMRAP 15", "For Time", "5x3 Strength", "8-Station Sim"
  time_cap: string | null;
  movements: PreWodMovementExtracted[];
  acronyms_decoded?: { term: string; meaning: string }[];
  raw_summary: string;
}

export type PreWodExtracted = PreWodPartExtracted;

export interface PreWodBoardExtracted {
  gym_name: string;
  class_title: string;
  parts: PreWodPartExtracted[];
}

export interface PartTacticalGamePlan {
  extracted: PreWodPartExtracted;
  target_load: {
    headline: string;
    detail: string;
    calculated_weight_display: string | null;
    warning: string | null;
  };
  pacing_and_ghost: {
    headline: string;
    strategy: string;
    ghost_pacer: {
      wod_title: string;
      date: string;
      score_display: string;
      level: WorkoutLevel;
    } | null;
  };
  injury_alert: {
    has_risk: boolean;
    headline: string;
    detail: string;
    substitute: string | null;
  };
}

export interface TacticalGamePlan {
  is_newcomer: boolean;
  gym_name: string;
  class_title: string;
  parts: PartTacticalGamePlan[];
  newcomer_prompt: string | null;
}

export interface RaceStationPlanItem {
  station: string;
  target_pace_or_time: string;
  strategy: string;
}

export interface RaceGamePlan {
  plan_kind: "hybrid_race" | "running";
  title: string;
  subtitle: string;
  estimated_finish_time: string;
  headline_strategy: string;
  run_or_engine_pacing: string;
  station_plans: RaceStationPlanItem[];
  bottleneck_warning: string | null;
  fatigue_and_fueling: string;
  injury_alert: {
    has_risk: boolean;
    headline: string;
    detail: string;
    substitute: string | null;
  };
  ghost_pacer: {
    title: string;
    date: string;
    score_display: string;
    level: WorkoutLevel;
  } | null;
}

export interface PostWodExtractedEntry {
  part_label?: string;
  matched_alias: string | null;
  gym_name: string;
  wod_title: string;
  part_type: PartType;
  movement: string;
  score_display: string;
  score_numeric: number;
  reps: number | null;
  unit: WeightUnit;
  level: WorkoutLevel;
  notes: string;
  race_details?: RaceDetails | null;
  run_details?: RunDetails | null;
}

export interface StrengthRecord {
  movement: string;
  best_1rm_kg: number;
  best_1rm_display: number;
  unit: WeightUnit;
  source_weight: number;
  source_reps: number;
  is_estimated: boolean;
  date: string;
  is_stale: boolean;
  workout_id: string;
  history_count: number;
}
