/**
 * The account summary ARILOG sends to the platform overview
 * (ARIKIT/docs/SUPERADMIN_PHASE1.md). Accounts only: never workouts, body or health data.
 */
import { getCurrentUtcMonth } from "./access-control";

export interface AdminAccount {
  email?: unknown;
  displayName?: unknown;
  tier?: unknown;
  trialEndsAtMs: number | null;
  scanUsage?: unknown;
}

const SOON_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_EXPIRING = 50;

const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 200) : "");

export function summariseAthletes(accounts: readonly AdminAccount[], nowMs: number) {
  const counts = { total: 0, trial: 0, paid: 0, free: 0, expired: 0, suspended: 0 };
  const expiringSoon: { email: string; name: string; plan: string; expiresAt: string }[] = [];
  const month = getCurrentUtcMonth(new Date(nowMs));
  let aiUsedThisMonth = 0;

  for (const account of accounts) {
    counts.total += 1;
    const usage = account.scanUsage as { month?: unknown; count?: unknown } | null | undefined;
    if (usage?.month === month) aiUsedThisMonth += Number(usage.count) || 0;

    if (account.tier === "pro") counts.paid += 1;
    // Lifetime VIP is full access that nobody pays for.
    else if (account.tier === "lifetime_vip") counts.free += 1;
    // "free" is what an ended trial or subscription turns into.
    else if (account.tier === "free") counts.expired += 1;
    else {
      const ends = account.trialEndsAtMs;
      if (ends === null || ends <= nowMs) counts.expired += 1;
      else {
        counts.trial += 1;
        if (ends <= nowMs + SOON_MS) {
          expiringSoon.push({
            email: text(account.email),
            name: text(account.displayName),
            plan: "trial",
            expiresAt: new Date(ends).toISOString(),
          });
        }
      }
    }
  }
  expiringSoon.sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));

  return {
    app: "arilog",
    generatedAt: new Date(nowMs).toISOString(),
    counts,
    expiringSoon: expiringSoon.slice(0, MAX_EXPIRING),
    pending: 0,
    aiUsedThisMonth,
  };
}
