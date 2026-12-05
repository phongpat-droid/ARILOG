import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb, verifyIdTokenFromRequest } from "@/lib/firebase/admin";
import { AccessError } from "@/lib/server-access";

/** Only accounts given the `admin` claim by scripts/set-admin.ts. */
export async function requireAdmin(request: Request) {
  const decoded = await verifyIdTokenFromRequest(request);
  if (decoded.admin !== true) {
    throw new AccessError("NOT_ADMIN", "For administrators only.", 403);
  }
  return { uid: decoded.uid, email: decoded.email ?? "" };
}

/** A new audit record, to be written in the same transaction as the change. Server-only. */
export function auditEntry(
  admin: { uid: string; email: string },
  action: string,
  target: string,
  detail: string
) {
  return {
    ref: getAdminDb().collection("ath_admin_audit").doc(),
    data: {
      admin_uid: admin.uid,
      admin_email: admin.email,
      action,
      target,
      detail,
      at: Timestamp.now(),
    },
  };
}

export function toMillis(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
  const parsed = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isNaN(parsed) ? null : parsed;
}
