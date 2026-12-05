import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — ARILOG: WOD & PR Scanner",
  description: "Privacy Policy for ARILOG: WOD & PR Scanner.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-dvh bg-[#f3f7f8] text-slate-800 max-w-2xl mx-auto px-5 py-8 safe-top safe-bottom">
      <Link
        href="/login"
        className="inline-flex items-center gap-2 text-xs font-bold text-[#009690] hover:text-[#007e78] mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to ARILOG
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-2xl bg-[#e8fbfa] border border-[#00b8b0]/30 text-[#00b8b0] flex items-center justify-center">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-950">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-500">
              ARILOG: WOD &amp; PR Scanner • Effective Date: December 1, 2026
            </p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-slate-600">
          <section>
            <h2 className="text-base font-extrabold text-slate-950 mb-2">
              1. Information We Collect
            </h2>
            <p>
              ARILOG (&ldquo;ARILOG: WOD &amp; PR Scanner&rdquo;) collects only
              the information necessary to provide personal workout logging,
              barbell calculations, and AI whiteboard scanning:
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>
                <strong className="text-slate-900">Account Information:</strong>{" "}
                Email address, display name, and authentication identifiers via
                Firebase Authentication (Google Sign-In or Email/Password).
              </li>
              <li>
                <strong className="text-slate-900">Athlete Profile Data:</strong>{" "}
                Whiteboard aliases, preferred weight unit (kg/lbs), language
                preference, device timezone, training experience level, optional
                bodyweight, gender, and self-reported injury notes.
              </li>
              <li>
                <strong className="text-slate-900">Workout Logs:</strong> Dates,
                gym names, WOD titles, movements, scores, reps, and personal
                records stored privately under your account ID.
              </li>
              <li>
                <strong className="text-slate-900">Whiteboard Photos:</strong>{" "}
                Images you capture or upload for Pre-WOD or Post-WOD scanning
                are transmitted securely to Google Gemini API solely to extract
                text and workout metrics. ARILOG does not permanently store your
                raw whiteboard photos on our servers.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-extrabold text-slate-950 mb-2">
              2. How We Use Your Data
            </h2>
            <p>
              We use your information strictly to calculate target barbell
              weights, track your personal records, highlight training
              imbalances, generate personalized AI Coach insights, and manage
              your subscription status. We never sell your personal data or
              workout logs to third parties. The ARI service operator can see account
              details (email, name, plan, trial end date and AI scan counts) to
              manage accounts; workout logs and health details are not included.
            </p>
          </section>

          <section>
            <h2 className="text-base font-extrabold text-slate-950 mb-2">
              3. Third-Party Processors
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-slate-900">Google Firebase:</strong>{" "}
                Authentication and encrypted Firestore database hosting with
                strict per-user security rules.
              </li>
              <li>
                <strong className="text-slate-900">Google Gemini API:</strong>{" "}
                Transient vision and text processing for whiteboard OCR and AI
                Coach analysis.
              </li>
              <li>
                <strong className="text-slate-900">Stripe:</strong> Secure web
                subscription billing and customer portal management. Payment
                card details never touch ARILOG servers.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-extrabold text-slate-950 mb-2">
              4. Data Retention &amp; Account Deletion
            </h2>
            <p>
              Your workout logs and profile are retained only while your account
              remains active. You can permanently delete your account and all
              associated Firestore records at any time from the Profile tab
              inside ARILOG or via our{" "}
              <Link
                href="/delete-account"
                className="text-[#009690] font-bold underline underline-offset-4"
              >
                Delete Account
              </Link>{" "}
              page.
            </p>
          </section>

          <section>
            <h2 className="text-base font-extrabold text-slate-950 mb-2">
              5. Contact
            </h2>
            <p>
              If you have questions regarding this Privacy Policy or data
              requests, please contact{" "}
              <span className="text-[#009690] font-bold">
                privacy@arilog.app
              </span>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
