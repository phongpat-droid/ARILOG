import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import type Stripe from "stripe";
import { toMillis } from "@/lib/admin-auth";
import {
  ARILOG_PLAN_KIND,
  LIVE_STRIPE_STATUSES,
  parseStripeSubscription,
  tierFromSubscription,
} from "@/lib/billing-config";
import { getAdminDb } from "@/lib/firebase/admin";
import { getStripeClient, isArilogSubscription, subscriptionState } from "@/lib/stripe";

/**
 * Stripe webhook. The Stripe account is shared with the other ARI apps, so only subscriptions tagged
 * metadata.kind = "arilog_plan" are handled; everything else is acknowledged and ignored.
 * Each event is applied once (ath_stripe_events), and the subscription is re-read from Stripe so
 * events arriving out of order still leave the account in Stripe's latest state.
 *
 * Events to send: checkout.session.completed, customer.subscription.created / updated / deleted,
 * invoice.paid, invoice.payment_failed.
 */

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : value?.id ?? null;

/** The subscription an event is about, or null when it is not ARILOG's (or not a subscription). */
function subscriptionIdOf(event: Stripe.Event): string | null {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode !== "subscription" || session.metadata?.kind !== ARILOG_PLAN_KIND) return null;
      return idOf(session.subscription);
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      const sub = event.data.object as Stripe.Subscription;
      return sub.metadata?.kind === ARILOG_PLAN_KIND ? sub.id : null;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      // API 2025-03-31+ keeps the subscription under parent; older payloads had it on the invoice.
      const details = invoice.parent?.subscription_details;
      const legacy = invoice as unknown as {
        subscription?: string | { id: string } | null;
        subscription_details?: { metadata?: Record<string, string> | null };
      };
      const metadata = details?.metadata ?? legacy.subscription_details?.metadata ?? null;
      if (metadata?.kind !== ARILOG_PLAN_KIND) return null;
      return idOf(details?.subscription ?? legacy.subscription ?? null);
    }
    default:
      return null;
  }
}

async function findUidByCustomerId(customerId: string): Promise<string | null> {
  const snap = await getAdminDb()
    .collection("ath_users")
    .where("stripe_customer_id", "==", customerId)
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0].id;
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET is not configured." }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const rawBody = await request.text();
    event = getStripeClient().webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Webhook signature verification failed." }, { status: 400 });
  }

  try {
    const subscriptionId = subscriptionIdOf(event);
    if (!subscriptionId) return NextResponse.json({ received: true, result: "ignored" });

    // Stripe's current state, not the event's snapshot: a late "updated" cannot undo a cancel.
    const sub = await getStripeClient().subscriptions.retrieve(subscriptionId);
    if (!isArilogSubscription(sub)) return NextResponse.json({ received: true, result: "ignored" });

    const customerId = idOf(sub.customer);
    const uid = sub.metadata?.uid || (customerId ? await findUidByCustomerId(customerId) : null);
    const db = getAdminDb();
    const eventRef = db.collection("ath_stripe_events").doc(event.id);
    const state = subscriptionState(sub);

    const result = await db.runTransaction(async (tx) => {
      const seen = await tx.get(eventRef);
      if (seen.exists) return "duplicate";
      const userRef = uid ? db.collection("ath_users").doc(uid) : null;
      const userSnap = userRef ? await tx.get(userRef) : null;

      let outcome: string;
      if (!userRef || !userSnap?.exists) {
        outcome = "no account";
      } else {
        const data = userSnap.data() || {};
        const stored = parseStripeSubscription(data.stripe_subscription);
        const replacingLive =
          stored &&
          stored.subscription_id !== state.subscription_id &&
          LIVE_STRIPE_STATUSES.includes(stored.status) &&
          !LIVE_STRIPE_STATUSES.includes(state.status);
        if (replacingLive) {
          // An old subscription ending must not override a newer one that is still paying.
          outcome = "older subscription ignored";
        } else {
          const change = tierFromSubscription(
            state.status,
            { tier: data.subscription_tier, trialEndsAtMs: toMillis(data.trial_ends_at) },
            Date.now()
          );
          tx.update(userRef, {
            stripe_subscription: state,
            ...(customerId ? { stripe_customer_id: customerId } : {}),
            ...(change.change ? { subscription_tier: change.tier } : {}),
            updated_at: Timestamp.now(),
          });
          outcome = change.change ? `tier ${change.tier}` : `status ${state.status}`;
        }
      }
      tx.set(eventRef, {
        type: event.type,
        subscription_id: state.subscription_id,
        uid: uid ?? null,
        result: outcome,
        at: Timestamp.now(),
      });
      return outcome;
    });

    return NextResponse.json({ received: true, result });
  } catch (err) {
    console.error("[stripe webhook]", event.type, event.id, err);
    // 500 makes Stripe retry later.
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
