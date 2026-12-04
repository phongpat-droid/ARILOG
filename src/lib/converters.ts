export const KM_PER_MILE = 1.609344;

/** Accepts "45", "45,5" or "45.5"; returns null for empty, negative or non-numeric input. */
export function parsePositive(input: string): number | null {
  const n = Number(input.trim().replace(",", "."));
  return input.trim() && Number.isFinite(n) && n > 0 ? n : null;
}

/** "mm:ss" or "h:mm:ss" to seconds. A bare number is read as minutes. */
export function parseClock(input: string): number | null {
  const parts = input.trim().split(":");
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.slice(1).some((n) => n >= 60)) return null;
  const seconds = nums.length === 1 ? nums[0] * 60 : nums.reduce((total, n) => total * 60 + n, 0);
  return seconds > 0 ? seconds : null;
}

export function formatClock(totalSeconds: number): string {
  const total = Math.round(totalSeconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
