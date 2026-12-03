import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { AthWorkout } from "@/types/arilog";

function toIso(val: unknown): string {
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

export function subscribeUserWorkouts(
  uid: string,
  onData: (workouts: AthWorkout[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    onData([]);
    return () => {};
  }

  // Query by uid only and sort client-side as a resilient fallback if composite index isn't deployed yet
  const q = query(collection(db, "ath_workouts"), where("uid", "==", uid));

  return onSnapshot(
    q,
    (snap) => {
      const items: AthWorkout[] = snap.docs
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
              data.level === "Scaled" || data.level === "Rx+"
                ? data.level
                : "Rx"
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
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export type NewWorkoutInput = Omit<AthWorkout, "id" | "created_at">;

export async function createWorkoutLog(
  input: NewWorkoutInput
): Promise<AthWorkout> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore not configured");

  const now = new Date();
  const payload = {
    ...input,
    race_details: input.race_details ?? null,
    run_details: input.run_details ?? null,
    created_at: Timestamp.fromDate(now),
  };
  const docRef = await addDoc(collection(db, "ath_workouts"), payload);

  return {
    ...input,
    race_details: input.race_details ?? null,
    run_details: input.run_details ?? null,
    id: docRef.id,
    created_at: now.toISOString(),
  };
}

export async function updateWorkoutLog(
  id: string,
  patch: Partial<Omit<AthWorkout, "id" | "uid" | "created_at">>
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore not configured");
  await updateDoc(doc(db, "ath_workouts", id), patch);
}

export async function deleteWorkoutLog(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore not configured");
  await deleteDoc(doc(db, "ath_workouts", id));
}

// Keep orderBy imported cleanly for future indexed pagination
export { orderBy };
