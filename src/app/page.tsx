"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArilogMark } from "@/components/brand/ArilogMark";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";

export default function HomeEntryPage() {
  const router = useRouter();
  const { firebaseUser, profile, loading, configured } = useAuth();
  const { t } = useI18n();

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
    if (profile && profile.onboarding_completed) {
      router.replace("/today");
    }
  }, [loading, configured, firebaseUser, profile, router]);

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[#f3f7f8] px-6 text-center">
      <ArilogMark className="h-16 w-16 mb-4 shadow-lg rounded-2xl animate-pulse" />
      <h1 className="text-2xl font-black tracking-tight">
        <span className="text-[#00b8b0]">ARI</span>
        <span className="text-slate-950">LOG</span>
      </h1>
      <p className="text-xs font-medium text-slate-500 mt-1">
        {t.common.loading}
      </p>
    </div>
  );
}
