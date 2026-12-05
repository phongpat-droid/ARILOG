"use client";

import { useEffect, useState } from "react";
import { DEFAULT_TRIAL_DAYS } from "@/lib/billing-config";
import type { BillingInterval, CurrencyCode } from "@/types/arilog";

/** What /api/billing/config tells every visitor: trial length and the prices on sale. */
export interface PublicBillingConfig {
  trialDays: number;
  prices: Record<CurrencyCode, Record<BillingInterval, number | null>>;
  cardReady: boolean;
}

export const FALLBACK_PUBLIC_BILLING: PublicBillingConfig = {
  trialDays: DEFAULT_TRIAL_DAYS,
  prices: { usd: { month: null, year: null }, thb: { month: null, year: null } },
  cardReady: false,
};

let pending: Promise<PublicBillingConfig> | null = null;

/** Loaded once per page visit; falls back to the default trial and no prices when offline. */
export function fetchPublicBilling(): Promise<PublicBillingConfig> {
  if (!pending) {
    pending = fetch("/api/billing/config")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: PublicBillingConfig) => data)
      .catch(() => {
        pending = null;
        return FALLBACK_PUBLIC_BILLING;
      });
  }
  return pending;
}

export function usePublicBilling(): { config: PublicBillingConfig; loaded: boolean } {
  const [state, setState] = useState({ config: FALLBACK_PUBLIC_BILLING, loaded: false });
  useEffect(() => {
    let alive = true;
    void fetchPublicBilling().then((config) => {
      if (alive) setState({ config, loaded: true });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
