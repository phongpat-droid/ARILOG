import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { summariseAthletes } from "@/lib/admin-summary";
import { getAdminDb } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 30;
const hits: number[] = [];

/** True only for `Bearer <key>` with a configured key of at least 32 characters. */
function isSummaryKey(header: string, key: string): boolean {
  if (key.length < 32) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${key}`));
}

// Closed unless ADMIN_SUMMARY_KEY is set, and a wrong key looks like an unknown route.
export async function GET(request: Request) {
  const key = (process.env.ADMIN_SUMMARY_KEY || "").trim();
  if (!isSummaryKey(request.headers.get("authorization") || "", key)) {
    return new NextResponse(null, { status: 404 });
  }

  const now = Date.now();
  while (hits.length && now - hits[0] > WINDOW_MS) hits.shift();
  if (hits.length >= MAX_HITS) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  hits.push(now);

  try {
    const users = await getAdminDb()
      .collection("ath_users")
      .select("email", "display_name", "subscription_tier", "trial_ends_at", "ai_scan_usage")
      .get();
    const accounts = users.docs.map((doc) => {
      const data = doc.data();
      const raw = data.trial_ends_at;
      const ends = raw?.toDate ? raw.toDate().getTime() : Date.parse(String(raw));
      return {
        email: data.email,
        displayName: data.display_name,
        tier: data.subscription_tier,
        trialEndsAtMs: Number.isNaN(ends) ? null : ends,
        scanUsage: data.ai_scan_usage,
      };
    });
    return NextResponse.json(summariseAthletes(accounts, now), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("Admin summary failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Unable to build the summary." }, { status: 503 });
  }
}
