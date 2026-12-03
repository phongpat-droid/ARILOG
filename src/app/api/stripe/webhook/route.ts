import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import type Stripe from "stripe";
import { getAdminDb } from "@/lib/firebase/admin";
import { getStripeClient } from "@/lib/stripe";

async function findUidByCustomerId(customerId: string): Promise<string | null> {
  const snap = await getAdminDb()
    .collection("ath_users")
    .where("stripe_customer_id", "==", customerId)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].id;
}

async function updateUserSubscription(
  uid: string,
  nextTier: "pro" | "free",
  stripeCustomerId?: string | null
) {
  const db = getAdminDb();
  const ref = db.collection("ath_users").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return;

  const currentTier = snap.data()?.subscription_tier;
  // Never downgrade a Lifetime VIP tester account
  const finalTier = currentTier === "lifetime_vip" ? "lifetime_vip" : nextTier;

  const updatePayload: Record<string, unknown> = {
    subscription_tier: finalTier,
    updated_at: Timestamp.now(),
  };
  if (stripeCustomerId) {
    updatePayload.stripe_customer_id = stripeCustomerId;
  }

  await ref.update(updatePayload);
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not configured." },
      { status: 500 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  let event: Stripe.Event;
  try {
    const rawBody = await request.text();
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Webhook signature verification failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const uid = session.client_reference_id || session.metadata?.uid;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id || null;

        if (uid) {
          await updateUserSubscription(uid, "pro", customerId);
        }
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        const uid =
          sub.metadata?.uid ||
          (customerId ? await findUidByCustomerId(customerId) : null);

        if (uid) {
          const isActive =
            sub.status === "active" || sub.status === "trialing";
          await updateUserSubscription(
            uid,
            isActive ? "pro" : "free",
            customerId
          );
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        const uid =
          sub.metadata?.uid ||
          (customerId ? await findUidByCustomerId(customerId) : null);

        if (uid) {
          await updateUserSubscription(uid, "free", customerId);
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Webhook handler failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
