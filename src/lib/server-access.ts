import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  COACH_COOLDOWN_DAYS,
  DAILY_ANALYSIS_LIMIT,
  FAIR_USE_MONTHLY_SCANS,
  getCurrentUtcMonth,
} from "@/lib/access-control";
import { parseStripeSubscription } from "@/lib/billing-config";
import type { AthUser, AthWorkout } from "@/types/arilog";

export class AccessError extends Error {
  status: number;
  code: string;

  constructor(code: string, message: string, status = 403) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === "string") return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (
    typeof val === "object" &&
    val !== null &&
    "toDate" in val &&
    typeof (val as { toDate: () => Date }).toDate === "function"
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function hydrateServerUser(
  uid: string,
  raw: Record<string, unknown>
): AthUser {
  const cached = raw.cached_coach_insight as
    | Record<string, unknown>
    | null
    | undefined;
  const rawGoal = raw.training_goal;
  const trainingGoal =
    rawGoal === "strength" ||
    rawGoal === "recomp" ||
    rawGoal === "competition" ||
    rawGoal === "gymnastics" ||
    rawGoal === "endurance" ||
    rawGoal === "general_fitness"
      ? rawGoal
      : "general_fitness";

  const validDisciplines = ["functional_fitness", "weightlifting", "hybrid_race", "running"] as const;
  const disciplines = Array.isArray(raw.disciplines)
    ? (raw.disciplines as string[]).filter(
        (d): d is AthUser["disciplines"][number] =>
          (validDisciplines as readonly string[]).includes(d)
      )
    : ["functional_fitness" as const, "weightlifting" as const];

  return {
    uid,
    email: (raw.email as string | null) ?? null,
    display_name: (raw.display_name as string) || "Athlete",
    board_aliases: Array.isArray(raw.board_aliases)
      ? (raw.board_aliases as string[])
      : [],
    home_gym: typeof raw.home_gym === "string" ? raw.home_gym : "",
    preferred_unit: raw.preferred_unit === "lbs" ? "lbs" : "kg",
    preferred_lang: raw.preferred_lang === "th" ? "th" : "en",
    timezone: (raw.timezone as string) || "UTC",
    experience_level:
      raw.experience_level === "beginner" || raw.experience_level === "advanced"
        ? raw.experience_level
        : "intermediate",
    bodyweight: typeof raw.bodyweight === "number" ? raw.bodyweight : null,
    height_cm: typeof raw.height_cm === "number" ? raw.height_cm : null,
    body_fat_pct: typeof raw.body_fat_pct === "number" ? raw.body_fat_pct : null,
    birth_year: typeof raw.birth_year === "number" ? raw.birth_year : null,
    training_goal: trainingGoal,
    training_days_per_week:
      typeof raw.training_days_per_week === "number"
        ? raw.training_days_per_week
        : null,
    disciplines,
    target_race_name:
      typeof raw.target_race_name === "string" ? raw.target_race_name : "",
    target_race_date:
      typeof raw.target_race_date === "string" && raw.target_race_date
        ? raw.target_race_date
        : null,
    skills: Array.isArray(raw.skills) ? (raw.skills as string[]) : [],
    gender:
      raw.gender === "male" ||
      raw.gender === "female" ||
      raw.gender === "other"
        ? raw.gender
        : "prefer_not_to_say",
    injury_notes: (raw.injury_notes as string) || "",
    onboarding_completed: Boolean(raw.onboarding_completed),
    subscription_tier:
      raw.subscription_tier === "pro" ||
      raw.subscription_tier === "lifetime_vip" ||
      raw.subscription_tier === "free"
        ? raw.subscription_tier
        : "trial",
    trial_ends_at: toIso(raw.trial_ends_at),
    promo_code_used: (raw.promo_code_used as string | null) ?? null,
    stripe_customer_id: (raw.stripe_customer_id as string | null) ?? null,
    stripe_subscription: parseStripeSubscription(raw.stripe_subscription),
    ai_scan_usage:
      raw.ai_scan_usage && typeof raw.ai_scan_usage === "object"
        ? {
            month: String(
              (raw.ai_scan_usage as Record<string, unknown>).month ||
                getCurrentUtcMonth()
            ),
            count: Number(
              (raw.ai_scan_usage as Record<string, unknown>).count || 0
            ),
          }
        : { month: getCurrentUtcMonth(), count: 0 },
    cached_coach_insight: cached
      ? {
          summary: String(cached.summary || ""),
          strengths: Array.isArray(cached.strengths)
            ? (cached.strengths as string[])
            : [],
          weaknesses: Array.isArray(cached.weaknesses)
            ? (cached.weaknesses as string[])
            : [],
          progression_plan: Array.isArray(cached.progression_plan)
            ? (cached.progression_plan as string[])
            : [],
          language: cached.language === "th" ? "th" : "en",
          updated_at: toIso(cached.updated_at),
        }
      : null,
    connected_gym_code: (raw.connected_gym_code as string | null) ?? null,
    created_at: toIso(raw.created_at),
    updated_at: toIso(raw.updated_at),
  };
}

/**
 * Verifies Pro/VIP/Active-Trial access AND atomically increments monthly AI scan count (Fair Use: 60/month).
 */
export async function verifyProAndConsumeScan(uid: string): Promise<AthUser> {
  const db = getAdminDb();
  const userRef = db.collection("ath_users").doc(uid);
  const currentMonth = getCurrentUtcMonth();

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) {
      throw new AccessError("USER_NOT_FOUND", "User profile not found.", 404);
    }

    const user = hydrateServerUser(uid, snap.data() as Record<string, unknown>);
    const nowMs = Date.now();
    const trialEndsMs = new Date(user.trial_ends_at).getTime();

    if (user.subscription_tier === "trial" && nowMs >= trialEndsMs) {
      tx.update(userRef, {
        subscription_tier: "free",
        updated_at: Timestamp.now(),
      });
      throw new AccessError(
        "PAYWALL_REQUIRED",
        "Your trial has ended. Upgrade to ARILOG Pro to continue using AI Scan.",
        402
      );
    }

    if (user.subscription_tier === "free") {
      throw new AccessError(
        "PAYWALL_REQUIRED",
        "Upgrade to ARILOG Pro to unlock AI Whiteboard Scanner.",
        402
      );
    }

    const prevCount =
      user.ai_scan_usage.month === currentMonth ? user.ai_scan_usage.count : 0;

    if (prevCount >= FAIR_USE_MONTHLY_SCANS) {
      throw new AccessError(
        "FAIR_USE_EXCEEDED",
        `Monthly Fair Use limit reached (${FAIR_USE_MONTHLY_SCANS} AI scans/month). Resets on the 1st of next month (UTC).`,
        429
      );
    }

    const nextUsage = { month: currentMonth, count: prevCount + 1 };
    tx.update(userRef, {
      ai_scan_usage: nextUsage,
      updated_at: Timestamp.now(),
    });

    return {
      ...user,
      ai_scan_usage: nextUsage,
    };
  });
}

/** Gives back one monthly scan when the AI call failed. */
export async function refundScan(uid: string, month: string): Promise<void> {
  const db = getAdminDb();
  const userRef = db.collection("ath_users").doc(uid);
  await db.runTransaction(async (tx) => {
    const usage = (await tx.get(userRef)).data()?.ai_scan_usage;
    if (usage?.month !== month || !(usage.count > 0)) return;
    tx.update(userRef, { ai_scan_usage: { month, count: usage.count - 1 } });
  });
}

// ath_ai_limits/{uid} is server-only: Firestore rules deny all client access by default.
function aiLimitsRef(uid: string) {
  return getAdminDb().collection("ath_ai_limits").doc(uid);
}

/** Caps the free-of-scan Pre-WOD analysis step per UTC day. */
export async function consumeDailyAnalysis(uid: string): Promise<void> {
  const ref = aiLimitsRef(uid);
  const day = new Date().toISOString().slice(0, 10);
  await getAdminDb().runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    const count = data?.analyze_day === day ? Number(data.analyze_count || 0) : 0;
    if (count >= DAILY_ANALYSIS_LIMIT) {
      throw new AccessError(
        "ANALYSIS_LIMIT",
        `Daily analysis limit reached (${DAILY_ANALYSIS_LIMIT}/day). Try again tomorrow (UTC).`,
        429
      );
    }
    tx.set(ref, { analyze_day: day, analyze_count: count + 1 }, { merge: true });
  });
}

/** Allows one coach request at a time; the lock expires if the server dies mid-request. */
export async function acquireCoachLock(uid: string): Promise<void> {
  const ref = aiLimitsRef(uid);
  await getAdminDb().runTransaction(async (tx) => {
    const until = Number((await tx.get(ref)).data()?.coach_lock_until || 0);
    if (until > Date.now()) {
      throw new AccessError(
        "COACH_BUSY",
        "AI Coach is already analyzing. Please wait a moment.",
        429
      );
    }
    tx.set(ref, { coach_lock_until: Date.now() + 2 * 60 * 1000 }, { merge: true });
  });
}

export async function releaseCoachLock(uid: string): Promise<void> {
  await aiLimitsRef(uid).set({ coach_lock_until: 0 }, { merge: true });
}

/**
 * Verifies Pro/VIP/Active-Trial access WITHOUT consuming a monthly AI scan
 * (used for step 2 Pre-WOD tactical analysis after user verifies OCR extraction).
 */
export async function verifyProOnly(uid: string): Promise<AthUser> {
  const db = getAdminDb();
  const userRef = db.collection("ath_users").doc(uid);
  const snap = await userRef.get();

  if (!snap.exists) {
    throw new AccessError("USER_NOT_FOUND", "User profile not found.", 404);
  }

  const user = hydrateServerUser(uid, snap.data() as Record<string, unknown>);
  const nowMs = Date.now();
  const trialEndsMs = new Date(user.trial_ends_at).getTime();

  if (user.subscription_tier === "trial" && nowMs >= trialEndsMs) {
    await userRef.update({
      subscription_tier: "free",
      updated_at: Timestamp.now(),
    });
    throw new AccessError(
      "PAYWALL_REQUIRED",
      "Your trial has ended. Upgrade to ARILOG Pro to continue using AI features.",
      402
    );
  }

  if (user.subscription_tier === "free") {
    throw new AccessError(
      "PAYWALL_REQUIRED",
      "Upgrade to ARILOG Pro to unlock AI Tactical Game Plan.",
      402
    );
  }

  return user;
}

/**
 * Builds a rich, consistent Athlete Profile context block for Gemini prompts.
 */
export function formatAthleteProfileForPrompt(user: AthUser): string {
  const unit = user.preferred_unit || "kg";
  const currentYear = new Date().getFullYear();
  const age =
    user.birth_year && user.birth_year >= 1930 && user.birth_year <= currentYear
      ? currentYear - user.birth_year
      : null;

  let leanMassNote = "";
  if (user.bodyweight && user.body_fat_pct && user.body_fat_pct > 2 && user.body_fat_pct < 65) {
    const lbm = (user.bodyweight * (100 - user.body_fat_pct)) / 100;
    leanMassNote = ` (Est. Lean Mass: ${lbm.toFixed(1)} ${unit})`;
  }

  const goalLabels: Record<AthUser["training_goal"], string> = {
    strength: "Build Strength & PRs",
    recomp: "Fat Loss & Body Recomposition",
    competition: "Hybrid Fitness Race & Functional Throwdown Competition",
    endurance: "Running & Endurance Performance",
    gymnastics: "Unlock Gymnastics & Skills",
    general_fitness: "General Fitness & Longevity",
  };

  let targetRaceNote = "None set";
  if (user.target_race_name) {
    if (user.target_race_date) {
      const targetMs = new Date(`${user.target_race_date}T00:00:00`).getTime();
      const daysLeft = Number.isNaN(targetMs)
        ? null
        : Math.ceil((targetMs - Date.now()) / (24 * 60 * 60 * 1000));
      targetRaceNote = `${user.target_race_name} on ${user.target_race_date}${
        daysLeft !== null && daysLeft >= 0 ? ` (${daysLeft} days away)` : ""
      }`;
    } else {
      targetRaceNote = user.target_race_name;
    }
  }

  const lines = [
    `- Experience Level: ${user.experience_level}`,
    `- Active Training Disciplines: ${user.disciplines.join(", ")}`,
    `- Next Target Race / Event: ${targetRaceNote}`,
    `- Gender: ${user.gender}`,
    `- Age: ${age ? `${age} years old` : "Not provided"}`,
    `- Height: ${user.height_cm ? `${user.height_cm} cm` : "Not provided"}`,
    `- Bodyweight: ${user.bodyweight ? `${user.bodyweight} ${unit}` : "Not provided"}${leanMassNote}`,
    `- Body Fat %: ${user.body_fat_pct ? `${user.body_fat_pct}%` : "Not provided"}`,
    `- Preferred Unit: ${unit}`,
    `- Primary Training Goal: ${goalLabels[user.training_goal] || "General Fitness"}`,
    `- Training Frequency: ${user.training_days_per_week ? `${user.training_days_per_week} days/week` : "Not provided"}`,
    `- Regular/Home Gym: ${user.home_gym || "Not set"}`,
    `- Mastered Skills (can do Rx): ${user.skills.length > 0 ? user.skills.join(", ") : "Not specified (assume standard for experience level)"}`,
    `- Injury / Sensitive Notes: ${user.injury_notes || "None"}`,
  ];

  return lines.join("\n");
}

/**
 * Verifies Pro/VIP/Active-Trial access and 7-day cooldown for AI Personal Coach.
 */
export async function verifyProForCoach(uid: string): Promise<AthUser> {
  const db = getAdminDb();
  const userRef = db.collection("ath_users").doc(uid);
  const snap = await userRef.get();

  if (!snap.exists) {
    throw new AccessError("USER_NOT_FOUND", "User profile not found.", 404);
  }

  const user = hydrateServerUser(uid, snap.data() as Record<string, unknown>);
  const nowMs = Date.now();
  const trialEndsMs = new Date(user.trial_ends_at).getTime();

  if (user.subscription_tier === "trial" && nowMs >= trialEndsMs) {
    await userRef.update({
      subscription_tier: "free",
      updated_at: Timestamp.now(),
    });
    throw new AccessError(
      "PAYWALL_REQUIRED",
      "Your trial has ended. Upgrade to ARILOG Pro to unlock AI Personal Coach.",
      402
    );
  }

  if (user.subscription_tier === "free") {
    throw new AccessError(
      "PAYWALL_REQUIRED",
      "Upgrade to ARILOG Pro to unlock AI Personal Coach.",
      402
    );
  }

  if (user.cached_coach_insight?.updated_at) {
    const lastMs = new Date(user.cached_coach_insight.updated_at).getTime();
    const cooldownMs = COACH_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
    if (!Number.isNaN(lastMs) && nowMs - lastMs < cooldownMs) {
      const daysLeft = Math.ceil((lastMs + cooldownMs - nowMs) / (24 * 60 * 60 * 1000));
      throw new AccessError(
        "COACH_COOLDOWN",
        `AI Coach analysis can be refreshed once per week (${daysLeft} day(s) remaining).`,
        429
      );
    }
  }

  return user;
}

export async function fetchUserWorkoutsServer(uid: string): Promise<AthWorkout[]> {
  const db = getAdminDb();
  const snap = await db
    .collection("ath_workouts")
    .where("uid", "==", uid)
    .get();

  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || uid),
        date: String(data.date || ""),
        created_at: toIso(data.created_at),
        gym_name: String(data.gym_name || ""),
        wod_title: String(data.wod_title || ""),
        part_type: (
          data.part_type === "weightlifting" ||
          data.part_type === "gymnastics" ||
          data.part_type === "cardio" ||
          data.part_type === "hybrid_race" ||
          data.part_type === "running"
            ? data.part_type
            : "metcon"
        ) as AthWorkout["part_type"],
        movement: String(data.movement || ""),
        score_display: String(data.score_display || ""),
        score_numeric: Number(data.score_numeric || 0),
        reps: typeof data.reps === "number" ? data.reps : null,
        unit: (data.unit === "lbs" ? "lbs" : "kg") as AthWorkout["unit"],
        level: (
          data.level === "Scaled" || data.level === "Rx+" ? data.level : "Rx"
        ) as AthWorkout["level"],
        is_pr: Boolean(data.is_pr),
        notes: String(data.notes || ""),
        race_details: (data.race_details as AthWorkout["race_details"]) ?? null,
        run_details: (data.run_details as AthWorkout["run_details"]) ?? null,
      };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.created_at.localeCompare(a.created_at);
    });
}
