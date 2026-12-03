const TWA_SESSION_KEY = "arilog_is_twa";

/**
 * Detects if the PWA is running inside an Android Trusted Web Activity (Google Play Store).
 * Checks document.referrer ('android-app://') and URL query param (?source=twa),
 * persisting the flag in sessionStorage across client-side navigations.
 */
export function isAndroidTWA(): boolean {
  if (typeof window === "undefined") return false;

  try {
    if (window.sessionStorage.getItem(TWA_SESSION_KEY) === "1") {
      return true;
    }

    const params = new URLSearchParams(window.location.search);
    const isQueryTwa = params.get("source")?.toLowerCase() === "twa";
    const isReferrerTwa =
      typeof document !== "undefined" &&
      document.referrer.includes("android-app://");

    if (isQueryTwa || isReferrerTwa) {
      window.sessionStorage.setItem(TWA_SESSION_KEY, "1");
      return true;
    }
  } catch {
    // sessionStorage unavailable
  }

  return false;
}
