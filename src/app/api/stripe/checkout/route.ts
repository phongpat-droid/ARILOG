import { NextResponse } from "next/server";
import { getAdminDb, verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import { getStripeClient, getStripePriceId } from "@/lib/stripe";
import type { BillingInterval, CurrencyCode } from "@/types/arilog";

export async function POST(request: Request) {
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const body = (await request.json()) as {
      currency?: CurrencyCode;
      interval?: BillingInterval;
    };

    const currency: CurrencyCode = body.currency === "thb" ? "thb" : "usd";
    const interval: BillingInterval =
      body.interval === "month" ? "month" : "year";

    const priceId = getStripePriceId(currency, interval);
    const stripe = getStripeClient();

    const userSnap = await getAdminDb()
      .collection("ath_users")
      .doc(decoded.uid)
      .get();
    const userData = userSnap.data() || {};
    const existingCustomerId =
      typeof userData.stripe_customer_id === "string"
        ? userData.stripe_customer_id
        : undefined;

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      request.headers.get("origin") ||
      "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: decoded.uid,
      customer: existingCustomerId,
      customer_email: existingCustomerId ? undefined : decoded.email || undefined,
      metadata: {
        uid: decoded.uid,
        currency,
        interval,
      },
      subscription_data: {
        metadata: {
          uid: decoded.uid,
        },
      },
      success_url: `${appUrl}/profile?checkout=success`,
      cancel_url: `${appUrl}/profile?checkout=cancelled`,
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to create Stripe checkout";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
