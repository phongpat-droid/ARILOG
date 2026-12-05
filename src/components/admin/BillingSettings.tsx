"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/contexts/I18nContext";
import {
  CURRENCIES,
  DEFAULT_TRIAL_DAYS,
  INTERVALS,
  MAX_TRIAL_DAYS,
  type BillingConfig,
} from "@/lib/billing-config";
import type { BillingInterval, CurrencyCode } from "@/types/arilog";

type Row = { amount: string; priceId: string };
type Form = { trialDays: string; prices: Record<CurrencyCode, Record<BillingInterval, Row>> };

const card = "rounded-2xl bg-white border border-slate-200 p-4 shadow-sm";
const input = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const button = "rounded-lg bg-[#0b1215] text-white px-3 py-2 text-xs font-bold disabled:opacity-50";

function toForm(config: BillingConfig): Form {
  const prices = {} as Form["prices"];
  for (const c of CURRENCIES) {
    prices[c] = { month: { amount: "", priceId: "" }, year: { amount: "", priceId: "" } };
    for (const i of INTERVALS) {
      const p = config.prices[c][i];
      prices[c][i] = { amount: p.amount ? String(p.amount) : "", priceId: p.priceId };
    }
  }
  return { trialDays: String(config.trialDays), prices };
}

/** Admin section: trial length for new accounts and the Stripe prices the paywall sells. */
export function BillingSettings({ getIdToken }: { getIdToken: () => Promise<string> }) {
  const { t, format } = useI18n();
  const [form, setForm] = useState<Form | null>(null);
  const [ready, setReady] = useState({ stripe: false, webhook: false });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/billing", {
      headers: { Authorization: `Bearer ${await getIdToken()}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    setForm(toForm(data.config));
    setReady({ stripe: Boolean(data.stripeReady), webhook: Boolean(data.webhookReady) });
  }, [getIdToken]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!form) return null;

  function setPrice(c: CurrencyCode, i: BillingInterval, key: keyof Row, value: string) {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            prices: { ...prev.prices, [c]: { ...prev.prices[c], [i]: { ...prev.prices[c][i], [key]: value } } },
          }
        : prev
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setMessage("");
    const prices = {} as Record<CurrencyCode, Record<BillingInterval, { amount: number | null; priceId: string }>>;
    for (const c of CURRENCIES) {
      prices[c] = { month: { amount: null, priceId: "" }, year: { amount: null, priceId: "" } };
      for (const i of INTERVALS) {
        const row = form.prices[c][i];
        const amount = row.amount.trim() === "" ? null : Number(row.amount);
        prices[c][i] = { amount, priceId: row.priceId.trim() };
      }
    }
    try {
      const res = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { Authorization: `Bearer ${await getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ trialDays: Number(form.trialDays), prices }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(format(t.admin.billingError, { code: data.error && data.code ? `${data.error} (${data.code})` : res.status }));
      } else {
        setMessage(t.admin.saved);
        await load();
      }
    } catch {
      setMessage(t.admin.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${card} space-y-3`}>
      <h2 className="font-extrabold">{t.admin.billing}</h2>
      <p className={`text-xs ${ready.stripe ? "text-emerald-700" : "text-amber-700"}`}>
        {ready.stripe ? t.admin.stripeReady : t.admin.stripeMissing}
      </p>
      {!ready.webhook && <p className="text-xs text-amber-700">{t.admin.webhookMissing}</p>}
      <form className="space-y-3" onSubmit={save}>
        <label className="flex flex-wrap items-center gap-2 text-sm">
          {t.admin.trialDays}
          <input
            type="number"
            min={1}
            max={MAX_TRIAL_DAYS}
            required
            placeholder={String(DEFAULT_TRIAL_DAYS)}
            value={form.trialDays}
            onChange={(e) => setForm({ ...form, trialDays: e.target.value })}
            className={`${input} w-20`}
          />
        </label>
        <p className="text-xs text-slate-500">{t.admin.trialNote}</p>
        <p className="text-xs text-slate-500">{t.admin.priceNote}</p>
        {CURRENCIES.map((c) => (
          <fieldset key={c} className="border-t border-slate-200 pt-3 space-y-2">
            <legend className="text-sm font-bold">{t.admin[c]}</legend>
            {INTERVALS.map((i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-20">{t.admin[i]}</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  aria-label={`${t.admin[c]} ${t.admin[i]} ${t.admin.amount}`}
                  placeholder={t.admin.amount}
                  value={form.prices[c][i].amount}
                  onChange={(e) => setPrice(c, i, "amount", e.target.value)}
                  className={`${input} w-28`}
                />
                <input
                  aria-label={`${t.admin[c]} ${t.admin[i]} ${t.admin.priceId}`}
                  placeholder={t.admin.priceId}
                  value={form.prices[c][i].priceId}
                  onChange={(e) => setPrice(c, i, "priceId", e.target.value)}
                  className={`${input} flex-1 min-w-0 font-mono text-xs`}
                />
              </div>
            ))}
          </fieldset>
        ))}
        <button type="submit" disabled={busy} className={button}>
          {t.admin.saveBilling}
        </button>
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}
