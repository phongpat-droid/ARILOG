"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/contexts/I18nContext";
import { decodeBoardScore, storePendingImport } from "@/lib/board-import";

/** Landing page for "Save to ARILOG" links: keeps the score on this device, then asks to sign in. */
export default function BoardImportLandingPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    const score = decodeBoardScore(window.location.hash);
    // Drop the score from the address bar and history.
    window.history.replaceState(null, "", "/import");
    if (!score) {
      setInvalid(true);
      return;
    }
    storePendingImport(score);
    router.replace("/log-import");
  }, [router]);

  return (
    <div className="min-h-dvh bg-[#e2ecef] flex items-center justify-center p-6 text-center text-sm font-bold text-slate-700">
      {invalid ? t.boardImport.invalid : t.common.loading}
    </div>
  );
}
