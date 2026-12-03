"use client";

import { useEffect } from "react";
import { isAndroidTWA } from "@/lib/twa";

export function SwRegister() {
  useEffect(() => {
    // Persist TWA flag on first landing if launched with ?source=twa or android-app:// referrer
    isAndroidTWA();

    if (!("serviceWorker" in navigator)) return;

    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    if (isLocalhost) {
      // Unregister stale SW & clear caches on localhost so dev CSS/UI changes always show immediately
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {});
      }
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return null;
}
