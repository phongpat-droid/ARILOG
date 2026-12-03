"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScanLine, Dumbbell, Activity, UserRound } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();

  const items = [
    { href: "/today", label: t.nav.today, icon: ScanLine },
    { href: "/strength", label: t.nav.strength, icon: Dumbbell },
    { href: "/progress", label: t.nav.progress, icon: Activity },
    { href: "/profile", label: t.nav.profile, icon: UserRound },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-slate-300 bg-white shadow-[0_-6px_24px_rgba(15,23,42,0.09)] safe-bottom"
    >
      <div className="max-w-md mx-auto grid grid-cols-4 gap-1 px-2 pt-2">
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 rounded-xl transition ${
                active
                  ? "bg-[#0b1215] text-[#14c5bd] shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? "stroke-[2.5]" : "stroke-[2]"}`}
              />
              <span
                className={`text-[11px] font-extrabold mt-1 tracking-tight truncate max-w-full px-1 ${
                  active ? "text-white" : "text-slate-700"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
