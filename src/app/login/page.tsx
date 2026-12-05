"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, AlertTriangle, Globe } from "lucide-react";
import { ArilogMark } from "@/components/brand/ArilogMark";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { usePublicBilling } from "@/lib/billing-client";

export default function LoginPage() {
  const router = useRouter();
  const {
    firebaseUser,
    profile,
    loading,
    configured,
    signInGoogle,
    signInEmail,
    signUpEmail,
  } = useAuth();
  const { t, lang, setLang, format } = useI18n();
  const { config: billing } = usePublicBilling();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (firebaseUser && profile) {
      router.replace(profile.onboarding_completed ? "/today" : "/onboarding");
    }
  }, [loading, firebaseUser, profile, router]);

  async function handleGoogle() {
    setError(null);
    setSubmitting(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "signin") {
        await signInEmail(email, password);
      } else {
        await signUpEmail(email, password, displayName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#e2ecef] text-slate-900 flex flex-col justify-between">
      {/* Bold ARIFIT Ink-Black Top Header Banner (30% contrast anchor) */}
      <div className="bg-[#0b1215] text-white pt-5 pb-12 px-5 rounded-b-[2rem] shadow-lg">
        <div className="max-w-md mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <ArilogMark className="h-10 w-10" />
              <div>
                <div className="text-xl font-black tracking-tight leading-none">
                  <span className="text-[#14c5bd]">ARI</span>
                  <span className="text-white">LOG</span>
                </div>
                <div className="text-[10px] uppercase tracking-widest text-slate-300 font-bold mt-0.5">
                  WOD &amp; PR Scanner
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "th" : "en")}
              className="h-9 flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3.5 text-xs font-bold text-slate-100 hover:border-[#14c5bd] transition"
            >
              <Globe className="h-3.5 w-3.5 text-[#14c5bd]" />
              {lang === "en" ? "EN / ไทย" : "ไทย / EN"}
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00b8b0]/20 border border-[#14c5bd]/45 px-3 py-1 text-xs font-bold text-[#6df0e9] mb-3">
            <Sparkles className="h-3.5 w-3.5 text-[#14c5bd]" />
            {format(t.auth.trialHighlight, { days: billing.trialDays })}
          </span>
          <h1 className="text-2xl sm:text-[28px] font-black tracking-tight text-white leading-snug">
            {t.auth.welcomeTitle}
          </h1>
          <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
            {t.auth.welcomeSubtitle}
          </p>
        </div>
      </div>

      {/* Elevated Pure White Auth Card (60% bright clean surface) */}
      <div className="w-full max-w-md mx-auto px-4 -mt-7 pb-6 flex-1 flex flex-col justify-between">
        <div>
          {!configured && (
            <div className="mb-4 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950 flex gap-3 shadow-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-extrabold text-amber-950">
                  {t.common.firebaseMissingTitle}
                </p>
                <p className="mt-1 text-amber-900">
                  {t.common.firebaseMissingBody}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 text-xs font-bold text-red-800 shadow-xs">
              {error}
            </div>
          )}

          <div className="rounded-3xl border border-slate-300/90 bg-white p-6 shadow-xl shadow-slate-900/10">
            <button
              type="button"
              disabled={submitting || !configured}
              onClick={handleGoogle}
              className="w-full h-12 flex items-center justify-center gap-2.5 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-extrabold text-sm px-4 hover:border-slate-400 hover:bg-slate-50 active:scale-[0.99] transition shadow-xs disabled:opacity-50"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              {t.auth.continueGoogle}
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-300" />
              <span className="text-[11px] uppercase tracking-wider text-slate-600 font-bold">
                {t.auth.orEmail}
              </span>
              <div className="h-px flex-1 bg-slate-300" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                    {t.auth.nameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex"
                    className="w-full h-11 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:border-[#009e96] focus:bg-white focus:outline-none transition"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="athlete@arilog.app"
                  className="w-full h-11 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:border-[#009e96] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                  {t.auth.passwordLabel}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:border-[#009e96] focus:bg-white focus:outline-none transition"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !configured}
                className="w-full h-12 rounded-xl bg-[#009e96] text-white font-black text-sm hover:bg-[#00857e] active:scale-[0.99] transition shadow-md shadow-[#009e96]/30 disabled:opacity-50"
              >
                {submitting
                  ? t.common.loading
                  : mode === "signin"
                  ? t.auth.signIn
                  : t.auth.createAccount}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode(mode === "signin" ? "signup" : "signin");
              }}
              className="mt-4 w-full py-2 text-center text-xs font-extrabold text-[#007a74] hover:text-slate-950 transition"
            >
              {mode === "signin"
                ? t.auth.switchToSignUp
                : t.auth.switchToSignIn}
            </button>
          </div>
        </div>

        <footer className="flex items-center justify-center gap-4 text-xs font-bold text-slate-700 pt-6 safe-bottom">
          <Link
            href="/privacy"
            className="hover:text-[#00857e] underline-offset-4 hover:underline"
          >
            {t.auth.privacyLink}
          </Link>
          <span className="text-slate-400">•</span>
          <Link
            href="/delete-account"
            className="hover:text-[#00857e] underline-offset-4 hover:underline"
          >
            {t.auth.deleteLink}
          </Link>
        </footer>
      </div>
    </main>
  );
}
