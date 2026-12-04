"use client";

import React from "react";
import { ChevronRight, Trash2 } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import { formatDisplayDate } from "@/lib/locale";
import type { SavedPlan } from "@/lib/saved-plans";

interface SavedPlansListProps {
  plans: SavedPlan[];
  onOpen: (plan: SavedPlan) => void;
  onRemove: (id: string) => void;
}

export function SavedPlansList({ plans, onOpen, onRemove }: SavedPlansListProps) {
  const { t, lang } = useI18n();
  if (plans.length === 0) return null;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
      <h2 className="text-sm font-black text-slate-950">{t.today.savedPlansTitle}</h2>
      <p className="text-[11px] text-slate-500">{t.today.savedPlansHint}</p>
      <ul className="space-y-1.5">
        {plans.map((p) => (
          <li key={p.id} className="flex items-stretch gap-1.5">
            <button
              type="button"
              onClick={() => onOpen(p)}
              className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-[#00b8b0]"
            >
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-slate-950 truncate">
                  {p.title || t.today.savedPlansTitle}
                </span>
                <span className="block text-[10px] font-semibold text-slate-500">
                  {formatDisplayDate(p.createdAt, lang)}
                  {!p.plan && !p.racePlan ? ` • ${t.today.savedPlanDraft}` : ""}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onRemove(p.id)}
              aria-label={t.common.delete}
              className="rounded-xl border border-slate-200 px-2.5 text-slate-400 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
