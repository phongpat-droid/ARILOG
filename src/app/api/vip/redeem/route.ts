import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, verifyIdTokenFromRequest } from "@/lib/firebase/admin";

export async function POST(request: Request) {
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const body = (await request.json()) as { code?: string };
    const code = (body.code || "").trim().toUpperCase();

    if (!code || !/^[A-Z0-9_-]{3,32}$/.test(code)) {
      return NextResponse.json(
        { error: "Invalid VIP invite code format." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const codeRef = db.collection("ath_vip_codes").doc(code);
    const userRef = db.collection("ath_users").doc(decoded.uid);

    await db.runTransaction(async (tx) => {
      const [codeSnap, userSnap] = await Promise.all([
        tx.get(codeRef),
        tx.get(userRef),
      ]);

      if (!codeSnap.exists) {
        throw new Error("INVALID_CODE: Invite code not found.");
      }
      if (!userSnap.exists) {
        throw new Error("USER_NOT_FOUND: User profile not found.");
      }

      const userData = userSnap.data() || {};
      if (userData.subscription_tier === "lifetime_vip") {
        throw new Error("ALREADY_VIP: Your account already has Lifetime VIP.");
      }

      const codeData = codeSnap.data() || {};
      const active = Boolean(codeData.active);
      const maxUses = Number(codeData.max_uses || 0);
      const usedCount = Number(codeData.used_count || 0);

      if (!active || usedCount >= maxUses) {
        throw new Error(
          "CODE_EXHAUSTED: This VIP invite code is inactive or has reached its maximum uses."
        );
      }

      tx.update(codeRef, {
        used_count: usedCount + 1,
      });

      tx.update(userRef, {
        subscription_tier: "lifetime_vip",
        promo_code_used: code,
        updated_at: Timestamp.now(),
      });
    });

    return NextResponse.json({
      success: true,
      subscription_tier: "lifetime_vip",
      promo_code_used: code,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to redeem VIP code";
    if (msg.startsWith("UNAUTHORIZED")) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    if (
      msg.startsWith("INVALID_CODE") ||
      msg.startsWith("CODE_EXHAUSTED") ||
      msg.startsWith("ALREADY_VIP")
    ) {
      return NextResponse.json(
        { error: msg.replace(/^[A-Z_]+:\s*/, "") },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
