"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  subscribeUserWorkouts,
  createWorkoutLog,
  updateWorkoutLog,
  deleteWorkoutLog,
  type NewWorkoutInput,
} from "@/lib/workouts-client";
import type { AthWorkout } from "@/types/arilog";

interface WorkoutsContextValue {
  workouts: AthWorkout[];
  loading: boolean;
  addWorkout: (input: Omit<NewWorkoutInput, "uid">) => Promise<AthWorkout>;
  editWorkout: (
    id: string,
    patch: Partial<Omit<AthWorkout, "id" | "uid" | "created_at">>
  ) => Promise<void>;
  removeWorkout: (id: string) => Promise<void>;
}

const WorkoutsContext = createContext<WorkoutsContextValue>({
  workouts: [],
  loading: true,
  addWorkout: async () => {
    throw new Error("Not ready");
  },
  editWorkout: async () => {},
  removeWorkout: async () => {},
});

export function WorkoutsProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser } = useAuth();
  const [workouts, setWorkouts] = useState<AthWorkout[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) {
      setWorkouts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeUserWorkouts(
      firebaseUser.uid,
      (list) => {
        setWorkouts(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsub();
  }, [firebaseUser]);

  const addWorkout = useCallback(
    async (input: Omit<NewWorkoutInput, "uid">) => {
      if (!firebaseUser) throw new Error("Not authenticated");
      return createWorkoutLog({ ...input, uid: firebaseUser.uid });
    },
    [firebaseUser]
  );

  const editWorkout = useCallback(
    async (
      id: string,
      patch: Partial<Omit<AthWorkout, "id" | "uid" | "created_at">>
    ) => {
      await updateWorkoutLog(id, patch);
    },
    []
  );

  const removeWorkout = useCallback(async (id: string) => {
    await deleteWorkoutLog(id);
  }, []);

  return (
    <WorkoutsContext.Provider
      value={{ workouts, loading, addWorkout, editWorkout, removeWorkout }}
    >
      {children}
    </WorkoutsContext.Provider>
  );
}

export function useWorkouts() {
  return useContext(WorkoutsContext);
}
