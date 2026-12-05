import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-errors";
import { CURRENCIES, INTERVALS, intervalsOnSale } from "@/lib/billing-config";
import { isStripeConfigured, loadBillingConfig } from "@/lib/stripe";
import type { BillingInterval, CurrencyCode } from "@/types/arilog";

export const dynamic = "force-dynamic";

/** Public: trial length and the prices on sale (amounts only, no Stripe IDs). */
export async function GET() {
  try {
    const config = await loadBillingConfig();
    const prices = {} as Record<CurrencyCode, Record<BillingInterval, number | null>>;
    for (const currency of CURRENCIES) {
      const onSale = intervalsOnSale(config, currency);
      prices[currency] = { month: null, year: null };
      for (const interval of INTERVALS) {
        if (onSale.includes(interval)) prices[currency][interval] = config.prices[currency][interval].amount;
      }
    }
    return NextResponse.json(
      { trialDays: config.trialDays, prices, cardReady: isStripeConfigured() },
      // Not cached: sign-up writes the trial length the rules compare with the live setting.
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(err, "Failed to load prices");
  }
}
