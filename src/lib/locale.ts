import type { CurrencyCode, Language, WeightUnit } from "@/types/arilog";

/**
 * Returns the device/browser IANA timezone (never hardcoded).
 */
export function getDeviceTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * Formats a Date into YYYY-MM-DD using the user's local timezone (or provided IANA timezone).
 */
export function getLocalDateString(date: Date = new Date(), timeZone?: string): string {
  try {
    const tz = timeZone || getDeviceTimezone();
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);

    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Auto-detects default weight unit by browser locale/region.
 * lbs for US (and Liberia/Myanmar), kg for the rest of the world.
 */
export function detectDefaultUnit(): WeightUnit {
  if (typeof navigator === "undefined") return "kg";
  const locale = navigator.language || "";
  const upper = locale.toUpperCase();
  if (
    upper.endsWith("-US") ||
    upper === "EN-US" ||
    upper.endsWith("-LR") ||
    upper.endsWith("-MM")
  ) {
    return "lbs";
  }
  return "kg";
}

/**
 * Detects user's paywall currency:
 * Thailand (Asia/Bangkok timezone or Thai locale) -> THB
 * Global -> USD
 */
export function detectUserCurrency(
  timezone?: string,
  locale?: string
): CurrencyCode {
  const tz = timezone || (typeof window !== "undefined" ? getDeviceTimezone() : "");
  const loc =
    locale || (typeof navigator !== "undefined" ? navigator.language || "" : "");

  if (tz === "Asia/Bangkok" || loc.toLowerCase().startsWith("th")) {
    return "thb";
  }
  return "usd";
}

export interface PricingDisplay {
  currency: CurrencyCode;
  monthlyPrice: string;
  yearlyPrice: string;
  monthlySuffix: string;
  yearlySuffix: string;
  savingsText: string;
}

export function getPricingDisplay(
  currency: CurrencyCode,
  lang: Language
): PricingDisplay {
  if (currency === "thb") {
    return {
      currency: "thb",
      monthlyPrice: "฿99",
      yearlyPrice: "฿790",
      monthlySuffix: lang === "th" ? "/เดือน" : "/month",
      yearlySuffix: lang === "th" ? "/ปี" : "/year",
      savingsText: lang === "th" ? "ประหยัด 33%" : "Save 33%",
    };
  }
  return {
    currency: "usd",
    monthlyPrice: "$2.99",
    yearlyPrice: "$24.99",
    monthlySuffix: lang === "th" ? "/เดือน" : "/month",
    yearlySuffix: lang === "th" ? "/ปี" : "/year",
    savingsText: lang === "th" ? "ประหยัด 30%" : "Save 30%",
  };
}

/**
 * Calculates remaining trial time in days/hours from UTC ISO timestamp.
 */
export function getTrialCountdown(trialEndsAtIso: string): {
  expired: boolean;
  days: number;
  hours: number;
  totalMs: number;
} {
  const endMs = new Date(trialEndsAtIso).getTime();
  const nowMs = Date.now();
  const diff = endMs - nowMs;

  if (Number.isNaN(endMs) || diff <= 0) {
    return { expired: true, days: 0, hours: 0, totalMs: 0 };
  }

  const totalHours = Math.ceil(diff / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return { expired: false, days, hours, totalMs: diff };
}

/**
 * Formats an ISO UTC date or YYYY-MM-DD local date cleanly for display.
 */
export function formatDisplayDate(
  dateStr: string,
  lang: Language = "en",
  timeZone?: string
): string {
  try {
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
    const date = isDateOnly ? new Date(`${dateStr}T12:00:00Z`) : new Date(dateStr);
    return new Intl.DateTimeFormat(lang === "th" ? "th-TH" : "en-US", {
      timeZone: isDateOnly ? "UTC" : timeZone || getDeviceTimezone(),
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date);
  } catch {
    return dateStr;
  }
}
