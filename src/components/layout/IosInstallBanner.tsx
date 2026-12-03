"use client";

import React, { useEffect, useState } from "react";
import { Share, X } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

const DISMISS_KEY = "arilog_ios_a2hs_dismissed";

export function IosInstallBanner() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
      const ua = window.navigator.userAgent;
      const isIos =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone ===
          true;

      if (isIos && isSafari && !isStandalone) {
        setVisible(true);
      }
    } catch {
      // ignore
    }
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  return (
    <div className="mb-3 rounded-2xl border border-[#00b8b0]/30 bg-[#e8fbfa] px-3.5 py-3 flex items-start gap-3 shadow-xs">
      <div className="h-8 w-8 rounded-xl bg-[#00b8b0] text-white flex items-center justify-center shrink-0 mt-0.5">
        <Share className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-extrabold text-slate-900">
          {t.iosBanner.title}
        </p>
        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
          {t.iosBanner.body}
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t.common.close}
        className="text-slate-400 hover:text-slate-700 p-1"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
