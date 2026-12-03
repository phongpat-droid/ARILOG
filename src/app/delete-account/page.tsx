"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function DeleteAccountPublicPage() {
  const router = useRouter();
  const { firebaseUser, getIdToken, signOut } = useAuth();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSelfDelete() {
    if (confirmText.trim().toUpperCase() !== "DELETE") return;
    setError(null);
    setDeleting(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete account.");
      }
      await signOut();
      setDeleted(true);
      setTimeout(() => router.replace("/login"), 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete account."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f3f7f8] text-slate-800 max-w-2xl mx-auto px-5 py-8 safe-top safe-bottom">
      <Link
        href="/login"
        className="inline-flex items-center gap-2 text-xs font-bold text-[#009690] hover:text-[#007e78] mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to ARILOG
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="h-10 w-10 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
          <Trash2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-950">
            Delete Your ARILOG Account
          </h1>
          <p className="text-xs text-slate-500">
            ARILOG: WOD &amp; PR Scanner • Account &amp; Data Deletion Portal
          </p>
        </div>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-slate-600">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-extrabold text-slate-950 mb-2">
            What gets permanently deleted
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Your athlete profile (`ath_users`) including display name,
              whiteboard aliases, bodyweight, injury notes, and AI coach cache.
            </li>
            <li>
              All workout logs, PRs, and historical records (`ath_workouts`).
            </li>
            <li>Your Firebase Authentication account credentials.</li>
          </ul>
          <p className="text-xs text-slate-500 mt-3">
            Note: If you hold an active web subscription via Stripe or Google
            Play, please cancel the renewal in your billing portal prior to
            deleting your account.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-extrabold text-slate-950 mb-2">
            How to delete your account
          </h2>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              <strong className="text-slate-900">
                In-App Instant Deletion:
              </strong>{" "}
              Sign in to ARILOG, go to the{" "}
              <strong className="text-slate-900">Coach &amp; Profile</strong>{" "}
              tab, scroll to Danger Zone, and tap{" "}
              <strong className="text-slate-900">
                Delete Account &amp; All Data
              </strong>
              .
            </li>
            <li>
              <strong className="text-slate-900">Web Instant Deletion:</strong>{" "}
              If you are currently signed in below, type{" "}
              <code className="text-red-600 font-bold">DELETE</code> and
              confirm.
            </li>
            <li>
              <strong className="text-slate-900">Email Request:</strong> Send a
              deletion request from your registered email to{" "}
              <span className="text-[#009690] font-bold">
                privacy@arilog.app
              </span>
              . Requests are fulfilled within 7 business days.
            </li>
          </ol>
        </div>

        {deleted ? (
          <div className="rounded-2xl border border-[#00b8b0]/40 bg-[#e8fbfa] p-5 flex items-center gap-3 text-[#007e78] font-bold">
            <CheckCircle2 className="h-5 w-5 text-[#00b8b0] shrink-0" />
            <span>
              Your ARILOG account and all associated data have been permanently
              deleted. Redirecting...
            </span>
          </div>
        ) : firebaseUser ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 space-y-3">
            <div className="flex items-start gap-2.5 text-red-900">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Signed in as {firebaseUser.email || firebaseUser.uid}
                </p>
                <p className="text-xs text-red-700 mt-0.5">
                  Type <strong>DELETE</strong> below to immediately and
                  permanently erase your ARILOG account and workout history.
                </p>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-white border border-red-300 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder='Type "DELETE" to confirm'
              className="w-full rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={
                deleting || confirmText.trim().toUpperCase() !== "DELETE"
              }
              onClick={handleSelfDelete}
              className="w-full rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm py-3 transition disabled:opacity-40"
            >
              {deleting ? "Deleting Account..." : "Permanently Delete My Account"}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex items-center justify-between gap-3 shadow-xs">
            <span>Sign in to delete your account immediately from this page.</span>
            <Link
              href="/login"
              className="rounded-xl bg-[#00b8b0] text-white font-black px-4 py-2 shrink-0"
            >
              Sign In
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
