"use client";

import React, { useState, useEffect } from "react";
import { Check, Crown, Lock, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { detectUserCurrency } from "@/lib/locale";
import { isAndroidTWA } from "@/lib/twa";
import { usePublicBilling } from "@/lib/billing-client";
import { CURRENCIES, formatPrice, yearlySavingsPercent } from "@/lib/billing-config";
import type { BillingInterval } from "@/types/arilog";

interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
}

export function PaywallModal({ open, onClose, reason }: PaywallModalProps) {
  const { profile, getIdToken } = useAuth();
  const { t, lang, format } = useI18n();
  const { config: billing, loaded } = usePublicBilling();
  const [picked, setInterval] = useState<BillingInterval | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inTwa, setInTwa] = useState(false);

  useEffect(() => {
    setInTwa(isAndroidTWA());
  }, [open]);

  if (!open) return null;

  // Prices come from the admin page. The user's own currency first, else any currency on sale.
  const preferred = detectUserCurrency(profile?.timezone);
  const hasPrices = (c: typeof preferred) => Boolean(billing.prices[c].month || billing.prices[c].year);
  const currency = hasPrices(preferred) ? preferred : CURRENCIES.find(hasPrices) ?? null;
  const monthly = currency ? billing.prices[currency].month : null;
  const yearly = currency ? billing.prices[currency].year : null;
  const onSale = Boolean(billing.cardReady && currency);
  const interval: BillingInterval | null =
    picked && (picked === "month" ? monthly : yearly) ? picked : yearly ? "year" : monthly ? "month" : null;
  const savings = yearlySavingsPercent(monthly, yearly);
  const trialMsLeft =
    profile?.subscription_tier === "trial" ? new Date(profile.trial_ends_at).getTime() - Date.now() : 0;
  const trialCarries = trialMsLeft > (2 * 24 + 1) * 3600 * 1000;

  async function handleCheckout() {
    if (!currency || !interval) return;
    setError(null);
    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currency, interval }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.common.errorGeneric);
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-[#e8fbfa] border border-[#00b8b0]/30 text-[#00b8b0] flex items-center justify-center">
              {inTwa ? <Lock className="h-5 w-5" /> : <Crown className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-950 leading-tight">
                {inTwa ? t.paywall.twaLockedTitle : t.paywall.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {reason || t.paywall.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="h-8 w-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Features List */}
        <ul className="space-y-2.5 mb-5">
          {[
            t.paywall.feature1,
            t.paywall.feature2,
            t.paywall.feature3,
            t.paywall.feature4,
          ].map((feat) => (
            <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-700 font-medium">
              <span className="h-4 w-4 rounded-full bg-[#e8fbfa] text-[#009690] flex items-center justify-center shrink-0 mt-0.5">
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        {/* Play Store TWA Compliance */}
        {inTwa ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed mb-3">
            {t.paywall.twaLockedBody}
          </div>
        ) : !loaded ? (
          <p className="text-xs text-slate-500 text-center mb-3">{t.common.loading}</p>
        ) : !onSale || !currency ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 leading-relaxed mb-3">
            {t.paywall.notOnSale}
          </div>
        ) : (
          <>
            <div className={`grid gap-2.5 mb-4 ${monthly && yearly ? "grid-cols-2" : "grid-cols-1"}`}>
              {monthly && (
                <button
                  type="button"
                  onClick={() => setInterval("month")}
                  aria-pressed={interval === "month"}
                  className={`rounded-2xl border-2 p-3.5 text-left transition ${
                    interval === "month"
                      ? "border-[#00b8b0] bg-[#e8fbfa]"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    {t.paywall.monthly}
                  </div>
                  <div className="mt-1 flex items-baseline gap-0.5 tabular-nums">
                    <span className="text-xl font-black text-slate-950">
                      {formatPrice(monthly, currency, lang)}
                    </span>
                    <span className="text-xs text-slate-500">{t.paywall.perMonth}</span>
                  </div>
                </button>
              )}

              {yearly && (
                <button
                  type="button"
                  onClick={() => setInterval("year")}
                  aria-pressed={interval === "year"}
                  className={`relative rounded-2xl border-2 p-3.5 text-left transition ${
                    interval === "year"
                      ? "border-[#00b8b0] bg-[#e8fbfa]"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  {savings > 0 && (
                    <span className="absolute -top-2.5 right-3 rounded-full bg-[#00b8b0] text-white text-[10px] font-black px-2 py-0.5 shadow-xs">
                      {format(t.paywall.savePercent, { percent: savings })}
                    </span>
                  )}
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    {t.paywall.yearly}
                  </div>
                  <div className="mt-1 flex items-baseline gap-0.5 tabular-nums">
                    <span className="text-xl font-black text-slate-950">
                      {formatPrice(yearly, currency, lang)}
                    </span>
                    <span className="text-xs text-slate-500">{t.paywall.perYear}</span>
                  </div>
                </button>
              )}
            </div>

            {trialCarries && (
              <p className="mb-3 text-[11px] text-slate-600 text-center">{t.paywall.trialCarries}</p>
            )}

            {error && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleCheckout}
              className="w-full rounded-2xl bg-[#00b8b0] text-white font-black text-sm py-3.5 hover:bg-[#009690] active:scale-[0.99] transition shadow-md shadow-[#00b8b0]/25 disabled:opacity-50"
            >
              {loading ? t.common.loading : t.paywall.cta}
            </button>
          </>
        )}

        <p className="text-[11px] text-slate-500 text-center mt-3">
          {t.paywall.freeFeaturesNote}
        </p>
      </div>
    </div>
  );
}
