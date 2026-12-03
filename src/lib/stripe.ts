import Stripe from "stripe";
import type { BillingInterval, CurrencyCode } from "@/types/arilog";

let stripeInstance: Stripe | null = null;

export function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured in .env.local.");
  }
  if (!stripeInstance) {
    stripeInstance = new Stripe(secretKey);
  }
  return stripeInstance;
}

export function getStripePriceId(
  currency: CurrencyCode,
  interval: BillingInterval
): string {
  const map: Record<CurrencyCode, Record<BillingInterval, string | undefined>> = {
    thb: {
      month: process.env.NEXT_PUBLIC_STRIPE_PRICE_THB_MONTHLY,
      year: process.env.NEXT_PUBLIC_STRIPE_PRICE_THB_YEARLY,
    },
    usd: {
      month: process.env.NEXT_PUBLIC_STRIPE_PRICE_USD_MONTHLY,
      year: process.env.NEXT_PUBLIC_STRIPE_PRICE_USD_YEARLY,
    },
  };

  const priceId = map[currency]?.[interval];
  if (!priceId) {
    throw new Error(
      `Missing Stripe Price ID for currency=${currency}, interval=${interval}. Check .env.local.`
    );
  }
  return priceId;
}
