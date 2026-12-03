import { NextResponse } from "next/server";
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

    // 3. Delete Firebase Authentication account
    await getAdminAuth().deleteUser(uid);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to delete account";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
