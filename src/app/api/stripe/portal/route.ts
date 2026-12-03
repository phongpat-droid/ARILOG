import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-errors";
import { getAdminDb, verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import { getStripeClient } from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const userSnap = await getAdminDb()
      .collection("ath_users")
      .doc(decoded.uid)
      .get();
    const customerId = userSnap.data()?.stripe_customer_id;

    if (!customerId || typeof customerId !== "string") {
      return NextResponse.json(
        { error: "No active Stripe billing profile found for this account." },
        { status: 400 }
      );
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      request.headers.get("origin") ||
      "http://localhost:3000";

    const stripe = getStripeClient();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${appUrl}/profile`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (err) {
    return apiErrorResponse(err, "Failed to open Stripe billing portal");
  }
}
