import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import {
  AccessError,
  fetchUserWorkoutsServer,
  formatAthleteProfileForPrompt,
  verifyProForCoach,
} from "@/lib/server-access";
import { buildStrengthRecords } from "@/lib/fitness-math";
import { generateJsonWithFallback } from "@/lib/gemini";
import type { Language } from "@/types/arilog";

interface GeminiCoachPayload {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  progression_plan: string[];
}

export async function POST(request: Request) {
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const body = (await request.json().catch(() => ({}))) as {
      lang?: Language;
    };

    const user = await verifyProForCoach(decoded.uid);
    const allWorkouts = await fetchUserWorkoutsServer(decoded.uid);
    const workouts = allWorkouts.slice(0, 25);
    const lang: Language = body.lang || user.preferred_lang || "en";

    if (workouts.length === 0) {
      return NextResponse.json(
        {
          error:
            lang === "th"
              ? "กรุณาบันทึกการซ้อมอย่างน้อย 1 รายการก่อนให้ AI Coach วิเคราะห์"
              : "Log at least 1 workout before requesting an AI Coach analysis.",
        },
        { status: 400 }
      );
    }

    const responseLang = lang === "th" ? "Thai (ภาษาไทย)" : "English";

    // 1) Strength 1RM Library
    const strengthRecords = buildStrengthRecords(allWorkouts, user.preferred_unit);
    const strengthSummary =
      strengthRecords.length > 0
        ? strengthRecords
            .slice(0, 15)
            .map(
              (r) =>
                `- ${r.movement}: ${r.is_estimated ? "Est." : ""} 1RM ${r.best_1rm_display} ${r.unit} (from ${r.source_weight} ${r.unit} x ${r.source_reps} on ${r.date}${r.is_stale ? ", STALE >6m" : ""})`
            )
            .join("\n")
        : "None recorded yet";

    // 2) Running Profile Summary (Road & Trail)
    const runLogs = allWorkouts.filter((w) => w.part_type === "running" || w.run_details);
    const runningSummary =
      runLogs.length > 0
        ? runLogs
            .slice(0, 10)
            .map((w) => {
              const rd = w.run_details;
              if (!rd) return `- ${w.date} | ${w.wod_title}: ${w.score_display}`;
              const surfaceTag = rd.surface === "trail" ? "TRAIL" : "ROAD";
              const elevTag = rd.elevation_m ? ` | Gain +${rd.elevation_m}m` : "";
              const terrainTag = rd.terrain ? ` | Terrain: ${rd.terrain}` : "";
              const polesTag = rd.uses_poles ? " | Poles: Yes" : "";
              return `- ${w.date} | ${surfaceTag} ${rd.run_type} | ${rd.distance_km}km${elevTag}${terrainTag}${polesTag} | ${w.score_display}${rd.avg_hr ? ` | Avg HR ${rd.avg_hr} bpm` : ""}${rd.rpe ? ` | RPE ${rd.rpe}` : ""}`;
            })
            .join("\n")
        : "No dedicated running logs yet";

    // 3) Hybrid Fitness Race / Sim / Throwdown Summary
    const raceLogs = allWorkouts.filter((w) => w.part_type === "hybrid_race" || w.race_details);
    const raceSummary =
      raceLogs.length > 0
        ? raceLogs
            .slice(0, 8)
            .map((w) => {
              const rd = w.race_details;
              if (!rd) return `- ${w.date} | ${w.wod_title}: ${w.score_display} [${w.level}]`;
              const splitStr = rd.splits
                .filter((s) => s.time_display || s.status !== "rx")
                .slice(0, 10)
                .map(
                  (s) =>
                    `${s.name}${s.target ? ` (${s.target})` : ""}: ${s.time_display || "-"} [${s.status}]`
                )
                .join("; ");
              return `- ${w.date} | ${w.wod_title} | ${rd.preset} (${rd.division || "Open"}, ${rd.is_competition ? "Official Race" : "Sim"}) | Total: ${w.score_display}${splitStr ? ` | Splits: ${splitStr}` : ""}`;
            })
            .join("\n")
        : "No hybrid race/sim/throwdown logs yet";

    // 4) Full Recent Timeline
    const logLines = workouts
      .map(
        (w) =>
          `- ${w.date} | ${w.part_type} | ${w.wod_title} (${w.movement}) | ${w.score_display}${w.reps ? ` (${w.reps} reps)` : ""} | ${w.level}${w.gym_name ? ` | loc: ${w.gym_name}` : ""}${w.notes ? ` | notes: ${w.notes}` : ""}`
      )
      .join("\n");

    const prompt = `You are ARILOG AI Personal Coach, an elite Hybrid Athlete coach specializing in Strength & Weightlifting, Functional Fitness (WOD/Throwdowns), Multi-Station Hybrid Fitness Races (8-station & 10-zone formats), and Endurance Running.

Analyze ALL domains of this athlete holistically:
- Cross-check their Strength 1RMs (relative to bodyweight/lean mass) vs Running Pace/Heart Rate vs Multi-Station Race Splits & Metcon scores!
- Identify true cross-domain bottlenecks (e.g., strong running pace but leg endurance drop-off in compromised running/sleds, or high-gain Trail Running needing eccentric quad / step-up / Bulgarian split squat / ankle stability strength in the gym, or interference fatigue between long/trail runs and heavy leg days).
- If they have a Next Target Race date set, align the 2-week progression plan to build/peak/taper smartly toward that race!
- Use clean descriptive sport names (e.g. "Functional Fitness", "8-Station Hybrid Race", "10-Zone Fitness Race", "Functional Throwdown", "Road Race") — avoid protected third-party trademarks.
- Respond ENTIRELY in ${responseLang}.

ATHLETE PROFILE:
${formatAthleteProfileForPrompt(user)}

CURRENT 1RM STRENGTH LIBRARY:
${strengthSummary}

RECENT RUNNING & ENDURANCE LOGS:
${runningSummary}

HYBRID FITNESS RACE / SIM / THROWDOWN LOGS:
${raceSummary}

LAST ${workouts.length} WORKOUTS (ALL DISCIPLINES):
${logLines}

Return STRICT JSON (no markdown fences):
{
  "summary": "2-3 sentence high-impact executive summary synthesizing strength, running/engine, race readiness, body metrics, and target race alignment",
  "strengths": ["2-3 concrete strengths citing their actual numbers across disciplines"],
  "weaknesses": ["2-3 specific cross-domain bottlenecks, weak stations, pacing/HR gaps, unmastered skills, or missing domains"],
  "progression_plan": ["3-4 actionable load/running/station progression targets for the next 2 weeks tailored to their training frequency, target race, and injury notes"]
}`;

    const parsed = await generateJsonWithFallback<GeminiCoachPayload>({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      temperature: 0.3,
    });
    const now = Timestamp.now();

    const insightToStore = {
      summary: String(parsed.summary || ""),
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 5) : [],
      weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 5) : [],
      progression_plan: Array.isArray(parsed.progression_plan)
        ? parsed.progression_plan.slice(0, 5)
        : [],
      language: lang,
      updated_at: now,
    };

    await getAdminDb().collection("ath_users").doc(decoded.uid).update({
      cached_coach_insight: insightToStore,
      updated_at: now,
    });

    return NextResponse.json({
      insight: {
        ...insightToStore,
        updated_at: now.toDate().toISOString(),
      },
    });
  } catch (err) {
    if (err instanceof AccessError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    const msg = err instanceof Error ? err.message : "AI Coach analysis failed";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
