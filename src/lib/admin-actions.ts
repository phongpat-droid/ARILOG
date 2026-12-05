/** What the admin page may change on an account. Pure, so it can be checked without Firebase. */
export type AdminUserAction = "extend_trial" | "revoke_vip";

export const MAX_TRIAL_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AdminPlan =
  | { ok: true; tier: "trial" | "free"; trialEndsAtMs?: number }
  | { ok: false; reason: string };

export function planUserAction(
  user: { tier: unknown; trialEndsAtMs: number | null },
  action: unknown,
  days: unknown,
  nowMs: number
): AdminPlan {
  if (action === "extend_trial") {
    // Paid and VIP accounts must not be turned back into trials.
    if (user.tier !== "trial" && user.tier !== "free") return { ok: false, reason: "NOT_TRIAL" };
    if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > MAX_TRIAL_DAYS) {
      return { ok: false, reason: "BAD_DAYS" };
    }
    const from = Math.max(nowMs, user.trialEndsAtMs ?? 0);
    return { ok: true, tier: "trial", trialEndsAtMs: from + days * DAY_MS };
  }
  if (action === "revoke_vip") {
    if (user.tier !== "lifetime_vip") return { ok: false, reason: "NOT_VIP" };
    return { ok: true, tier: "free" };
  }
  return { ok: false, reason: "BAD_ACTION" };
}
