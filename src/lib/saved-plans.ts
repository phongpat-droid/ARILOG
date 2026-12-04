import type { PreWodBoardExtracted, RaceGamePlan, TacticalGamePlan } from "@/types/arilog";

/** Pre-WOD results kept on this device so reopening them costs no AI scan. */
export interface SavedPlan {
  id: string;
  createdAt: string;
  title: string;
  board?: PreWodBoardExtracted;
  plan?: TacticalGamePlan;
  racePlan?: RaceGamePlan;
}

const MAX_SAVED = 10;
const storageKey = (uid: string) => `arilog:saved-plans:${uid}`;

export function loadSavedPlans(uid: string): SavedPlan[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(storageKey(uid)) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(uid: string, list: SavedPlan[]): SavedPlan[] {
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(list));
  } catch {
    // storage full or blocked: the current result is still on screen
  }
  return list;
}

/** Adds the entry, or replaces the one with the same id, newest first. */
export function savePlan(uid: string, entry: SavedPlan): SavedPlan[] {
  const others = loadSavedPlans(uid).filter((p) => p.id !== entry.id);
  return write(uid, [entry, ...others].slice(0, MAX_SAVED));
}

export function removeSavedPlan(uid: string, id: string): SavedPlan[] {
  return write(uid, loadSavedPlans(uid).filter((p) => p.id !== id));
}

export function clearSavedPlans(uid: string): void {
  try {
    window.localStorage.removeItem(storageKey(uid));
  } catch {
    // nothing to clear
  }
}
