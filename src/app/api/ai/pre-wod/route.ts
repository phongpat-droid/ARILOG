import { NextResponse } from "next/server";
import { MAX_IMAGE_CHARS, apiErrorResponse, assertMaxSize } from "@/lib/api-errors";
import { Type, type Schema } from "@google/genai";
import { verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import {
  consumeDailyAnalysis,
  refundScan,
  fetchUserWorkoutsServer,
  formatAthleteProfileForPrompt,
  verifyProAndConsumeScan,
  verifyProOnly,
} from "@/lib/server-access";
import {
  generateJsonWithFallback,
  parseBase64Image,
} from "@/lib/gemini";
import {
  buildStrengthRecords,
  convertWeight,
  formatWeight,
  normalizeMovementKey,
} from "@/lib/fitness-math";
import { getPartLabel } from "@/lib/score-utils";
import { calculateEffortKm } from "@/lib/race-presets";
import type {
  PartTacticalGamePlan,
  PartType,
  PreWodBoardExtracted,
  PreWodMovementExtracted,
  PreWodPartExtracted,
  RaceGamePlan,
  RacePresetId,
  RunSurface,
  RunType,
  TacticalGamePlan,
  TrailTerrain,
} from "@/types/arilog";

interface RacePlanRequestPayload {
  planKind: "hybrid_race" | "running";
  preset?: RacePresetId;
  division?: string;
  subFormat?: string;
  isCompetition?: boolean;
  runBetweenM?: number;
  stations?: { name: string; target: string }[];
  surface?: RunSurface;
  runType?: RunType;
  distanceKm?: number;
  elevationGainM?: number | null;
  terrain?: TrailTerrain | null;
  usesPoles?: boolean | null;
  cutoffTime?: string | null;
  eventTitle?: string;
  targetTime?: string;
  extraNotes?: string;
}

interface GeminiRacePlanResponse {
  title: string;
  subtitle: string;
  estimated_finish_time: string;
  headline_strategy: string;
  run_or_engine_pacing: string;
  station_plans: {
    station: string;
    target_pace_or_time: string;
    strategy: string;
  }[];
  bottleneck_warning: string | null;
  fatigue_and_fueling: string;
  injury_has_risk: boolean;
  injury_headline: string;
  injury_detail: string;
  injury_substitute: string | null;
}

interface GeminiExtractBoardResponse {
  gym_name?: string;
  class_title?: string;
  parts?: Partial<PreWodPartExtracted>[];
}

interface GeminiPartAnalysis {
  part_index: number;
  target_load_headline: string;
  target_load_detail: string;
  pacing_headline: string;
  pacing_strategy: string;
  injury_has_risk: boolean;
  injury_headline: string;
  injury_detail: string;
  injury_substitute: string | null;
  acronyms_decoded?: { term: string; meaning: string }[];
}

interface GeminiAnalyzeBoardResponse {
  part_plans: GeminiPartAnalysis[];
}

const PRE_WOD_EXTRACT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    gym_name: { type: Type.STRING },
    class_title: { type: Type.STRING },
    parts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          part_label: { type: Type.STRING },
          wod_title: { type: Type.STRING },
          part_type: {
            type: Type.STRING,
            enum: [
              "weightlifting",
              "metcon",
              "gymnastics",
              "cardio",
              "hybrid_race",
              "running",
            ],
          },
          format: { type: Type.STRING },
          time_cap: { type: Type.STRING, nullable: true },
          movements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                movement: { type: Type.STRING },
                percentage_1rm: { type: Type.NUMBER, nullable: true },
                reps: { type: Type.STRING, nullable: true },
                rx_weight_male_kg: { type: Type.NUMBER, nullable: true },
                rx_weight_female_kg: { type: Type.NUMBER, nullable: true },
                rx_weight_raw: { type: Type.STRING, nullable: true },
              },
              required: ["movement"],
            },
          },
          acronyms_decoded: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                meaning: { type: Type.STRING },
              },
              required: ["term", "meaning"],
            },
          },
          raw_summary: { type: Type.STRING },
        },
        required: ["part_label", "wod_title", "part_type", "format", "movements", "raw_summary"],
      },
    },
  },
  required: ["class_title", "parts"],
};

const PRE_WOD_ANALYZE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    part_plans: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          part_index: { type: Type.INTEGER },
          target_load_headline: { type: Type.STRING },
          target_load_detail: { type: Type.STRING },
          pacing_headline: { type: Type.STRING },
          pacing_strategy: { type: Type.STRING },
          injury_has_risk: { type: Type.BOOLEAN },
          injury_headline: { type: Type.STRING },
          injury_detail: { type: Type.STRING },
          injury_substitute: { type: Type.STRING, nullable: true },
          acronyms_decoded: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                meaning: { type: Type.STRING },
              },
              required: ["term", "meaning"],
            },
          },
        },
        required: [
          "part_index",
          "target_load_headline",
          "target_load_detail",
          "pacing_headline",
          "pacing_strategy",
          "injury_has_risk",
          "injury_headline",
          "injury_detail",
        ],
      },
    },
  },
  required: ["part_plans"],
};

const RACE_PLAN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    estimated_finish_time: { type: Type.STRING },
    headline_strategy: { type: Type.STRING },
    run_or_engine_pacing: { type: Type.STRING },
    station_plans: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          station: { type: Type.STRING },
          target_pace_or_time: { type: Type.STRING },
          strategy: { type: Type.STRING },
        },
        required: ["station", "target_pace_or_time", "strategy"],
      },
    },
    bottleneck_warning: { type: Type.STRING, nullable: true },
    fatigue_and_fueling: { type: Type.STRING },
    injury_has_risk: { type: Type.BOOLEAN },
    injury_headline: { type: Type.STRING },
    injury_detail: { type: Type.STRING },
    injury_substitute: { type: Type.STRING, nullable: true },
  },
  required: [
    "title",
    "subtitle",
    "estimated_finish_time",
    "headline_strategy",
    "run_or_engine_pacing",
    "station_plans",
    "fatigue_and_fueling",
    "injury_has_risk",
    "injury_headline",
    "injury_detail",
  ],
};

function normalizePartType(raw: unknown): PartType {
  const s = String(raw || "").toLowerCase().trim();
  if (s === "weightlifting" || s === "strength" || s === "lifting") {
    return "weightlifting";
  }
  if (s === "gymnastics" || s === "skill") return "gymnastics";
  if (s === "hybrid_race" || s === "race" || s === "sim") return "hybrid_race";
  if (s === "running" || s === "run") return "running";
  if (s === "cardio" || s === "conditioning" || s === "endurance") {
    return "cardio";
  }
  return "metcon";
}

function toOptionalNum(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim()) {
    const n = parseFloat(val);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function sanitizeMovement(rawInput: unknown): PreWodMovementExtracted {
  if (typeof rawInput === "string") {
    return {
      movement: rawInput.trim(),
      percentage_1rm: null,
      reps: null,
      rx_weight_male_kg: null,
      rx_weight_female_kg: null,
      rx_weight_raw: null,
    };
  }
  const raw = (rawInput || {}) as Record<string, unknown>;
  const name = String(
    raw.movement || raw.name || raw.exercise || raw.title || ""
  ).trim();
  return {
    movement: name,
    percentage_1rm: toOptionalNum(raw.percentage_1rm ?? raw.percent_1rm),
    reps:
      raw.reps != null && String(raw.reps).trim()
        ? String(raw.reps).trim()
        : null,
    rx_weight_male_kg: toOptionalNum(raw.rx_weight_male_kg),
    rx_weight_female_kg: toOptionalNum(raw.rx_weight_female_kg),
    rx_weight_raw:
      raw.rx_weight_raw != null && String(raw.rx_weight_raw).trim()
        ? String(raw.rx_weight_raw).trim()
        : null,
  };
}

function sanitizeBoard(
  rawInput: unknown,
  defaultHomeGym: string
): PreWodBoardExtracted {
  // Defensively unwrap if model returned an array or wrapped object
  let container: Record<string, unknown> = {};
  let rawPartsList: unknown[] = [];

  if (Array.isArray(rawInput)) {
    rawPartsList = rawInput;
  } else if (rawInput && typeof rawInput === "object") {
    const obj = rawInput as Record<string, unknown>;
    const inner =
      (obj.board && typeof obj.board === "object"
        ? (obj.board as Record<string, unknown>)
        : null) ||
      (obj.extracted && typeof obj.extracted === "object"
        ? (obj.extracted as Record<string, unknown>)
        : null) ||
      obj;
    container = inner;

    const candidateList =
      inner.parts ?? inner.workouts ?? inner.sections ?? obj.parts;
    if (Array.isArray(candidateList) && candidateList.length > 0) {
      rawPartsList = candidateList;
    } else if (inner.movements || inner.wod_title || inner.raw_summary) {
      // Single-part flat object fallback
      rawPartsList = [inner];
    }
  }

  if (rawPartsList.length === 0) {
    rawPartsList = [{}];
  }

  const parts: PreWodPartExtracted[] = rawPartsList.map((item, idx) => {
    const p = (item && typeof item === "object"
      ? item
      : {}) as Record<string, unknown>;
    const rawMovs = p.movements ?? p.exercises;
    const rawAcronyms = p.acronyms_decoded;
    return {
      part_label: String(p.part_label || p.label || "").trim() || getPartLabel(idx),
      wod_title:
        String(p.wod_title || p.title || p.name || "").trim() ||
        `Workout ${getPartLabel(idx)}`,
      part_type: normalizePartType(p.part_type ?? p.type ?? p.category),
      format: String(p.format || "").trim() || "Class WOD",
      time_cap:
        p.time_cap != null && String(p.time_cap).trim()
          ? String(p.time_cap).trim()
          : null,
      movements: Array.isArray(rawMovs)
        ? rawMovs
            .map((m) => sanitizeMovement(m))
            .filter((m) => m.movement.length > 0)
        : [],
      acronyms_decoded: Array.isArray(rawAcronyms)
        ? rawAcronyms
            .filter(
              (a): a is { term: string; meaning: string } =>
                Boolean(a && typeof a === "object" && "term" in a && "meaning" in a)
            )
            .map((a) => ({ term: String(a.term), meaning: String(a.meaning) }))
        : [],
      raw_summary: String(
        p.raw_summary || p.summary || p.description || p.workout_text || ""
      ).trim(),
    };
  });

  const gymFromBoard = String(container.gym_name || "").trim();
  return {
    gym_name: gymFromBoard || defaultHomeGym,
    class_title:
      String(container.class_title || container.title || "").trim() ||
      parts[0]?.wod_title ||
      "Today's Class",
    parts,
  };
}

export async function POST(request: Request) {
  let charged: { uid: string; month: string } | null = null;
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const body = (await request.json()) as {
      mode?: "extract" | "extract_text" | "analyze" | "race_plan";
      imageBase64?: string;
      workoutText?: string;
      board?: PreWodBoardExtracted;
      raceRequest?: RacePlanRequestPayload;
      lang?: "en" | "th";
    };

    assertMaxSize(body.imageBase64, MAX_IMAGE_CHARS);
    assertMaxSize(body.workoutText, 5000);
    assertMaxSize(body.board, 30000);
    assertMaxSize(body.raceRequest, 10000);

    const mode =
      body.mode ||
      (body.raceRequest
        ? "race_plan"
        : body.workoutText
        ? "extract_text"
        : body.board
        ? "analyze"
        : "extract");

    // -------------------------------------------------------------------------
    // MODE A: EXTRACT FROM TEXT (Pasted WOD / Solo Workout -> multi-part editable draft; 1 scan)
    // -------------------------------------------------------------------------
    if (mode === "extract_text") {
      const rawText = (body.workoutText || "").trim();
      if (!rawText) {
        return NextResponse.json(
          { error: "Please paste or type your workout text." },
          { status: 400 }
        );
      }

      const user = await verifyProAndConsumeScan(decoded.uid);
      charged = { uid: decoded.uid, month: user.ai_scan_usage.month };
      const lang = body.lang || user.preferred_lang || "en";
      const responseLangName = lang === "th" ? "Thai (ภาษาไทย)" : "English";

      const textExtractPrompt = `You are ARILOG, an expert Functional Fitness, Hybrid Race & Weightlifting workout parser.
Parse the pasted/typed workout text below (it may be in ANY language, shorthand, or copied from chat/LINE/gym app).

CRITICAL RULES:
1. MULTI-PART SESSIONS: If the text contains multiple distinct parts (e.g., Part A Strength, Part B Gymnastics, Part C Metcon, Part D Finisher), split EVERY distinct workout section into its own entry in "parts[]" ("Part A", "Part B", "Part C", ...).
2. Normalize every movement name in "parts[].movements[].movement" to standard English.
3. Convert lbs Rx weights to kg (rounded to nearest 0.5 kg) for "rx_weight_male_kg" and "rx_weight_female_kg", keeping original string in "rx_weight_raw".
4. Extract any percentage of 1RM (e.g., "@ 80%" -> percentage_1rm: 80).
5. Write "raw_summary" and "acronyms_decoded[].meaning" in ${responseLangName}. Avoid protected third-party brand trademarks.

WORKOUT TEXT:
${rawText}

Return STRICT JSON matching the schema.`;

      const parsed = await generateJsonWithFallback<GeminiExtractBoardResponse>({
        contents: [{ role: "user", parts: [{ text: textExtractPrompt }] }],
        temperature: 0.1,
        responseSchema: PRE_WOD_EXTRACT_SCHEMA,
      });

      const board = sanitizeBoard(parsed, user.home_gym || "");

      return NextResponse.json({
        mode: "extract",
        board,
        scans_used: user.ai_scan_usage.count,
      });
    }

    // -------------------------------------------------------------------------
    // MODE B: RACE / RUN PACING PLAN (Hybrid Race, 10-Zone, Throwdown, or Road Race; 1 scan)
    // -------------------------------------------------------------------------
    if (mode === "race_plan") {
      const req = body.raceRequest;
      if (!req) {
        return NextResponse.json(
          { error: "Missing race or run planning parameters." },
          { status: 400 }
        );
      }

      const user = await verifyProAndConsumeScan(decoded.uid);
      charged = { uid: decoded.uid, month: user.ai_scan_usage.month };
      const workouts = await fetchUserWorkoutsServer(decoded.uid);
      const lang = body.lang || user.preferred_lang || "en";
      const unit = user.preferred_unit || "kg";
      const responseLangName = lang === "th" ? "Thai (ภาษาไทย)" : "English";

      const strengthRecords = buildStrengthRecords(workouts, unit);
      const compactPrContext =
        strengthRecords.length > 0
          ? strengthRecords
              .slice(0, 15)
              .map((r) => `${r.movement}: 1RM ${r.best_1rm_display} ${r.unit}`)
              .join("; ")
          : "None recorded yet";

      const runLogs = workouts
        .filter((w) => w.part_type === "running" || w.run_details)
        .slice(0, 10)
        .map((w) => {
          const rd = w.run_details;
          if (!rd) return `${w.date} | ${w.wod_title}: ${w.score_display}`;
          const surfaceTag = rd.surface === "trail" ? "TRAIL" : "ROAD";
          const elevTag = rd.elevation_m ? ` +${rd.elevation_m}m D+` : "";
          const terTag = rd.terrain ? ` [${rd.terrain}]` : "";
          return `${w.date} | ${surfaceTag} ${rd.run_type} | ${rd.distance_km}km${elevTag}${terTag} | ${w.score_display}${rd.avg_hr ? ` | HR:${rd.avg_hr}` : ""}`;
        })
        .join("\n");

      const raceLogs = workouts
        .filter((w) => w.part_type === "hybrid_race" || w.race_details)
        .slice(0, 8)
        .map((w) => {
          const rd = w.race_details;
          const splits = rd?.splits
            ?.filter((s) => s.time_display)
            .map((s) => `${s.name}:${s.time_display}[${s.status}]`)
            .join(", ");
          return `${w.date} | ${w.wod_title} (${rd?.division || w.level}): ${w.score_display}${splits ? ` | Splits: ${splits}` : ""}`;
        })
        .join("\n");

      const last7DaysCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      const recent7Days = workouts
        .filter((w) => w.date >= last7DaysCutoff)
        .slice(0, 10)
        .map((w) => `${w.date} | [${w.part_type}] ${w.wod_title}: ${w.score_display}`)
        .join("\n");

      // Ghost Pacer lookup for Race or Running distance
      let ghostPacer: RaceGamePlan["ghost_pacer"] = null;
      if (req.planKind === "running" && req.distanceKm && req.distanceKm > 0) {
        const match = workouts.find(
          (w) =>
            w.run_details &&
            w.run_details.distance_km > 0 &&
            Math.abs(w.run_details.distance_km - req.distanceKm!) / req.distanceKm! <= 0.12
        );
        if (match) {
          ghostPacer = {
            title: match.wod_title || match.movement,
            date: match.date,
            score_display: match.score_display,
            level: match.level,
          };
        }
      } else if (req.planKind === "hybrid_race" && req.preset) {
        const match = workouts.find(
          (w) => w.race_details && w.race_details.preset === req.preset
        );
        if (match) {
          ghostPacer = {
            title: match.wod_title || match.movement,
            date: match.date,
            score_display: match.score_display,
            level: match.level,
          };
        }
      }

      const trailEffortKm =
        req.planKind === "running" && req.surface === "trail"
          ? calculateEffortKm(req.distanceKm || 0, req.elevationGainM)
          : null;

      const enrichedReq = {
        ...req,
        ...(trailEffortKm
          ? { flat_equivalent_effort_km: trailEffortKm }
          : {}),
      };

      const racePrompt = `You are ARILOG, an elite Hybrid Athlete, Trail & Endurance Race Pacing Coach.
Generate a crisp, high-impact, 10-second scannable Pre-Race / Pre-Session Pacing Sheet for the upcoming session below.

CRITICAL RULES:
1. Write ALL text in ${responseLangName}. Keep every line punchy and actionable — no long essays!
2. Use clean, trademark-safe descriptive terminology ("8-Station Hybrid Race", "10-Zone Fitness Race", "Functional Throwdown", "Road Race", "Trail Race"). NEVER output protected third-party brand names.
3. Personalize deeply using their real data:
   - Cross-reference their Running pace/HR + Strength 1RMs + past Hybrid Sim splits + body metrics + experience level.
   - If they provided a Target Finish Time, validate if it's realistic and reverse-engineer exact per-station/per-phase splits to hit it (or advise a safer realistic target if aggressive).
   - For Hybrid Races (8-Station / 10-Zone): give exact Run pacing (early runs vs compromised late runs) AND concrete station-by-station targets/break sets (e.g. Indoor Ski /500m pace, Sled Push chunk strategy, Wall Ball rep splits) for EVERY station listed in "stations".
   - For Functional Throwdown: give event-by-event pacing & load management across all events listed.
   - For ROAD Running (surface = "road"): break the race into 4–6 clear km/phase blocks (e.g., Start/Km 1–3, Cruise/Mid, Push, Final Kick) with exact min/km pace and HR/RPE cues!
   - For TRAIL Running (surface = "trail"):
     * DO NOT apply flat road pace! Base finish time estimate and fueling on flat_equivalent_effort_km (Distance + Elevation Gain / 100) adjusted by terrain technicality (runnable / moderate / technical).
     * Break "station_plans" into clear Trail Phase / Segment cues (e.g. Start/Early Climb, Steep Uphill Power-Hike, Technical Ridge/Singletrack, Long Downhill Quad-Save, Final Push) using Effort/HR Zone & RPE cues instead of rigid flat min/km pace!
     * Account for trekking poles (if usesPoles = true, specify when to deploy/stow poles on climbs to save quads).
     * Give hourly carb/hydration/electrolyte targets based on expected HOURS on trail, and include cut-off buffer advice if cutoffTime is provided.
     * Check Injury Notes closely for knee/ankle/lower-back downhill impact risks!
   - Check LAST 7 DAYS WORKOUTS for fatigue carryover (e.g., heavy squats/long runs in the last 48–72h) and include a short warm-up/fueling/hydration tip in "fatigue_and_fueling".
   - Check Injury / Sensitive Notes thoroughly and provide concrete safety substitutes if at risk.

ATHLETE PROFILE:
${formatAthleteProfileForPrompt(user)}
- Known 1RMs: ${compactPrContext}

RECENT RUNNING LOGS:
${runLogs || "None yet"}

PAST HYBRID RACE / SIM / THROWDOWN LOGS:
${raceLogs || "None yet"}

LAST 7 DAYS WORKOUTS (FOR FATIGUE CARRYOVER):
${recent7Days || "No workouts in last 7 days"}

UPCOMING RACE / SESSION REQUEST:
${JSON.stringify(enrichedReq, null, 2)}

Return STRICT JSON matching the schema.`;

      const generated = await generateJsonWithFallback<GeminiRacePlanResponse>({
        contents: [{ role: "user", parts: [{ text: racePrompt }] }],
        temperature: 0.25,
        responseSchema: RACE_PLAN_SCHEMA,
      });

      const racePlan: RaceGamePlan = {
        plan_kind: req.planKind,
        title: String(generated.title || req.eventTitle || "Pre-Race Game Plan"),
        subtitle: String(generated.subtitle || ""),
        estimated_finish_time: String(generated.estimated_finish_time || ""),
        headline_strategy: String(generated.headline_strategy || ""),
        run_or_engine_pacing: String(generated.run_or_engine_pacing || ""),
        station_plans: Array.isArray(generated.station_plans)
          ? generated.station_plans.map((s) => ({
              station: String(s.station || ""),
              target_pace_or_time: String(s.target_pace_or_time || ""),
              strategy: String(s.strategy || ""),
            }))
          : [],
        bottleneck_warning: generated.bottleneck_warning || null,
        fatigue_and_fueling: String(generated.fatigue_and_fueling || ""),
        injury_alert: {
          has_risk: Boolean(generated.injury_has_risk),
          headline: String(generated.injury_headline || ""),
          detail: String(generated.injury_detail || ""),
          substitute: generated.injury_substitute || null,
        },
        ghost_pacer: ghostPacer,
      };

      return NextResponse.json({
        mode: "race_plan",
        racePlan,
        scans_used: user.ai_scan_usage.count,
      });
    }

    // -------------------------------------------------------------------------
    // STEP 1: EXTRACT (Vision OCR -> multi-part editable board draft; consumes 1 scan)
    // -------------------------------------------------------------------------
    if (mode === "extract") {
      if (!body.imageBase64) {
        return NextResponse.json(
          { error: "Missing whiteboard image." },
          { status: 400 }
        );
      }

      const user = await verifyProAndConsumeScan(decoded.uid);
      charged = { uid: decoded.uid, month: user.ai_scan_usage.month };
      const lang = body.lang || user.preferred_lang || "en";
      const responseLangName = lang === "th" ? "Thai (ภาษาไทย)" : "English";
      const { mimeType, data } = parseBase64Image(body.imageBase64);

      const extractPrompt = `You are ARILOG, an expert Functional Fitness & Weightlifting whiteboard OCR parser.
Read the gym whiteboard photo carefully (it may be written in ANY language such as Thai, English, Japanese, etc., and may be handwritten).

CRITICAL RULES:
1. MULTI-PART CLASSES: Gym classes frequently have 2, 3, or 4 distinct parts on the board (e.g., Part A Strength/Weightlifting, Part B Gymnastics/Skill, Part C Metcon/WOD, Part D Finisher/Cardio). Split EVERY distinct workout section into its own item inside the "parts" array in order (e.g. "Part A", "Part B", "Part C", "Part D"). Ignore purely generic warmup/stretching unless it's a scored/structured workout part.
2. Always normalize every movement name in "parts[].movements[].movement" to standard English (e.g., "Front Squat", "Back Squat", "Clean & Jerk", "Snatch", "Deadlift", "Pull-up", "Thruster", "Wall Ball", "Box Jump", "Toes-to-Bar", "Double-Under", "Row", "Run").
3. If Rx weights are written in lbs (e.g. 95/65 lbs or 135/95#), convert them accurately to kg for "rx_weight_male_kg" and "rx_weight_female_kg" (rounded to nearest 0.5 kg) while keeping the original string in "rx_weight_raw".
4. Extract any percentage of 1RM (e.g., "@ 80%" -> percentage_1rm: 80).
5. Write "raw_summary" and "acronyms_decoded[].meaning" in ${responseLangName}.
6. If a gym name/logo is visible on the board, extract it in "gym_name"; otherwise return "".

Return STRICT JSON matching this exact shape (no markdown fences, no extra text):
{
  "gym_name": "string (empty if not visible)",
  "class_title": "string (overall class or date/WOD name)",
  "parts": [
    {
      "part_label": "Part A",
      "wod_title": "string (name of this part, e.g. Front Squat Strength or Fran)",
      "part_type": "weightlifting | metcon | gymnastics | cardio",
      "format": "string (e.g. 5x3 @ 80%, AMRAP 15, For Time, EMOM 12)",
      "time_cap": "string or null",
      "movements": [
        {
          "movement": "Standard English Movement Name",
          "percentage_1rm": number or null,
          "reps": "string or null",
          "rx_weight_male_kg": number or null,
          "rx_weight_female_kg": number or null,
          "rx_weight_raw": "string or null"
        }
      ],
      "acronyms_decoded": [
        { "term": "e.g. AMRAP", "meaning": "short explanation in ${responseLangName}" }
      ],
      "raw_summary": "concise summary of this part's exact prescription in ${responseLangName}"
    }
  ]
}`;

      const parsed = await generateJsonWithFallback<GeminiExtractBoardResponse>({
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType, data } },
              { text: extractPrompt },
            ],
          },
        ],
        temperature: 0.1,
        responseSchema: PRE_WOD_EXTRACT_SCHEMA,
      });

      const board = sanitizeBoard(parsed, user.home_gym || "");
      const hasAnyContent = board.parts.some(
        (p) => p.movements.length > 0 || p.raw_summary.length > 0
      );
      if (!hasAnyContent) {
        console.warn(
          "[pre-wod extract] Parsed empty board from model:",
          JSON.stringify(parsed).slice(0, 800)
        );
      }

      return NextResponse.json({
        mode: "extract",
        board,
        scans_used: user.ai_scan_usage.count,
      });
    }

    // -------------------------------------------------------------------------
    // STEP 2: ANALYZE (User-verified multi-part board -> Tactical Game Plan; no extra scan charge)
    // -------------------------------------------------------------------------
    if (!body.board || !Array.isArray(body.board.parts) || body.board.parts.length === 0) {
      return NextResponse.json(
        { error: "Missing verified workout parts to analyze." },
        { status: 400 }
      );
    }

    const user = await verifyProOnly(decoded.uid);
    await consumeDailyAnalysis(decoded.uid);
    const workouts = await fetchUserWorkoutsServer(decoded.uid);
    const lang = body.lang || user.preferred_lang || "en";
    const unit = user.preferred_unit || "kg";
    const isNewcomer = workouts.length === 0;
    const responseLangName = lang === "th" ? "Thai (ภาษาไทย)" : "English";

    const cleanBoard = sanitizeBoard(body.board, user.home_gym || "");

    const strengthRecords = buildStrengthRecords(workouts, unit);
    const strengthMap = new Map(
      strengthRecords.map((r) => [normalizeMovementKey(r.movement), r])
    );

    const compactPrContext = strengthRecords
      .slice(0, 18)
      .map((r) => `${r.movement}: 1RM ${r.best_1rm_display} ${r.unit}`)
      .join("; ");

    const recentWodContext = workouts
      .slice(0, 12)
      .map((w) => {
        const extra = w.run_details
          ? ` | ${w.run_details.distance_km}km @ ${w.run_details.pace_per_km}${w.run_details.avg_hr ? ` HR:${w.run_details.avg_hr}` : ""}`
          : w.race_details
          ? ` | ${w.race_details.preset} (${w.race_details.division || "Open"}, ${w.race_details.total_stations} stations)`
          : "";
        return `${w.date} | [${w.part_type}] ${w.wod_title} (${w.movement}): ${w.score_display} [${w.level}]${extra}`;
      })
      .join("\n");

    const partsForPrompt = cleanBoard.parts.map((p, idx) => ({
      part_index: idx,
      part_label: p.part_label,
      wod_title: p.wod_title,
      part_type: p.part_type,
      format: p.format,
      time_cap: p.time_cap,
      movements: p.movements,
      raw_summary: p.raw_summary,
    }));

    const analyzePrompt = `You are ARILOG, an elite Functional Fitness & Weightlifting tactical coach.
Generate a sharp, personalized 3-line Tactical Game Plan for EACH workout part verified by the athlete below.

CRITICAL RULES:
1. Return one entry in "part_plans" for EVERY part in VERIFIED WORKOUT PARTS (matching part_index 0..${partsForPrompt.length - 1}).
2. Write ALL coaching text in ${responseLangName} so the athlete can read it in 5 seconds standing in front of the barbell.
3. Leverage ALL athlete profile data:
   - Use their 1RMs, bodyweight, height, body fat % / lean mass, age, experience level, and training goal for smart load & scaling recommendations.
   - Check their "Mastered Skills": if a part includes a high-skill movement (like Muscle-up, Double-Under, HSPU, Toes-to-Bar, Pull-up, Rope Climb) NOT listed in their mastered skills (when mastered skills are provided), proactively recommend the best scaling progression in target_load_detail or pacing_strategy!
   - If multiple parts exist (e.g., Part A Strength -> Part B Metcon -> Part C Finisher), account for fatigue carryover between parts!
   - Also check their recent Running & Hybrid Race logs: if they ran a long/hard run recently, warn about leg fatigue/compromised running and adjust target load/pacing accordingly. Avoid protected third-party brand trademarks in coaching text.
   - Always check their Injury / Sensitive Notes for EVERY part and provide a concrete safe substitute if there is any risk.
4. Mode: ${isNewcomer ? "NEWCOMER (NO PRIOR WORKOUT STATS — use RPE & Repetition-Based Scaling, e.g. pick load doable for 12-15 unbroken reps, decode WOD acronyms)" : "EXPERIENCED (HAS PR HISTORY — reference exact numbers/weights in " + unit + ")"}.

ATHLETE PROFILE:
${formatAthleteProfileForPrompt(user)}
- Known 1RMs: ${compactPrContext || "None yet"}
- Recent WODs:
${recentWodContext || "None yet"}

VERIFIED WORKOUT PARTS:
${JSON.stringify(partsForPrompt, null, 2)}

Return STRICT JSON matching this exact shape (no markdown fences, no extra text):
{
  "part_plans": [
    {
      "part_index": 0,
      "target_load_headline": "short punchy 1-line load or scaling recommendation",
      "target_load_detail": "1-2 concise tactical sentences referencing athlete metrics/1RM/skills",
      "pacing_headline": "short punchy pacing split (e.g. Break 15-10-5, rest 10s)",
      "pacing_strategy": "1-2 concise tactical sentences (mention carryover if multi-part)",
      "injury_has_risk": boolean,
      "injury_headline": "short alert or all-clear line",
      "injury_detail": "1 concise safety tip",
      "injury_substitute": "safer substitute movement if injury_has_risk else null",
      "acronyms_decoded": [
        { "term": "e.g. EMOM", "meaning": "short explanation in ${responseLangName}" }
      ]
    }
  ]
}`;

    const analyzed = await generateJsonWithFallback<GeminiAnalyzeBoardResponse>({
      contents: [{ role: "user", parts: [{ text: analyzePrompt }] }],
      temperature: 0.25,
      responseSchema: PRE_WOD_ANALYZE_SCHEMA,
    });

    const planMap = new Map<number, GeminiPartAnalysis>();
    for (const item of analyzed.part_plans || []) {
      if (typeof item.part_index === "number") {
        planMap.set(item.part_index, item);
      }
    }

    // Deterministic server-side barbell math & Ghost Pacer verification per part
    const partPlans: PartTacticalGamePlan[] = cleanBoard.parts.map((part, idx) => {
      const aiPart = planMap.get(idx) || analyzed.part_plans?.[idx];

      let calculatedWeightDisplay: string | null = null;
      let loadWarning: string | null = null;

      if (!isNewcomer && part.movements.length > 0) {
        for (const m of part.movements) {
          const key = normalizeMovementKey(m.movement);
          if (!key) continue;
          const rec =
            strengthMap.get(key) ||
            strengthRecords.find(
              (r) =>
                normalizeMovementKey(r.movement).includes(key) ||
                key.includes(normalizeMovementKey(r.movement))
            );

          if (!rec) continue;

          // 1) Percentage-based Strength target load (e.g. 80% Front Squat)
          if (m.percentage_1rm && m.percentage_1rm > 0 && m.percentage_1rm <= 120) {
            const targetLoad = (rec.best_1rm_display * m.percentage_1rm) / 100;
            calculatedWeightDisplay = formatWeight(targetLoad, unit);
            break;
          }

          // 2) Metcon Rx > 85% 1RM safety warning + recommended scale load
          const rxKg =
            user.gender === "female"
              ? m.rx_weight_female_kg ?? m.rx_weight_male_kg
              : m.rx_weight_male_kg ?? m.rx_weight_female_kg;

          if (rxKg && rxKg > 0 && part.part_type === "metcon") {
            const ratio = rxKg / rec.best_1rm_kg;
            if (ratio > 0.85) {
              const rxDisplay = formatWeight(convertWeight(rxKg, "kg", unit), unit);
              const scaledRec = formatWeight(rec.best_1rm_display * 0.68, unit);
              calculatedWeightDisplay = scaledRec;
              loadWarning =
                lang === "th"
                  ? `Rx (${rxDisplay}) หนักถึง ${Math.round(ratio * 100)}% ของ 1RM ท่า ${rec.movement} (เกิน 85% ใน Metcon) — แนะนำ Scale เหลือ ${scaledRec}`
                  : `Rx (${rxDisplay}) is ${Math.round(ratio * 100)}% of your ${rec.movement} 1RM (>85% in a Metcon) — scale to ${scaledRec}.`;
              break;
            } else {
              calculatedWeightDisplay = formatWeight(
                convertWeight(rxKg, "kg", unit),
                unit
              );
            }
          }
        }
      }

      // Ghost Pacer lookup per part
      let ghostPacer: PartTacticalGamePlan["pacing_and_ghost"]["ghost_pacer"] =
        null;
      if (!isNewcomer) {
        const targetTitle = normalizeMovementKey(part.wod_title || "");
        const primaryMovement = normalizeMovementKey(
          part.movements[0]?.movement || ""
        );

        const match =
          (targetTitle &&
            targetTitle.length >= 3 &&
            workouts.find(
              (w) =>
                normalizeMovementKey(w.wod_title) === targetTitle ||
                normalizeMovementKey(w.wod_title).includes(targetTitle)
            )) ||
          (primaryMovement &&
            workouts.find(
              (w) =>
                w.part_type === part.part_type &&
                normalizeMovementKey(w.movement) === primaryMovement
            ));

        if (match) {
          ghostPacer = {
            wod_title: match.wod_title || match.movement,
            date: match.date,
            score_display: match.score_display,
            level: match.level,
          };
        }
      }

      const mergedAcronyms =
        aiPart?.acronyms_decoded && aiPart.acronyms_decoded.length > 0
          ? aiPart.acronyms_decoded
          : part.acronyms_decoded || [];

      return {
        extracted: {
          ...part,
          acronyms_decoded: mergedAcronyms,
        },
        target_load: {
          headline:
            aiPart?.target_load_headline ||
            (lang === "th" ? "เลือกน้ำหนักที่คุมฟอร์มได้นิ่ง" : "Choose a controlled working load"),
          detail: aiPart?.target_load_detail || "",
          calculated_weight_display: calculatedWeightDisplay,
          warning: loadWarning,
        },
        pacing_and_ghost: {
          headline:
            aiPart?.pacing_headline ||
            (lang === "th" ? "คุมจังหวะสม่ำเสมอตั้งแต่รอบแรก" : "Keep a steady pace from round 1"),
          strategy: aiPart?.pacing_strategy || "",
          ghost_pacer: ghostPacer,
        },
        injury_alert: {
          has_risk: Boolean(aiPart?.injury_has_risk),
          headline: aiPart?.injury_headline || "",
          detail: aiPart?.injury_detail || "",
          substitute: aiPart?.injury_substitute || null,
        },
      };
    });

    const plan: TacticalGamePlan = {
      is_newcomer: isNewcomer,
      gym_name: cleanBoard.gym_name,
      class_title: cleanBoard.class_title,
      parts: partPlans,
      newcomer_prompt: isNewcomer
        ? lang === "th"
          ? "จบคลาสแล้วอย่าลืมถ่ายกระดานในโหมด Post-WOD เพื่อบันทึกสถิติแรกของคุณ!"
          : "After class, snap the board in Post-WOD mode to log your first baseline PR!"
        : null,
    };

    return NextResponse.json({
      mode: "analyze",
      plan,
    });
  } catch (err) {
    if (charged) await refundScan(charged.uid, charged.month).catch(console.error);
    return apiErrorResponse(err, "Pre-WOD scan failed");
  }
}
