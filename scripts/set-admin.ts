/**
 * Gives (or removes) the `admin` claim that opens /admin.
 * Usage: npx tsx scripts/set-admin.ts <email> [--remove]
 * Requires FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY in .env.local.
 * Sign out and in again afterwards.
 */
import * as fs from "node:fs";
import { getAdminAuth } from "../src/lib/firebase/admin";

async function main() {
  if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npx tsx scripts/set-admin.ts <email> [--remove]");
  const remove = process.argv.includes("--remove");

  const auth = getAdminAuth();
  const user = await auth.getUserByEmail(email);
  if (!remove && !user.emailVerified) throw new Error("That email is not verified.");
  await auth.setCustomUserClaims(user.uid, { ...user.customClaims, admin: !remove });
  if (remove) await auth.revokeRefreshTokens(user.uid);
  console.log(`${remove ? "Removed" : "Granted"} admin for uid ${user.uid}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
