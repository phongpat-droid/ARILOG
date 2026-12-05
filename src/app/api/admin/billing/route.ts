import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { auditEntry, requireAdmin } from "@/lib/admin-auth";
import { apiErrorResponse } from "@/lib/api-errors";
import {
  CURRENCIES,
  INTERVALS,
  stripePriceProblem,
  validateBillingInput,
} from "@/lib/billing-config";
import { getAdminDb } from "@/lib/firebase/admin";
import { AccessError } from "@/lib/server-access";
import {
  billingConfigRef,
  getStripeClient,
  isStripeConfigured,
  loadBillingConfig,
} from "@/lib/stripe";

export const dynamic = "force-dynamic";

/** Trial length and Stripe prices, plus whether the server has its Stripe keys. */
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    return NextResponse.json({
      config: await loadBillingConfig(),
      stripeReady: isStripeConfigured(),
      webhookReady: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
    });
  } catch (err) {
    return apiErrorResponse(err, "Failed to load billing settings");
  }
}

/** `{trialDays, prices}`. Each price is checked against Stripe when the server has its key. */
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const checked = validateBillingInput(await request.json());
    if (!checked.ok) throw new AccessError(checked.problem, "Please check the values.", 400);
    const { config } = checked;

    if (isStripeConfigured()) {
      const stripe = getStripeClient();
      for (const currency of CURRENCIES) {
        for (const interval of INTERVALS) {
          const { amount, priceId } = config.prices[currency][interval];
          if (!amount || !priceId) continue;
          let problem: string | null;
          try {
            problem = stripePriceProblem(await stripe.prices.retrieve(priceId), currency, interval, amount);
          } catch {
            problem = "PRICE_NOT_FOUND";
          }
          if (problem) {
            throw new AccessError(problem, `${currency.toUpperCase()} ${interval}: ${problem}`, 400);
          }
        }
      }
    }

    const db = getAdminDb();
    const audit = auditEntry(
      admin,
      "billing_update",
      "ath_config/billing",
      [
        `trial ${config.trialDays}d`,
        ...CURRENCIES.flatMap((c) =>
          INTERVALS.map((i) => `${c}/${i} ${config.prices[c][i].amount ?? "-"}`)
        ),
      ].join(", ")
    );
    const batch = db.batch();
    batch.set(billingConfigRef(), { ...config, updated_at: Timestamp.now(), updated_by: admin.email });
    batch.set(audit.ref, audit.data);
    await batch.commit();
    return NextResponse.json({ ok: true, checkedWithStripe: isStripeConfigured() });
  } catch (err) {
    return apiErrorResponse(err, "Failed to save billing settings");
  }
}
