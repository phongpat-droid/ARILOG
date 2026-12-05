"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Calculator, Crown, ShieldCheck, Sparkles } from "lucide-react";
import { ArilogMark } from "@/components/brand/ArilogMark";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { WorkoutsProvider } from "@/contexts/WorkoutsContext";
import { Avatar } from "@/components/profile/Avatar";
import { ConverterModal } from "@/components/tools/ConverterModal";
import { BottomNav } from "@/components/layout/BottomNav";
import { IosInstallBanner } from "@/components/layout/IosInstallBanner";
import { PaywallModal } from "@/components/billing/PaywallModal";
import { useUnitSwitch } from "@/lib/use-unit-switch";
import { getEffectiveTier } from "@/lib/access-control";
import { getTrialCountdown } from "@/lib/locale";
import { readPendingImport } from "@/lib/board-import";

export default function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const switchUnit = useUnitSwitch();
  const { firebaseUser, profile, loading, configured, isAdmin } = useAuth();
  const { t, format } = useI18n();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!configured || !firebaseUser) {
      router.replace("/login");
      return;
    }
    if (profile && !profile.onboarding_completed) {
      router.replace("/onboarding");
      return;
    }
    // A score sent from a gym board waits through sign-in and onboarding.
    if (profile && pathname !== "/log-import" && readPendingImport()) {
      router.replace("/log-import");
    }
  }, [loading, configured, firebaseUser, profile, router, pathname]);

  if (loading || !firebaseUser || !profile) {
    return (
      <div className="min-h-dvh bg-[#e2ecef] flex items-center justify-center text-sm font-bold text-slate-700">
        {t.common.loading}
      </div>
    );
  }

  const tier = getEffectiveTier(profile);
  const countdown = getTrialCountdown(profile.trial_ends_at);

  const tierLabel =
    tier === "lifetime_vip"
      ? t.common.vipBadge
      : tier === "pro"
      ? t.common.proBadge
      : tier === "trial"
      ? t.common.trialBadge
      : t.common.freeBadge;

  return (
    <WorkoutsProvider>
      <div className="min-h-dvh bg-[#e2ecef] text-slate-900 pb-24">
        {/* Crisp ARIFIT Dark Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#0b1215] text-white border-b border-slate-800 shadow-md safe-top">
          <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArilogMark className="h-8 w-8" />
              <span className="text-base font-black tracking-tight">
                <span className="text-[#14c5bd]">ARI</span>
                <span className="text-white">LOG</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <Link
                  href="/admin"
                  aria-label={t.admin.title}
                  className={`rounded-lg border p-1.5 hover:border-[#14c5bd] ${
                    pathname === "/admin"
                      ? "border-[#14c5bd] bg-[#14c5bd]/20 text-[#6df0e9]"
                      : "border-slate-600 bg-slate-800 text-slate-100"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setToolsOpen(true)}
                aria-label={t.tools.title}
                className="rounded-lg border border-slate-600 bg-slate-800 p-1.5 text-slate-100 hover:border-[#14c5bd]"
              >
                <Calculator className="h-4 w-4" />
              </button>
              <button
                type="button"
                // the edit form holds its own bodyweight value, so no switching there
                disabled={pathname === "/profile/edit"}
                onClick={() => switchUnit(profile.preferred_unit === "kg" ? "lbs" : "kg")}
                aria-label={t.profile.unitLabel}
                className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-extrabold uppercase text-slate-100 hover:border-[#14c5bd] disabled:opacity-50"
              >
                {profile.preferred_unit} ⇄
              </button>
              <button
                type="button"
                onClick={() => setPaywallOpen(true)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider border ${
                  tier === "lifetime_vip"
                    ? "border-amber-400/60 bg-amber-400/20 text-amber-300"
                    : tier === "pro" || tier === "trial"
                    ? "border-[#14c5bd]/60 bg-[#00b8b0]/20 text-[#6df0e9]"
                    : "border-slate-600 bg-slate-800 text-slate-300"
                }`}
              >
                {tierLabel}
              </button>
              <Link href="/profile" aria-label={t.profile.title} className="shrink-0">
                <Avatar
                  name={profile.display_name}
                  photoURL={firebaseUser.photoURL}
                  className="h-8 w-8 text-[11px]"
                />
              </Link>
            </div>
          </div>
        </header>

        <div className="max-w-md mx-auto px-4 pt-4">
          {/* Trial / Free Status Strip */}
          {tier === "trial" && !countdown.expired && (
            <div className="mb-3.5 rounded-2xl border border-[#009e96]/35 bg-white px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Sparkles className="h-4 w-4 text-[#009e96] shrink-0" />
                <span className="tabular-nums">
                  {format(t.trialBanner.active, {
                    days: countdown.days,
                    hours: countdown.hours,
                  })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPaywallOpen(true)}
                className="rounded-lg bg-[#009e96] px-2.5 py-1 text-[11px] font-black text-white hover:bg-[#00857e] shrink-0"
              >
                {t.common.proBadge}
              </button>
            </div>
          )}

          {tier === "free" && (
            <button
              type="button"
              onClick={() => setPaywallOpen(true)}
              className="w-full mb-3.5 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-amber-100 transition shadow-sm"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                <Crown className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{t.trialBanner.expired}</span>
              </div>
              <span className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-black text-white shrink-0">
                {t.common.upgrade}
              </span>
            </button>
          )}

          <IosInstallBanner />
          {children}
        </div>

        <BottomNav />
        <ConverterModal open={toolsOpen} onClose={() => setToolsOpen(false)} />
        <PaywallModal open={paywallOpen} onClose={() => setPaywallOpen(false)} />
      </div>
    </WorkoutsProvider>
  );
}
