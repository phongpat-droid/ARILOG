import { NextResponse } from "next/server";
import { MAX_IMAGE_CHARS, apiErrorResponse, assertMaxSize } from "@/lib/api-errors";
import { Type, type Schema } from "@google/genai";
import { verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import { refundScan, verifyProAndConsumeScan } from "@/lib/server-access";
import {
  generateJsonWithFallback,
  parseBase64Image,
} from "@/lib/gemini";
import { getPartLabel } from "@/lib/score-utils";
import type {
  PartType,
  PostWodExtractedEntry,
  RaceDetails,
  RunDetails,
} from "@/types/arilog";

interface GeminiPostWodResponse {
  found: boolean;
  entries: PostWodExtractedEntry[];
}

const POST_WOD_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    found: { type: Type.BOOLEAN },
    entries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          part_label: { type: Type.STRING },
          matched_alias: { type: Type.STRING, nullable: true },
          gym_name: { type: Type.STRING },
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
          movement: { type: Type.STRING },
          score_display: { type: Type.STRING },
          score_numeric: { type: Type.NUMBER },
          reps: { type: Type.INTEGER, nullable: true },
          unit: { type: Type.STRING, enum: ["kg", "lbs"] },
          level: { type: Type.STRING, enum: ["Rx", "Scaled", "Rx+"] },
          notes: { type: Type.STRING },
          run_details: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              run_type: {
                type: Type.STRING,
                enum: ["easy", "tempo", "interval", "long_run", "compromised", "race"],
              },
              surface: {
                type: Type.STRING,
                enum: ["road", "trail"],
              },
              distance_km: { type: Type.NUMBER },
              duration_sec: { type: Type.NUMBER },
              pace_per_km: { type: Type.STRING },
              avg_hr: { type: Type.INTEGER, nullable: true },
              elevation_m: { type: Type.INTEGER, nullable: true },
              race_name: { type: Type.STRING },
            },
          },
          race_details: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              preset: {
                type: Type.STRING,
                enum: ["hybrid_8", "ten_zone", "functional_throwdown", "custom_race"],
              },
              sub_format: { type: Type.STRING },
              division: { type: Type.STRING },
              is_competition: { type: Type.BOOLEAN },
              run_between_m: { type: Type.INTEGER, nullable: true },
              total_stations: { type: Type.INTEGER },
              splits: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    target: { type: Type.STRING },
                    time_display: { type: Type.STRING },
                    time_sec: { type: Type.NUMBER, nullable: true },
                    status: { type: Type.STRING, enum: ["rx", "scaled", "modified"] },
                  },
                  required: ["name", "time_display", "status"],
                },
              },
            },
          },
        },
        required: [
          "part_label",
          "wod_title",
          "part_type",
          "movement",
          "score_display",
          "score_numeric",
          "unit",
          "level",
        ],
      },
    },
  },
  required: ["found", "entries"],
};

function normalizePartType(raw: unknown): PartType {
  if (
    raw === "weightlifting" ||
    raw === "metcon" ||
    raw === "gymnastics" ||
    raw === "cardio" ||
    raw === "hybrid_race" ||
    raw === "running"
  ) {
    return raw;
  }
  return "metcon";
}

export async function POST(request: Request) {
  let charged: { uid: string; month: string } | null = null;
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const body = (await request.json()) as {
      imageBase64?: string;
      aliases?: string[];
    };

    if (!body.imageBase64) {
      return NextResponse.json(
        { error: "Missing whiteboard or screenshot image." },
        { status: 400 }
      );
    }

    assertMaxSize(body.imageBase64, MAX_IMAGE_CHARS);
    assertMaxSize(body.aliases, 1000);

    const user = await verifyProAndConsumeScan(decoded.uid);
    charged = { uid: decoded.uid, month: user.ai_scan_usage.month };
    const aliases =
      body.aliases && body.aliases.length > 0
        ? body.aliases
        : user.board_aliases.length > 0
        ? user.board_aliases
        : [user.display_name];

    const { mimeType, data } = parseBase64Image(body.imageBase64);

    const prompt = `You are ARILOG, a precision Hybrid Athlete OCR scanner.
The uploaded image may be ANY of the following (in any language, printed or handwritten):
A) A GYM CLASS WHITEBOARD after a workout (may have 1 to 4+ parts: Part A, B, C, D).
B) A RUNNING WATCH / APP SUMMARY SCREENSHOT (e.g., GPS watch, running app, treadmill summary).
C) A FITNESS RACE / MULTI-STATION SIM / THROWDOWN RESULT SCREENSHOT (e.g., 8-station hybrid race splits, 10-zone fitness race splits, or multi-event functional throwdown leaderboard).

TARGET ATHLETE ALIASES (for multi-person gym whiteboards): ${JSON.stringify(aliases)}
USER PREFERRED UNIT: ${user.preferred_unit}

RULES:
1. FOR GYM WHITEBOARDS:
   - Extract ONE entry per workout part (Part A, Part B, Part C, Part D) that matches ANY target athlete alias. Ignore other athletes' rows.
   - If the alias does not appear on a multi-person whiteboard, set "found": false and return template entries for each part shown on the board with score_numeric: 0.
2. FOR PERSONAL RUNNING SCREENSHOTS:
   - Set "found": true, "part_type": "running", "matched_alias": null.
   - Detect "surface": "trail" if the activity mentions Trail Run or has substantial elevation gain (>150m+ / mountain route), otherwise "road".
   - Populate "run_details" with surface, distance_km, duration_sec, pace_per_km (e.g. "4:52 /km"), avg_hr (if visible), elevation_m (elevation gain in meters if visible), run_type, and race_name (if visible).
   - Set "score_display" like "48:40 (4:52 /km)" and "score_numeric" to total duration_sec.
3. FOR FITNESS RACE / HYBRID SIM / THROWDOWN RESULTS:
   - Set "found": true, "part_type": "hybrid_race".
   - Map into trademark-safe preset values:
     * 8-station run + Indoor Ski/Sled/BBJ/Row/Carry/Lunges/Wall Ball -> preset: "hybrid_8", wod_title: "8-Station Hybrid Race" (or "8-Station Hybrid Sim")
     * 10-zone fitness race (5K / 1-Mile / Strong) -> preset: "ten_zone", wod_title: "10-Zone Fitness Race"
     * Multi-event Functional Fitness Throwdown / Qualifier -> preset: "functional_throwdown", wod_title: "Functional Throwdown"
     * Other obstacle/hybrid race -> preset: "custom_race"
   - Populate "race_details" with division, is_competition, total_stations, and every visible station/event split in "splits[]".
   - Set "score_display" to total finish time (e.g. "1:12:35") and "score_numeric" to total seconds.
4. SCORE CONVERSION RULES:
   - Time scores -> total seconds in "score_numeric" (e.g. "12:30" -> 750, "1:12:35" -> 4355).
   - Weightlifting -> lifted weight in "score_numeric", reps per set in "reps".
   - AMRAP -> "score_display" like "6 rds + 10", "score_numeric" = rounds + extra_reps/1000 (6.010).
5. Always normalize "movement" to standard English. Avoid protected third-party brand trademarks in generated titles.

Return STRICT JSON matching the schema.`;

    const parsed = await generateJsonWithFallback<GeminiPostWodResponse>({
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data } },
            { text: prompt },
          ],
        },
      ],
      temperature: 0.1,
      responseSchema: POST_WOD_SCHEMA,
    });

    const defaultGym = user.home_gym || "";
    const entries: PostWodExtractedEntry[] = (
      Array.isArray(parsed.entries) ? parsed.entries : []
    ).map((entry, idx) => {
      const partType = normalizePartType(entry.part_type);
      const runDetails: RunDetails | null =
        partType === "running" && entry.run_details
          ? {
              run_type: entry.run_details.run_type || "easy",
              surface: entry.run_details.surface === "trail" ? "trail" : "road",
              distance_km: Number(entry.run_details.distance_km) || 0,
              duration_sec: Number(entry.run_details.duration_sec) || 0,
              pace_per_km: String(entry.run_details.pace_per_km || ""),
              avg_hr: entry.run_details.avg_hr ?? null,
              elevation_m: entry.run_details.elevation_m ?? null,
              terrain: null,
              uses_poles: null,
              rpe: null,
              race_name: String(entry.run_details.race_name || ""),
            }
          : null;

      const raceDetails: RaceDetails | null =
        partType === "hybrid_race" && entry.race_details
          ? {
              preset: entry.race_details.preset || "custom_race",
              sub_format: String(entry.race_details.sub_format || ""),
              division: String(entry.race_details.division || "Open"),
              is_competition: Boolean(entry.race_details.is_competition),
              run_between_m: entry.race_details.run_between_m ?? null,
              total_stations:
                Number(entry.race_details.total_stations) ||
                entry.race_details.splits?.length ||
                0,
              splits: Array.isArray(entry.race_details.splits)
                ? entry.race_details.splits.map((s) => ({
                    name: String(s.name || ""),
                    target: String(s.target || ""),
                    time_display: String(s.time_display || ""),
                    time_sec:
                      typeof s.time_sec === "number" ? s.time_sec : null,
                    status:
                      s.status === "scaled" || s.status === "modified"
                        ? s.status
                        : "rx",
                  }))
                : [],
            }
          : null;

      return {
        part_label: String(entry.part_label || "").trim() || getPartLabel(idx),
        matched_alias: entry.matched_alias ?? null,
        gym_name:
          String(entry.gym_name || "").trim() ||
          (partType === "running" ? "" : defaultGym),
        wod_title: String(entry.wod_title || "").trim(),
        part_type: partType,
        movement: String(entry.movement || "").trim(),
        score_display: String(entry.score_display || "").trim(),
        score_numeric: Number(entry.score_numeric) || 0,
        reps: typeof entry.reps === "number" ? entry.reps : null,
        unit: entry.unit === "lbs" ? "lbs" : user.preferred_unit || "kg",
        level:
          entry.level === "Scaled" || entry.level === "Rx+" ? entry.level : "Rx",
        notes: String(entry.notes || "").trim(),
        run_details: runDetails,
        race_details: raceDetails,
      };
    });

    return NextResponse.json({
      found: Boolean(parsed.found),
      entries,
      scans_used: user.ai_scan_usage.count,
    });
  } catch (err) {
    if (charged) await refundScan(charged.uid, charged.month).catch(console.error);
    return apiErrorResponse(err, "Post-WOD scan failed");
  }
}
