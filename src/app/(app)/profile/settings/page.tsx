"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Crown,
  Gift,
  Globe,
  Scale,
  ChevronRight,
  ExternalLink,
  LogOut,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { PaywallModal } from "@/components/billing/PaywallModal";
import { SubpageHeader } from "@/components/layout/SubpageHeader";
import { getEffectiveTier } from "@/lib/access-control";
import { useUnitSwitch } from "@/lib/use-unit-switch";
import { clearSavedPlans } from "@/lib/saved-plans";
import { isAndroidTWA } from "@/lib/twa";
import type { Language, WeightUnit } from "@/types/arilog";

export default function SettingsPage() {
  const router = useRouter();
  const { profile, updateUserProfile, getIdToken, signOut } = useAuth();
  const { t, lang, setLang, format } = useI18n();
  const switchUnit = useUnitSwitch();

  const [inTwa, setInTwa] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallReason, setPaywallReason] = useState<string | undefined>();

  const [vipCode, setVipCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [vipMsg, setVipMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setInTwa(isAndroidTWA());
  }, []);

  if (!profile) return null;

  const tier = getEffectiveTier(profile);
  const sub = profile.stripe_subscription;
  const subDate = sub?.current_period_end_ms
    ? new Date(sub.current_period_end_ms).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB")
    : "";
  const subInterval =
    sub?.interval === "year" ? t.profile.intervalYear : sub?.interval === "month" ? t.profile.intervalMonth : "";
  let subLine = "";
  if (sub && tier === "pro") {
    if (sub.status === "past_due") subLine = t.profile.subPastDue;
    else if (sub.cancel_at_period_end && subDate) subLine = format(t.profile.subEnds, { date: subDate });
    else if (sub.status === "trialing" && subDate)
      subLine = format(t.profile.subTrialing, { interval: subInterval, date: subDate });
    else if (subDate) subLine = format(t.profile.subNextCharge, { interval: subInterval, date: subDate });
  }

  async function handleRedeemVip(e: React.FormEvent) {
    e.preventDefault();
    if (!vipCode.trim()) return;
    setVipMsg(null);
    setRedeeming(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/vip/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: vipCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.common.errorGeneric);
      }
      setVipCode("");
      setVipMsg({ type: "ok", text: t.profile.vipSuccess });
    } catch (err) {
      setVipMsg({
        type: "err",
        text: err instanceof Error ? err.message : t.common.errorGeneric,
      });
    } finally {
      setRedeeming(false);
    }
  }

  async function handleLanguageToggle(nextLang: Language) {
    setLang(nextLang);
    await updateUserProfile({ preferred_lang: nextLang });
  }

  async function handleOpenPortal() {
    setPortalError(null);
    setPortalLoading(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.common.errorGeneric);
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      setPortalError(
        err instanceof Error ? err.message : t.common.errorGeneric
      );
    } finally {
      setPortalLoading(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteError(null);
    setDeleting(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.common.errorGeneric);
      }
      if (profile) clearSavedPlans(profile.uid);
      await signOut();
      router.replace("/login");
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : t.common.errorGeneric
      );
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <SubpageHeader title={t.profile.settingsPageTitle} fallbackHref="/profile" />

      {/* 3. Athlete Settings & Language / Unit */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
          {t.profile.settingsTitle}
        </h2>

        {/* EN / TH Language Switch */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Globe className="h-4 w-4 text-[#00b8b0]" />
            {t.profile.languageLabel}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200">
            {(["en", "th"] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleLanguageToggle(code)}
                className={`rounded-lg px-3 py-1 text-[11px] font-black uppercase transition ${
                  lang === code
                    ? "bg-[#00b8b0] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {code === "en" ? "EN" : "ไทย"}
              </button>
            ))}
          </div>
        </div>

        {/* kg / lbs Unit Switch */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Scale className="h-4 w-4 text-[#00b8b0]" />
            {t.profile.unitLabel}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200">
            {(["kg", "lbs"] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => switchUnit(u)}
                className={`rounded-lg px-3 py-1 text-[11px] font-black uppercase transition ${
                  profile.preferred_unit === u
                    ? "bg-[#00b8b0] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <Link
          href="/profile/edit"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-extrabold text-slate-950 hover:border-[#00b8b0] transition"
        >
          {t.profile.editProfileBtn}
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
        </Link>
      </section>

      {/* 2. VIP Invite Code */}
      {tier !== "lifetime_vip" && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-slate-950">
            <Gift className="h-4 w-4 text-amber-500" />
            {t.profile.vipTitle}
          </div>
          <form onSubmit={handleRedeemVip} className="flex gap-2">
            <input
              type="text"
              value={vipCode}
              onChange={(e) => setVipCode(e.target.value.toUpperCase())}
              placeholder={t.profile.vipPlaceholder}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold uppercase text-slate-900 placeholder:text-slate-400 focus:border-[#00b8b0] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={redeeming || !vipCode.trim()}
              className="rounded-xl bg-slate-950 text-[#00b8b0] font-black text-xs px-4 hover:bg-slate-800 disabled:opacity-50"
            >
              {redeeming ? "..." : t.profile.vipRedeemBtn}
            </button>
          </form>
          {vipMsg && (
            <div
              className={`text-xs font-semibold flex items-center gap-1.5 ${
                vipMsg.type === "ok" ? "text-[#007e78]" : "text-red-600"
              }`}
            >
              {vipMsg.type === "ok" && <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>{vipMsg.text}</span>
            </div>
          )}
        </section>
      )}

      {/* 4. Subscription & Billing (TWA Compliant) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-400">
          <Crown className="h-4 w-4 text-[#00b8b0]" />
          {t.profile.subscriptionTitle}
        </div>

        {inTwa ? (
          <p className="text-xs text-slate-500 leading-relaxed">
            {t.profile.twaNotice}
          </p>
        ) : (
          <div className="space-y-2">
            {portalError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {portalError}
              </div>
            )}

            {subLine && (
              <p
                className={`text-xs font-bold ${
                  sub?.status === "past_due" ? "text-red-700" : "text-slate-600"
                }`}
              >
                {subLine}
              </p>
            )}

            {profile.stripe_customer_id && (
              <button
                type="button"
                disabled={portalLoading}
                onClick={handleOpenPortal}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 hover:border-[#00b8b0] text-slate-900 font-bold text-xs py-3 flex items-center justify-center gap-2"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#00b8b0]" />
                {portalLoading ? t.common.loading : t.profile.manageSubBtn}
              </button>
            )}
            {tier === "pro" ? null : tier !== "lifetime_vip" ? (
              <button
                type="button"
                onClick={() => {
                  setPaywallReason(undefined);
                  setPaywallOpen(true);
                }}
                className="w-full rounded-xl bg-[#e8fbfa] border border-[#00b8b0]/40 text-[#007e78] font-black text-xs py-3 hover:bg-[#c5f5f2]"
              >
                {t.profile.upgradeBtn}
              </button>
            ) : (
              <p className="text-xs text-amber-700 font-bold">
                {format(t.profile.vipUnlocked, { code: profile.promo_code_used || "VIP" })}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 5. Account Actions & Store Legal Links */}
      <section className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={() => signOut().then(() => router.replace("/login"))}
          className="w-full rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs py-3.5 shadow-xs flex items-center justify-center gap-2"
        >
          <LogOut className="h-4 w-4" />
          {t.profile.signOutBtn}
        </button>

        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3.5 space-y-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-red-600">
            {t.profile.dangerZoneTitle}
          </div>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="w-full rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-600 font-bold text-xs py-2.5 flex items-center justify-center gap-2"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.profile.deleteAccountBtn}
          </button>
        </div>

        <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-slate-500 pt-2">
          <Link href="/privacy" className="hover:text-[#009690]">
            {t.auth.privacyLink}
          </Link>
          <span>•</span>
          <Link href="/delete-account" className="hover:text-[#009690]">
            {t.auth.deleteLink}
          </Link>
        </div>
      </section>

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-3xl border border-red-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-black text-slate-950">
                  {t.profile.deleteConfirmTitle}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {t.profile.deleteConfirmBody}
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {deleteError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-bold text-xs py-3"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs py-3 disabled:opacity-50"
              >
                {deleting ? t.common.loading : t.profile.deleteConfirmCta}
              </button>
            </div>
          </div>
        </div>
      )}

      <PaywallModal
        open={paywallOpen}
        reason={paywallReason}
        onClose={() => setPaywallOpen(false)}
      />
    </div>
  );
}
