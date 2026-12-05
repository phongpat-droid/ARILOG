import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-errors";
import { cancelSubscriptionForDeletedAccount } from "@/lib/stripe";
import {
  getAdminAuth,
  getAdminDb,
  verifyIdTokenFromRequest,
} from "@/lib/firebase/admin";

export async function POST(request: Request) {
  try {
    const decoded = await verifyIdTokenFromRequest(request);
    const uid = decoded.uid;
    const db = getAdminDb();

    // 0. Stop any card plan first, so a deleted account is never charged again.
    const userSnap = await db.collection("ath_users").doc(uid).get();
    await cancelSubscriptionForDeletedAccount(userSnap.data());

    // 1. Delete all workouts owned by this uid in batches of 400
    const workoutsSnap = await db
      .collection("ath_workouts")
      .where("uid", "==", uid)
      .get();

    const docs = workoutsSnap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db.batch();
      for (const d of docs.slice(i, i + 400)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }

    // 2. Delete ath_users/{uid} profile document
    await db.collection("ath_users").doc(uid).delete();

    await db.collection("ath_ai_limits").doc(uid).delete();

    // 3. Delete Firebase Authentication account
    await getAdminAuth().deleteUser(uid);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return apiErrorResponse(err, "Failed to delete account");
  }
}
