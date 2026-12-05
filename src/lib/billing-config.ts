/**
 * Billing settings the admin page edits (trial length and Stripe prices), plus the pure Stripe
 * rules the server follows. Stored in Firestore at ath_config/billing; no prices live in code.
 * Pure on purpose: checked by src/lib/billing-config.test.ts without Firebase or Stripe.
 */
import type { BillingInterval, CurrencyCode, SubscriptionTier } from "@/types/arilog";

export const DEFAULT_TRIAL_DAYS = 14;
export const MAX_TRIAL_DAYS = 90;
/** Tags ARILOG's subscriptions on a Stripe account shared with the other ARI apps. */
export const ARILOG_PLAN_KIND = "arilog_plan";
export const PORTAL_TAG = "arilog-plan-v1";
export const CURRENCIES: CurrencyCode[] = ["usd", "thb"];
export const INTERVALS: BillingInterval[] = ["month", "year"];

export interface StripePrice {
  /** What the paywall shows, in whole units (2.99 = $2.99). 0 or null = not on sale. */
  amount: number | null;
  priceId: string;
}
export type StripePrices = Record<CurrencyCode, Record<BillingInterval, StripePrice>>;

export interface BillingConfig {
  trialDays: number;
  prices: StripePrices;
}

const emptyPrice = (): StripePrice => ({ amount: null, priceId: "" });
export function emptyPrices(): StripePrices {
  return {
    usd: { month: emptyPrice(), year: emptyPrice() },
    thb: { month: emptyPrice(), year: emptyPrice() },
  };
}
export const DEFAULT_BILLING_CONFIG: BillingConfig = {
  trialDays: DEFAULT_TRIAL_DAYS,
  prices: emptyPrices(),
};

function isTrialDays(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_TRIAL_DAYS;
}

/** Reads the stored document leniently: anything missing or broken falls back to the defaults. */
export function parseBillingConfig(raw: unknown): BillingConfig {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const prices = emptyPrices();
  const rawPrices = (data.prices && typeof data.prices === "object" ? data.prices : {}) as Record<
    string,
    unknown
  >;
  for (const currency of CURRENCIES) {
    const byInterval = (rawPrices[currency] ?? {}) as Record<string, unknown>;
    for (const interval of INTERVALS) {
      const p = (byInterval[interval] ?? {}) as Record<string, unknown>;
      const amount = typeof p.amount === "number" && p.amount > 0 ? p.amount : null;
      const priceId = typeof p.priceId === "string" ? p.priceId.trim() : "";
      prices[currency][interval] = { amount, priceId };
    }
  }
  return {
    trialDays: isTrialDays(data.trialDays) ? data.trialDays : DEFAULT_TRIAL_DAYS,
    prices,
  };
}

/** Checks what the admin page sends. Returns the clean config or the first problem found. */
export function validateBillingInput(
  raw: unknown
): { ok: true; config: BillingConfig } | { ok: false; problem: string } {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (!isTrialDays(data.trialDays)) return { ok: false, problem: "BAD_TRIAL_DAYS" };
  const parsed = parseBillingConfig(data);
  const rawPrices = (data.prices ?? {}) as Record<string, Record<string, Record<string, unknown>>>;
  for (const currency of CURRENCIES) {
    for (const interval of INTERVALS) {
      const sent = rawPrices[currency]?.[interval] ?? {};
      const amount = sent.amount;
      if (amount !== null && amount !== undefined && amount !== 0) {
        if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0 || amount > 100000) {
          return { ok: false, problem: "BAD_AMOUNT" };
        }
        // Stripe charges in cents/satang, so at most two decimals.
        if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
          return { ok: false, problem: "BAD_AMOUNT" };
        }
      }
      const price = parsed.prices[currency][interval];
      if (price.priceId && !/^price_[A-Za-z0-9]{6,64}$/.test(price.priceId)) {
        return { ok: false, problem: "BAD_PRICE_ID" };
      }
      // An amount without a price ID (or the reverse) would show a price nobody can pay.
      if (Boolean(price.amount) !== Boolean(price.priceId)) {
        return { ok: false, problem: "PRICE_INCOMPLETE" };
      }
    }
  }
  return { ok: true, config: parsed };
}

/** Compares a Stripe Price object with what the admin typed. null = matches. */
export function stripePriceProblem(
  stripePrice: {
    active?: boolean;
    currency?: string;
    unit_amount?: number | null;
    recurring?: { interval?: string; interval_count?: number } | null;
  },
  currency: CurrencyCode,
  interval: BillingInterval,
  amount: number
): string | null {
  if (stripePrice.active === false) return "PRICE_INACTIVE";
  if (stripePrice.currency !== currency) return "PRICE_CURRENCY";
  if (stripePrice.recurring?.interval !== interval || (stripePrice.recurring.interval_count ?? 1) !== 1) {
    return "PRICE_INTERVAL";
  }
  if (stripePrice.unit_amount !== Math.round(amount * 100)) return "PRICE_AMOUNT";
  return null;
}

export function intervalsOnSale(config: BillingConfig, currency: CurrencyCode): BillingInterval[] {
  return INTERVALS.filter((i) => {
    const p = config.prices[currency][i];
    return Boolean(p.amount && p.priceId);
  });
}

/** The user's own currency if it has prices, else any currency that does, else null. */
export function currencyOnSale(config: BillingConfig, preferred: CurrencyCode): CurrencyCode | null {
  if (intervalsOnSale(config, preferred).length) return preferred;
  return CURRENCIES.find((c) => intervalsOnSale(config, c).length) ?? null;
}

export function formatPrice(amount: number, currency: CurrencyCode, lang: "en" | "th"): string {
  return new Intl.NumberFormat(lang === "th" ? "th-TH" : "en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Percent saved by paying yearly instead of 12 months, rounded down; 0 when not cheaper. */
export function yearlySavingsPercent(monthly: number | null, yearly: number | null): number {
  if (!monthly || !yearly) return 0;
  const full = monthly * 12;
  return yearly < full ? Math.floor(((full - yearly) / full) * 100) : 0;
}

// ---------------------------------------------------------------------------
// Stripe subscription → ARILOG account
// ---------------------------------------------------------------------------

/** Statuses that keep Pro: Stripe is still collecting during past_due, so access stays. */
export const LIVE_STRIPE_STATUSES = ["active", "trialing", "past_due"];
/** Statuses that end Pro for good. incomplete is left alone: the first payment may still succeed. */
export const ENDED_STRIPE_STATUSES = ["canceled", "unpaid", "incomplete_expired", "paused"];

export interface StripeSubscriptionState {
  subscription_id: string;
  status: string;
  interval: BillingInterval | null;
  cancel_at_period_end: boolean;
  current_period_end_ms: number | null;
}

/** Reads the stored `stripe_subscription` map; anything malformed reads as none. */
export function parseStripeSubscription(raw: unknown): StripeSubscriptionState | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (typeof d.subscription_id !== "string" || typeof d.status !== "string") return null;
  return {
    subscription_id: d.subscription_id,
    status: d.status,
    interval: d.interval === "month" || d.interval === "year" ? d.interval : null,
    cancel_at_period_end: d.cancel_at_period_end === true,
    current_period_end_ms: typeof d.current_period_end_ms === "number" ? d.current_period_end_ms : null,
  };
}

export type TierChange =
  | { change: false }
  | { change: true; tier: SubscriptionTier };

/**
 * What a subscription's status means for the account's tier.
 * Lifetime VIP is never touched. When a paid plan ends while trial days are left, the trial comes back.
 */
export function tierFromSubscription(
  status: string,
  current: { tier: unknown; trialEndsAtMs: number | null },
  nowMs: number
): TierChange {
  if (current.tier === "lifetime_vip") return { change: false };
  if (LIVE_STRIPE_STATUSES.includes(status)) return { change: true, tier: "pro" };
  if (ENDED_STRIPE_STATUSES.includes(status)) {
    if (current.tier !== "pro") return { change: false };
    const trialLeft = current.trialEndsAtMs !== null && current.trialEndsAtMs > nowMs;
    return { change: true, tier: trialLeft ? "trial" : "free" };
  }
  return { change: false };
}

/** Days left in a trial carry over into Checkout, when there are enough of them for Stripe (48 h). */
export function checkoutTrialEnd(
  tier: unknown,
  trialEndsAtMs: number | null,
  nowMs: number
): number | undefined {
  if (tier !== "trial" || !trialEndsAtMs) return undefined;
  const margin = 2 * 24 * 3600 * 1000 + 60 * 60 * 1000;
  if (trialEndsAtMs <= nowMs + margin) return undefined;
  return Math.floor(trialEndsAtMs / 1000);
}
