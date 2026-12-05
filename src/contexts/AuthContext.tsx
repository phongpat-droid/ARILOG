"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  Timestamp,
} from "firebase/firestore";
import {
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import { detectDefaultUnit, getDeviceTimezone } from "@/lib/locale";
import { getCurrentUtcMonth } from "@/lib/access-control";
import { fetchPublicBilling } from "@/lib/billing-client";
import { parseStripeSubscription } from "@/lib/billing-config";
import { useI18n } from "@/contexts/I18nContext";
import type { AthUser, Language } from "@/types/arilog";

function toIsoString(val: unknown): string {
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

function hydrateAthUser(uid: string, raw: Record<string, unknown>): AthUser {
  const cached = raw.cached_coach_insight as Record<string, unknown> | null | undefined;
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
    timezone: (raw.timezone as string) || getDeviceTimezone(),
    experience_level:
      raw.experience_level === "beginner" ||
      raw.experience_level === "advanced"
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
    trial_ends_at: toIsoString(raw.trial_ends_at),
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
          updated_at: toIsoString(cached.updated_at),
        }
      : null,
    connected_gym_code: (raw.connected_gym_code as string | null) ?? null,
    created_at: toIsoString(raw.created_at),
    updated_at: toIsoString(raw.updated_at),
  };
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: AthUser | null;
  loading: boolean;
  configured: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateUserProfile: (
    patch: Partial<
      Pick<
        AthUser,
        | "display_name"
        | "board_aliases"
        | "home_gym"
        | "preferred_unit"
        | "preferred_lang"
        | "timezone"
        | "experience_level"
        | "bodyweight"
        | "height_cm"
        | "body_fat_pct"
        | "birth_year"
        | "training_goal"
        | "training_days_per_week"
        | "disciplines"
        | "target_race_name"
        | "target_race_date"
        | "skills"
        | "gender"
        | "injury_notes"
        | "onboarding_completed"
        | "connected_gym_code"
      >
    >
  ) => Promise<void>;
  getIdToken: () => Promise<string>;
  /** True when the account has the `admin` claim (scripts/set-admin.ts). */
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  firebaseUser: null,
  profile: null,
  loading: true,
  configured: false,
  signInGoogle: async () => {},
  signInEmail: async () => {},
  signUpEmail: async () => {},
  signOut: async () => {},
  updateUserProfile: async () => {},
  getIdToken: async () => "",
  isAdmin: false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isFirebaseClientConfigured();
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<AthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);
  const { setLang } = useI18n();

  const ensureUserDoc = useCallback(async (user: FirebaseUser) => {
    const db = getFirebaseDb();
    if (!db) return;

    const ref = doc(db, "ath_users", user.uid);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      // Trial length comes from the admin page (ath_config/billing); the rules check the same value.
      const { trialDays } = await fetchPublicBilling();
      const now = new Date();
      const trialEnd = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
      const defaultName =
        user.displayName?.trim() || user.email?.split("@")[0] || "Athlete";
      const firstToken = defaultName.split(/\s+/)[0];

      await setDoc(ref, {
        email: user.email || null,
        display_name: defaultName,
        board_aliases: firstToken ? [firstToken] : [],
        home_gym: "",
        preferred_unit: detectDefaultUnit(),
        preferred_lang: "en" as Language,
        timezone: getDeviceTimezone(),
        experience_level: "intermediate",
        bodyweight: null,
        height_cm: null,
        body_fat_pct: null,
        birth_year: null,
        training_goal: "general_fitness",
        training_days_per_week: null,
        disciplines: ["functional_fitness", "weightlifting"],
        target_race_name: "",
        target_race_date: null,
        skills: [],
        gender: "prefer_not_to_say",
        injury_notes: "",
        onboarding_completed: false,
        subscription_tier: "trial",
        trial_ends_at: Timestamp.fromDate(trialEnd),
        promo_code_used: null,
        stripe_customer_id: null,
        stripe_subscription: null,
        ai_scan_usage: { month: getCurrentUtcMonth(now), count: 0 },
        cached_coach_insight: null,
        connected_gym_code: null,
        created_at: Timestamp.fromDate(now),
        updated_at: Timestamp.fromDate(now),
      });
    } else {
      // Keep timezone synced with device automatically
      const currentTz = getDeviceTimezone();
      if (snap.data()?.timezone !== currentTz) {
        updateDoc(ref, {
          timezone: currentTz,
          updated_at: Timestamp.now(),
        }).catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    if (!auth || !db) {
      setLoading(false);
      return;
    }

    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        await ensureUserDoc(user);
        const ref = doc(db, "ath_users", user.uid);
        unsubProfile = onSnapshot(
          ref,
          (snap) => {
            if (snap.exists()) {
              const hydrated = hydrateAthUser(
                user.uid,
                snap.data() as Record<string, unknown>
              );
              setProfile(hydrated);
              setLang(hydrated.preferred_lang);
            }
            setLoading(false);
          },
          () => {
            setLoading(false);
          }
        );
      } catch {
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [configured, ensureUserDoc, setLang]);

  const signInGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase Auth not configured.");
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase Auth not configured.");
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUpEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Firebase Auth not configured.");
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      await ensureUserDoc(cred.user);
    },
    [ensureUserDoc]
  );

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await firebaseSignOut(auth);
  }, []);

  const updateUserProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          AthUser,
          | "display_name"
          | "board_aliases"
          | "home_gym"
          | "preferred_unit"
          | "preferred_lang"
          | "timezone"
          | "experience_level"
          | "bodyweight"
          | "height_cm"
          | "body_fat_pct"
          | "birth_year"
          | "training_goal"
          | "training_days_per_week"
          | "skills"
          | "gender"
          | "injury_notes"
          | "onboarding_completed"
          | "connected_gym_code"
        >
      >
    ) => {
      const db = getFirebaseDb();
      if (!db || !firebaseUser) return;
      const ref = doc(db, "ath_users", firebaseUser.uid);
      await updateDoc(ref, {
        ...patch,
        updated_at: Timestamp.now(),
      });
      if (patch.preferred_lang) {
        setLang(patch.preferred_lang);
      }
    },
    [firebaseUser, setLang]
  );

  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let live = true;
    setIsAdmin(false);
    if (!firebaseUser) return;
    // Forcing a refresh picks up a claim granted after sign-in, without signing out.
    firebaseUser
      .getIdTokenResult(true)
      .then((result) => {
        if (live) setIsAdmin(result.claims.admin === true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [firebaseUser]);

  const getIdToken = useCallback(async () => {
    if (!firebaseUser) throw new Error("Not authenticated");
    return firebaseUser.getIdToken();
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        configured,
        signInGoogle,
        signInEmail,
        signUpEmail,
        signOut,
        updateUserProfile,
        getIdToken,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
