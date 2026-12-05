import Stripe from "stripe";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  ARILOG_PLAN_KIND,
  PORTAL_TAG,
  parseBillingConfig,
  type BillingConfig,
  type StripeSubscriptionState,
} from "@/lib/billing-config";
import { AccessError } from "@/lib/server-access";
import type { BillingInterval } from "@/types/arilog";

let stripeInstance: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new AccessError("CARD_NOT_READY", "Card payments are not set up yet.", 503);
  }
  if (!stripeInstance) {
    stripeInstance = new Stripe(secretKey);
  }
  return stripeInstance;
}

export const billingConfigRef = () => getAdminDb().collection("ath_config").doc("billing");

/** Trial length and prices as the admin page saved them (defaults when never saved). */
export async function loadBillingConfig(): Promise<BillingConfig> {
  const snap = await billingConfigRef().get();
  return parseBillingConfig(snap.exists ? snap.data() : null);
}

/** The return address for Checkout and the Portal. */
export function appUrl(request: Request): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    request.headers.get("origin") ||
    "http://localhost:3000"
  );
}

/** A Portal setup of ARILOG's own, so customers cannot switch to another ARI app's plan. */
export async function portalConfigurationId(stripe: Stripe): Promise<string | undefined> {
  try {
    const list = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
    const existing = list.data.find((item) => item.metadata?.app === PORTAL_TAG);
    if (existing) return existing.id;
    const created = await stripe.billingPortal.configurations.create(
      {
        business_profile: { headline: "Your ARILOG Pro plan" },
        features: {
          payment_method_update: { enabled: true },
          invoice_history: { enabled: true },
          subscription_cancel: { enabled: true, mode: "at_period_end" },
          subscription_update: { enabled: false },
          customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
        },
        metadata: { app: PORTAL_TAG },
      },
      { idempotencyKey: PORTAL_TAG }
    );
    return created.id;
  } catch (err) {
    console.warn("[stripe] default portal configuration", err instanceof Error ? err.message : err);
    return undefined;
  }
}

export function isArilogSubscription(sub: Stripe.Subscription): boolean {
  return sub.metadata?.kind === ARILOG_PLAN_KIND;
}

/** The parts of a subscription the account keeps (shown on the settings page). */
export function subscriptionState(sub: Stripe.Subscription): StripeSubscriptionState {
  const item = sub.items?.data?.[0];
  const rawInterval = item?.price?.recurring?.interval;
  const interval: BillingInterval | null =
    rawInterval === "month" || rawInterval === "year" ? rawInterval : null;
  // Since API 2025-03-31 the period end lives on the item; older payloads had it on the subscription.
  const legacyEnd = (sub as unknown as { current_period_end?: number }).current_period_end;
  const periodEnd = item?.current_period_end ?? legacyEnd ?? null;
  return {
    subscription_id: sub.id,
    status: sub.status,
    interval,
    cancel_at_period_end: Boolean(sub.cancel_at_period_end),
    current_period_end_ms: periodEnd ? periodEnd * 1000 : null,
  };
}

/** Stops billing when an account is deleted, so nobody pays for an account that is gone. */
export async function cancelSubscriptionForDeletedAccount(
  data: Record<string, unknown> | undefined
): Promise<void> {
  const sub = data?.stripe_subscription as { subscription_id?: unknown; status?: unknown } | undefined;
  const id = typeof sub?.subscription_id === "string" ? sub.subscription_id : "";
  if (!id || sub?.status === "canceled") return;
  const stripe = getStripeClient();
  try {
    await stripe.subscriptions.cancel(id);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== "resource_missing") throw err;
  }
}
