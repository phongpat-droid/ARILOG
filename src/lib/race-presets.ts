import type {
  Gender,
  RacePresetId,
  RunType,
  WorkoutStationSplit,
} from "@/types/arilog";

export interface RaceStationTemplate {
  id: string;
  name: string;
  defaultTarget: string;
  openMaleTarget?: string;
  openFemaleTarget?: string;
  proMaleTarget?: string;
  proFemaleTarget?: string;
}

export interface RacePresetConfig {
  id: RacePresetId;
  nameEn: string;
  nameTh: string;
  subtitleEn: string;
  subtitleTh: string;
  divisions: string[];
  subFormats: { id: string; label: string; runBetweenM: number }[];
  stations: RaceStationTemplate[];
}

/**
 * Trademark-safe Hybrid & Functional Fitness Race templates.
 * Zero protected third-party trademarks — clear, industry-standard descriptive naming.
 */
export const RACE_PRESETS: Record<RacePresetId, RacePresetConfig> = {
  hybrid_8: {
    id: "hybrid_8",
    nameEn: "8-Station Hybrid Race",
    nameTh: "Hybrid 8 ฐาน (Race / Sim)",
    subtitleEn: "8 functional stations paired with 1km runs (Full, Half, or Custom X stations)",
    subtitleTh: "8 ฐานฟังก์ชันนัลสลับวิ่ง 1 กม. (เลือกเล่นครบ 8 ฐาน, ครึ่งทาง หรือเลือกเฉพาะฐานได้)",
    divisions: ["Open", "Pro", "Doubles", "Relay", "Modified / Scaled"],
    subFormats: [
      { id: "full_8", label: "Full 8 Stations (8×1km)", runBetweenM: 1000 },
      { id: "half_4", label: "Half Sim (4 Stations)", runBetweenM: 1000 },
      { id: "short_run", label: "Short Run Sim (500m)", runBetweenM: 500 },
      { id: "stations_only", label: "Stations Only (No Run)", runBetweenM: 0 },
    ],
    stations: [
      { id: "ski", name: "Indoor Ski", defaultTarget: "1000m" },
      {
        id: "sled_push",
        name: "Sled Push",
        defaultTarget: "50m",
        openMaleTarget: "50m @ 152kg",
        openFemaleTarget: "50m @ 102kg",
        proMaleTarget: "50m @ 202kg",
        proFemaleTarget: "50m @ 152kg",
      },
      {
        id: "sled_pull",
        name: "Sled Pull",
        defaultTarget: "50m",
        openMaleTarget: "50m @ 103kg",
        openFemaleTarget: "50m @ 78kg",
        proMaleTarget: "50m @ 153kg",
        proFemaleTarget: "50m @ 103kg",
      },
      { id: "bbj", name: "Burpee Broad Jump", defaultTarget: "80m" },
      { id: "row", name: "Indoor Row", defaultTarget: "1000m" },
      {
        id: "farmers",
        name: "Farmers Carry",
        defaultTarget: "200m",
        openMaleTarget: "200m @ 2×24kg",
        openFemaleTarget: "200m @ 2×16kg",
        proMaleTarget: "200m @ 2×32kg",
        proFemaleTarget: "200m @ 2×24kg",
      },
      {
        id: "lunges",
        name: "Sandbag Lunges",
        defaultTarget: "100m",
        openMaleTarget: "100m @ 20kg",
        openFemaleTarget: "100m @ 10kg",
        proMaleTarget: "100m @ 30kg",
        proFemaleTarget: "100m @ 20kg",
      },
      {
        id: "wall_balls",
        name: "Wall Balls",
        defaultTarget: "100 reps",
        openMaleTarget: "100 reps @ 6kg",
        openFemaleTarget: "75 reps @ 4kg",
        proMaleTarget: "100 reps @ 9kg",
        proFemaleTarget: "100 reps @ 6kg",
      },
    ],
  },
  ten_zone: {
    id: "ten_zone",
    nameEn: "10-Zone Fitness Race",
    nameTh: "10-Zone Fitness Race (10 ฐาน)",
    subtitleEn: "10 functional fitness zones — 5K, 1-Mile, or No-Run Strong format",
    subtitleTh: "การแข่ง 10 ฐานความฟิต — เลือกได้ทั้งแบบ 5K, 1 ไมล์ หรือ 10 ฐานไม่วิ่ง",
    divisions: ["Open", "Age Group", "Teams", "Modified / Scaled"],
    subFormats: [
      { id: "5k", label: "10-Zone 5K (10×500m)", runBetweenM: 500 },
      { id: "mile", label: "10-Zone 1-Mile (10×160m)", runBetweenM: 160 },
      { id: "strong", label: "10-Zone Strong (No Run)", runBetweenM: 0 },
      { id: "partial", label: "Partial Sim (Custom Zones)", runBetweenM: 0 },
    ],
    stations: [
      { id: "z1", name: "Zone 1: Weighted Reverse Lunges", defaultTarget: "30 reps" },
      { id: "z2", name: "Zone 2: Indoor Row", defaultTarget: "500m" },
      { id: "z3", name: "Zone 3: Box Jump / Step-Overs", defaultTarget: "20 reps" },
      { id: "z4", name: "Zone 4: Med Ball Sit-Ups", defaultTarget: "25 reps" },
      { id: "z5", name: "Zone 5: Indoor Ski", defaultTarget: "500m" },
      { id: "z6", name: "Zone 6: Farmers Carry", defaultTarget: "100m" },
      { id: "z7", name: "Zone 7: Air Bike", defaultTarget: "25 cal" },
      { id: "z8", name: "Zone 8: Dead Ball Over Shoulder", defaultTarget: "20 reps" },
      { id: "z9", name: "Zone 9: Sled Push & Pull", defaultTarget: "100m" },
      { id: "z10", name: "Zone 10: Weighted Burpees", defaultTarget: "20 reps" },
    ],
  },
  functional_throwdown: {
    id: "functional_throwdown",
    nameEn: "Functional Throwdown / Comp",
    nameTh: "Functional Throwdown / แข่ง WOD",
    subtitleEn: "Multi-event Functional Fitness competition, Open qualifier, or gym throwdown",
    subtitleTh: "รายการแข่ง Functional Fitness, Qualifier หรือ Throwdown (บันทึกแยก Event 1–4+)",
    divisions: ["Rx", "Intermediate", "Scaled", "Masters", "Team / Pairs"],
    subFormats: [
      { id: "multi_event", label: "Multi-Event Throwdown", runBetweenM: 0 },
      { id: "qualifier", label: "Online Qualifier / Open", runBetweenM: 0 },
      { id: "partner", label: "Partner / Team Comp", runBetweenM: 0 },
      { id: "single_event", label: "Single Comp Event", runBetweenM: 0 },
    ],
    stations: [
      { id: "e1", name: "Event 1: Engine / Metcon", defaultTarget: "For Time" },
      { id: "e2", name: "Event 2: Max Lift / Complex", defaultTarget: "Max Weight" },
      { id: "e3", name: "Event 3: Gymnastics & Barbell", defaultTarget: "AMRAP / Chipper" },
      { id: "e4", name: "Event 4: Final Sprint", defaultTarget: "For Time" },
    ],
  },
  custom_race: {
    id: "custom_race",
    nameEn: "Custom Fitness / Obstacle Race",
    nameTh: "Fitness Race อื่นๆ (ปรับแต่งเอง)",
    subtitleEn: "Obstacle course, turf/team arena, or your own hybrid simulation",
    subtitleTh: "งานแข่ง Hybrid อื่นๆ, งานวิบาก หรือโปรแกรมจำลองแข่งที่จัดฐานเอง",
    divisions: ["Open", "Pro", "Team", "Scaled"],
    subFormats: [
      { id: "custom_sim", label: "Custom Training Sim", runBetweenM: 0 },
      { id: "custom_race", label: "Official Race", runBetweenM: 0 },
    ],
    stations: [
      { id: "s1", name: "Station 1", defaultTarget: "" },
      { id: "s2", name: "Station 2", defaultTarget: "" },
      { id: "s3", name: "Station 3", defaultTarget: "" },
    ],
  },
};

export function resolveStationTarget(
  station: RaceStationTemplate,
  division: string,
  gender: Gender
): string {
  const isPro = division.toLowerCase().includes("pro");
  const isFemale = gender === "female";
  if (isPro) {
    return (
      (isFemale ? station.proFemaleTarget : station.proMaleTarget) ||
      station.defaultTarget
    );
  }
  return (
    (isFemale ? station.openFemaleTarget : station.openMaleTarget) ||
    station.defaultTarget
  );
}

export function buildInitialSplits(
  presetId: RacePresetId,
  division: string,
  gender: Gender,
  limitCount?: number
): WorkoutStationSplit[] {
  const config = RACE_PRESETS[presetId];
  const list = limitCount ? config.stations.slice(0, limitCount) : config.stations;
  return list.map((s) => ({
    name: s.name,
    target: resolveStationTarget(s, division, gender),
    time_display: "",
    time_sec: null,
    status: division.toLowerCase().includes("scaled") || division.toLowerCase().includes("modified")
      ? "scaled"
      : "rx",
  }));
}

export const RUN_DISTANCE_PRESETS: { label: string; km: number; defaultType: RunType }[] = [
  { label: "1K", km: 1, defaultType: "interval" },
  { label: "5K", km: 5, defaultType: "race" },
  { label: "10K", km: 10, defaultType: "race" },
  { label: "Half (21.1K)", km: 21.1, defaultType: "race" },
  { label: "Full (42.2K)", km: 42.2, defaultType: "race" },
];

export const TRAIL_DISTANCE_PRESETS: { label: string; km: number; defaultGainM: number }[] = [
  { label: "10K", km: 10, defaultGainM: 400 },
  { label: "15K", km: 15, defaultGainM: 700 },
  { label: "25K", km: 25, defaultGainM: 1200 },
  { label: "50K", km: 50, defaultGainM: 2500 },
  { label: "100K", km: 100, defaultGainM: 5000 },
];

/**
 * Standard Trail Effort-km formula (ITRA / Kilometers-Effort rule):
 * Every +100m of elevation gain equals ~1 additional flat km of effort.
 */
export function calculateEffortKm(
  distanceKm: number,
  elevationGainM: number | null | undefined
): number | null {
  if (!distanceKm || distanceKm <= 0 || !elevationGainM || elevationGainM <= 0) {
    return null;
  }
  return Number((distanceKm + elevationGainM / 100).toFixed(1));
}

export function parseHmsToSec(hours: string, minutes: string, seconds: string): number {
  const h = Math.max(0, parseInt(hours, 10) || 0);
  const m = Math.max(0, parseInt(minutes, 10) || 0);
  const s = Math.max(0, parseInt(seconds, 10) || 0);
  return h * 3600 + m * 60 + s;
}

export function formatDurationHms(totalSec: number): string {
  if (!totalSec || totalSec <= 0) return "";
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function splitDurationToHms(totalSec: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  if (!totalSec || totalSec <= 0) {
    return { hours: "", minutes: "", seconds: "" };
  }
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  return {
    hours: h > 0 ? String(h) : "",
    minutes: String(m),
    seconds: String(s).padStart(2, "0"),
  };
}

export function calculatePacePerKm(distanceKm: number, durationSec: number): string {
  if (!distanceKm || distanceKm <= 0 || !durationSec || durationSec <= 0) {
    return "";
  }
  const secPerKm = Math.round(durationSec / distanceKm);
  const m = Math.floor(secPerKm / 60);
  const s = secPerKm % 60;
  return `${m}:${String(s).padStart(2, "0")} /km`;
}

export function parseTimeDisplayToSec(display: string): number | null {
  const trimmed = (display || "").trim();
  if (!trimmed) return null;
  const parts = trimmed.split(":").map((p) => parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return null;
}

export function getDaysUntilDate(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  if (Number.isNaN(target)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target - today.getTime()) / (24 * 60 * 60 * 1000));
}
