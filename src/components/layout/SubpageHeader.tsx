"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

interface SubpageHeaderProps {
  title: string;
  subtitle?: string;
  fallbackHref?: string;
  rightSlot?: React.ReactNode;
}

export function SubpageHeader({
  title,
  subtitle,
  fallbackHref = "/today",
  rightSlot,
}: SubpageHeaderProps) {
  const router = useRouter();
  const { t } = useI18n();

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  }

  return (
    <div className="mb-4 rounded-2xl border border-slate-300/90 bg-white px-3 py-2.5 shadow-sm flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={handleBack}
          aria-label={t.common.back}
          className="h-9 px-3 rounded-xl border-2 border-slate-300 bg-slate-50 text-slate-900 hover:border-[#009e96] hover:text-[#00857e] flex items-center justify-center gap-1.5 text-xs font-extrabold shrink-0 active:scale-95 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.common.back}
        </button>
        <div className="min-w-0">
          <h1 className="text-sm font-black text-slate-950 truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] font-semibold text-slate-600 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
