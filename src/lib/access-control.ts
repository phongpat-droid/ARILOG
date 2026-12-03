import type { AthUser, SubscriptionTier } from "@/types/arilog";

export const FAIR_USE_MONTHLY_SCANS = 60;
export const COACH_COOLDOWN_DAYS = 7;
export const DAILY_ANALYSIS_LIMIT = 20;

export function getCurrentUtcMonth(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getEffectiveTier(
  user: Pick<AthUser, "subscription_tier" | "trial_ends_at">
): SubscriptionTier {
  if (user.subscription_tier === "lifetime_vip" || user.subscription_tier === "pro") {
    return user.subscription_tier;
  }
  if (user.subscription_tier === "trial") {
    const endsAt = new Date(user.trial_ends_at).getTime();
    if (!Number.isNaN(endsAt) && Date.now() < endsAt) {
      return "trial";
    }
    return "free";
  }
  return "free";
}

export function hasProAccess(
  user: Pick<AthUser, "subscription_tier" | "trial_ends_at">
): boolean {
  const tier = getEffectiveTier(user);
  return tier === "lifetime_vip" || tier === "pro" || tier === "trial";
}

export function getMonthlyScanStatus(
  user: Pick<AthUser, "ai_scan_usage">
): { used: number; limit: number; remaining: number; exceeded: boolean } {
  const currentMonth = getCurrentUtcMonth();
  const used =
    user.ai_scan_usage && user.ai_scan_usage.month === currentMonth
      ? user.ai_scan_usage.count
      : 0;
  const remaining = Math.max(0, FAIR_USE_MONTHLY_SCANS - used);
  return {
    used,
    limit: FAIR_USE_MONTHLY_SCANS,
    remaining,
    exceeded: used >= FAIR_USE_MONTHLY_SCANS,
  };
}

export function getCoachCooldownStatus(
  user: Pick<AthUser, "cached_coach_insight">
): {
  canRequest: boolean;
  nextAvailableIso: string | null;
  daysRemaining: number;
} {
  const updatedAt = user.cached_coach_insight?.updated_at;
  if (!updatedAt) {
    return { canRequest: true, nextAvailableIso: null, daysRemaining: 0 };
  }
  const updatedMs = new Date(updatedAt).getTime();
  if (Number.isNaN(updatedMs)) {
    return { canRequest: true, nextAvailableIso: null, daysRemaining: 0 };
  }
  const cooldownMs = COACH_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const nextMs = updatedMs + cooldownMs;
  const diff = nextMs - Date.now();
  if (diff <= 0) {
    return { canRequest: true, nextAvailableIso: null, daysRemaining: 0 };
  }
  return {
    canRequest: false,
    nextAvailableIso: new Date(nextMs).toISOString(),
    daysRemaining: Math.ceil(diff / (24 * 60 * 60 * 1000)),
  };
}
