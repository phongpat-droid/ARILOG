import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-errors";
import {
  ARILOG_PLAN_KIND,
  LIVE_STRIPE_STATUSES,
  checkoutTrialEnd,
  parseStripeSubscription,
} from "@/lib/billing-config";
import { toMillis } from "@/lib/admin-auth";
import { getAdminDb, verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import { AccessError } from "@/lib/server-access";
import { appUrl, getStripeClient, loadBillingConfig } from "@/lib/stripe";
import type { BillingInterval, CurrencyCode } from "@/types/arilog";

export async function POST(request: Request) {
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const body = (await request.json()) as {
      currency?: CurrencyCode;
      interval?: BillingInterval;
    };

    const currency: CurrencyCode = body.currency === "thb" ? "thb" : "usd";
    const interval: BillingInterval = body.interval === "month" ? "month" : "year";

    // The price comes from the admin page, never from the client or the code.
    const config = await loadBillingConfig();
    const { amount, priceId } = config.prices[currency][interval];
    if (!amount || !priceId) {
      throw new AccessError("PRICE_NOT_ON_SALE", "This plan is not on sale.", 400);
    }
    const stripe = getStripeClient();

    const userSnap = await getAdminDb().collection("ath_users").doc(decoded.uid).get();
    const userData = userSnap.data() || {};
    if (userData.subscription_tier === "lifetime_vip") {
      throw new AccessError("ALREADY_VIP", "This account already has Lifetime VIP.", 409);
    }
    const current = parseStripeSubscription(userData.stripe_subscription);
    if (current && LIVE_STRIPE_STATUSES.includes(current.status)) {
      throw new AccessError(
        "ALREADY_SUBSCRIBED",
        "This account already has a plan. Use Manage Subscription to change it.",
        409
      );
    }
    const existingCustomerId =
      typeof userData.stripe_customer_id === "string" ? userData.stripe_customer_id : undefined;

    const origin = appUrl(request);
    const metadata = { kind: ARILOG_PLAN_KIND, uid: decoded.uid, currency, interval };
    // Days left in the trial carry over, so starting a plan early never shortens the trial.
    const trialEnd = checkoutTrialEnd(
      userData.subscription_tier,
      toMillis(userData.trial_ends_at),
      Date.now()
    );

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: decoded.uid,
      customer: existingCustomerId,
      customer_email: existingCustomerId ? undefined : decoded.email || undefined,
      metadata,
      subscription_data: { metadata, ...(trialEnd ? { trial_end: trialEnd } : {}) },
      success_url: `${origin}/profile/settings?checkout=success`,
      cancel_url: `${origin}/profile/settings?checkout=cancelled`,
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    return apiErrorResponse(err, "Failed to create Stripe checkout");
  }
}
