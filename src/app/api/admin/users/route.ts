import { NextResponse } from "next/server";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { planUserAction } from "@/lib/admin-actions";
import { auditEntry, requireAdmin, toMillis } from "@/lib/admin-auth";
import { apiErrorResponse } from "@/lib/api-errors";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { AccessError } from "@/lib/server-access";

export const dynamic = "force-dynamic";

// Account fields only: never body, health or training data.
function account(uid: string, data: DocumentData) {
  const ends = toMillis(data.trial_ends_at);
  const created = toMillis(data.created_at);
  return {
    uid,
    email: String(data.email || ""),
    name: String(data.display_name || ""),
    tier: String(data.subscription_tier || "trial"),
    trialEndsAt: ends === null ? null : new Date(ends).toISOString(),
    createdAt: created === null ? null : new Date(created).toISOString(),
    scans: data.ai_scan_usage
      ? { month: String(data.ai_scan_usage.month), count: Number(data.ai_scan_usage.count) || 0 }
      : null,
    hasStripe: Boolean(data.stripe_customer_id),
  };
}

/** `?email=` finds one account; without it, the newest 20. */
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const users = getAdminDb().collection("ath_users");
    const email = new URL(request.url).searchParams.get("email")?.trim().toLowerCase();
    if (!email) {
      const snap = await users.orderBy("created_at", "desc").limit(20).get();
      return NextResponse.json({ users: snap.docs.map((d) => account(d.id, d.data())) });
    }
    let uid: string;
    try {
      uid = (await getAdminAuth().getUserByEmail(email)).uid;
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "auth/user-not-found" || code === "auth/invalid-email") {
        return NextResponse.json({ users: [] });
      }
      throw err;
    }
    const doc = await users.doc(uid).get();
    return NextResponse.json({ users: doc.exists ? [account(uid, doc.data()!)] : [] });
  } catch (err) {
    return apiErrorResponse(err, "Failed to load accounts");
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = await request.json();
    const uid = typeof body.uid === "string" ? body.uid : "";
    if (!uid || uid.includes("/")) throw new AccessError("BAD_USER", "Unknown account.", 400);

    const db = getAdminDb();
    const ref = db.collection("ath_users").doc(uid);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new AccessError("BAD_USER", "Unknown account.", 404);
      const data = snap.data()!;
      const plan = planUserAction(
        { tier: data.subscription_tier, trialEndsAtMs: toMillis(data.trial_ends_at) },
        body.action,
        body.days,
        Date.now()
      );
      if (!plan.ok) throw new AccessError(plan.reason, "This change is not allowed.", 409);
      tx.update(ref, {
        subscription_tier: plan.tier,
        ...(plan.trialEndsAtMs ? { trial_ends_at: Timestamp.fromMillis(plan.trialEndsAtMs) } : {}),
        updated_at: Timestamp.now(),
      });
      const audit = auditEntry(
        admin,
        body.action,
        uid,
        `${data.subscription_tier} -> ${plan.tier}${plan.trialEndsAtMs ? ` +${body.days}d` : ""}`
      );
      tx.set(audit.ref, audit.data);
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err, "Failed to change the account");
  }
}
