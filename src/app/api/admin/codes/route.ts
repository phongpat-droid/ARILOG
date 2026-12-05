import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { auditEntry, requireAdmin, toMillis } from "@/lib/admin-auth";
import { apiErrorResponse } from "@/lib/api-errors";
import { getAdminDb } from "@/lib/firebase/admin";
import { AccessError } from "@/lib/server-access";

export const dynamic = "force-dynamic";

/** VIP codes and the latest admin changes. */
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const db = getAdminDb();
    const [codes, audit] = await Promise.all([
      db.collection("ath_vip_codes").get(),
      db.collection("ath_admin_audit").orderBy("at", "desc").limit(30).get(),
    ]);
    return NextResponse.json({
      codes: codes.docs.map((d) => ({
        code: d.id,
        active: d.get("active") === true,
        used: Number(d.get("used_count")) || 0,
        max: Number(d.get("max_uses")) || 0,
      })),
      audit: audit.docs.map((d) => ({
        id: d.id,
        admin: String(d.get("admin_email") || ""),
        action: String(d.get("action") || ""),
        target: String(d.get("target") || ""),
        detail: String(d.get("detail") || ""),
        at: new Date(toMillis(d.get("at")) ?? 0).toISOString(),
      })),
    });
  } catch (err) {
    return apiErrorResponse(err, "Failed to load codes");
  }
}

/** `{action: "create", code, max}` or `{action: "set_active", code, active}`. */
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = await request.json();
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const create = body.action === "create";
    if (create ? !/^[A-Z0-9_-]{8,32}$/.test(code) : !/^[A-Z0-9_-]{3,32}$/.test(code)) {
      throw new AccessError("BAD_CODE", "Invalid code.", 400);
    }

    const db = getAdminDb();
    const ref = db.collection("ath_vip_codes").doc(code);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      let detail: string;
      if (create) {
        const max = body.max;
        if (!Number.isInteger(max) || max < 1 || max > 500) {
          throw new AccessError("BAD_MAX", "Invalid number of uses.", 400);
        }
        if (snap.exists) throw new AccessError("CODE_EXISTS", "Code already exists.", 409);
        tx.set(ref, { max_uses: max, used_count: 0, active: true, created_at: Timestamp.now() });
        detail = `max ${max}`;
      } else if (body.action === "set_active" && typeof body.active === "boolean") {
        if (!snap.exists) throw new AccessError("BAD_CODE", "Unknown code.", 404);
        tx.update(ref, { active: body.active });
        detail = body.active ? "on" : "off";
      } else {
        throw new AccessError("BAD_ACTION", "Invalid request.", 400);
      }
      const audit = auditEntry(admin, `code_${body.action}`, code, detail);
      tx.set(audit.ref, audit.data);
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err, "Failed to change the code");
  }
}
