"use client";

import { useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { convertWeight } from "@/lib/fitness-math";
import type { WeightUnit } from "@/types/arilog";

/** Changes the preferred unit and converts bodyweight with it (1 decimal, so toggling back does not drift). */
export function useUnitSwitch() {
  const { profile, updateUserProfile } = useAuth();
  return useCallback(
    async (nextUnit: WeightUnit) => {
      if (!profile || profile.preferred_unit === nextUnit) return;
      const bodyweight = profile.bodyweight
        ? Math.round(convertWeight(profile.bodyweight, profile.preferred_unit, nextUnit) * 10) / 10
        : profile.bodyweight;
      await updateUserProfile({ preferred_unit: nextUnit, bodyweight });
    },
    [profile, updateUserProfile]
  );
}
