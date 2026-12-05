/**
 * Seed a VIP invite code into Firestore collection `ath_vip_codes`.
 * Usage: npx tsx scripts/seed-vip-code.ts <CODE>
 * Requires FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY in .env.local
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "Missing Firebase Admin credentials. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in .env.local."
    );
    process.exit(1);
  }

  if (getApps().length === 0) {
    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  const db = getFirestore();
  // The repo is public: never write a real code here.
  const code = (process.argv[2] || "").trim().toUpperCase();
  if (code.length < 8) {
    console.error("Pass the new code: npx tsx scripts/seed-vip-code.ts <CODE> (8+ characters)");
    process.exit(1);
  }
  const docRef = db.collection("ath_vip_codes").doc(code);
  const snap = await docRef.get();

  if (snap.exists) {
    console.log(`VIP code ${code} already exists:`, snap.data());
    return;
  }

  await docRef.set({
    max_uses: 20,
    used_count: 0,
    active: true,
    created_at: Timestamp.now(),
  });

  console.log(`Seeded ath_vip_codes/${code} (max_uses: 20, active: true).`);
}

main().catch((err) => {
  console.error("Failed to seed VIP code:", err);
  process.exit(1);
});
