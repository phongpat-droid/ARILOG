"use client";

import React from "react";
import { useI18n } from "@/contexts/I18nContext";
import type { AthWorkout } from "@/types/arilog";

interface AthleteRadarChartProps {
  workouts: AthWorkout[];
}

type RadarAxisKey =
  | "weightlifting"
  | "gymnastics"
  | "run_cardio"
  | "hybrid_race"
  | "metcon";

interface DomainMetric {
  key: RadarAxisKey;
  label: string;
  score: number;
  count: number;
  scaledRate: number;
}

export function AthleteRadarChart({ workouts }: AthleteRadarChartProps) {
  const { t, lang } = useI18n();

  const domains: {
    key: RadarAxisKey;
    label: string;
    match: (w: AthWorkout) => boolean;
  }[] = [
    {
      key: "weightlifting",
      label: t.progress.domainWeightlifting,
      match: (w) => w.part_type === "weightlifting",
    },
    {
      key: "gymnastics",
      label: t.progress.domainGymnastics,
      match: (w) => w.part_type === "gymnastics",
    },
    {
      key: "run_cardio",
      label: t.progress.domainCardio,
      match: (w) => w.part_type === "cardio" || w.part_type === "running",
    },
    {
      key: "hybrid_race",
      label: t.progress.domainHybridRace,
      match: (w) => w.part_type === "hybrid_race",
    },
    {
      key: "metcon",
      label: t.progress.domainMetcon,
      match: (w) => w.part_type === "metcon",
    },
  ];

  const counts = domains.map((d) => workouts.filter(d.match).length);
  const maxCount = Math.max(4, ...counts);

  const metrics: DomainMetric[] = domains.map((d) => {
    const list = workouts.filter(d.match);
    const count = list.length;
    const rxCount = list.filter(
      (w) => w.level === "Rx" || w.level === "Rx+"
    ).length;
    const rxRate = count > 0 ? rxCount / count : 0;
    const scaledRate = count > 0 ? 1 - rxRate : 0;

    const volumePart = Math.min(1, count / maxCount) * 65;
    const rxPart = count > 0 ? rxRate * 35 : 0;
    const score = Math.round(volumePart + rxPart);

    return {
      key: d.key,
      label: d.label,
      score,
      count,
      scaledRate,
    };
  });

  const sorted = [...metrics].sort((a, b) => b.score - a.score);
  const strongest = sorted[0];
  const weakest = sorted[sorted.length - 1];

  const cx = 155;
  const cy = 128;
  const radius = 78;
  // 5-axis pentagon starting at top (-90 deg)
  const angles = domains.map(
    (_, idx) => -Math.PI / 2 + (idx * 2 * Math.PI) / domains.length
  );

  const polygonPoints = metrics
    .map((m, idx) => {
      const r = Math.max(10, (m.score / 100) * radius);
      const x = cx + Math.cos(angles[idx]) * r;
      const y = cy + Math.sin(angles[idx]) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const rings = [0.25, 0.5, 0.75, 1];

  const imbalanceSummary =
    workouts.length === 0
      ? t.common.noData
      : lang === "th"
      ? `สายเด่นของคุณคือ ${strongest.label} (${strongest.count} ครั้ง) ส่วนสายที่ควรเติมคือ ${weakest.label}${
          weakest.count === 0
            ? " (ยังไม่ค่อยได้บันทึก)"
            : weakest.scaledRate >= 0.5
            ? ` (มักกด Scaled ${Math.round(weakest.scaledRate * 100)}%)`
            : ""
        }`
      : `Your strongest domain is ${strongest.label} (${strongest.count} logs). Focus area: ${weakest.label}${
          weakest.count === 0
            ? " (rarely logged)"
            : weakest.scaledRate >= 0.5
            ? ` (scaled ${Math.round(weakest.scaledRate * 100)}% of sessions)`
            : ""
        }.`;

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <div>
        <h2 className="text-sm font-black text-slate-950">
          {t.progress.radarTitle}
        </h2>
        <p className="text-[11px] text-slate-500">{t.progress.radarSubtitle}</p>
      </div>

      <div className="flex justify-center">
        <svg viewBox="0 0 310 255" className="w-full max-w-[310px]">
          {rings.map((ratio) => {
            const pts = angles
              .map((a) => {
                const x = cx + Math.cos(a) * radius * ratio;
                const y = cy + Math.sin(a) * radius * ratio;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(" ");
            return (
              <polygon
                key={ratio}
                points={pts}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="1.2"
              />
            );
          })}

          {angles.map((a, idx) => (
            <line
              key={idx}
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(a) * radius}
              y2={cy + Math.sin(a) * radius}
              stroke="#e2e8f0"
              strokeWidth="1.2"
            />
          ))}

          <polygon
            points={polygonPoints}
            fill="rgba(0, 184, 176, 0.22)"
            stroke="#00b8b0"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {metrics.map((m, idx) => {
            const r = Math.max(10, (m.score / 100) * radius);
            const x = cx + Math.cos(angles[idx]) * r;
            const y = cy + Math.sin(angles[idx]) * r;
            return (
              <circle
                key={m.key}
                cx={x}
                cy={y}
                r="4.5"
                fill="#00b8b0"
                stroke="#ffffff"
                strokeWidth="2"
              />
            );
          })}

          {metrics.map((m, idx) => {
            const labelR = radius + 22;
            const lx = cx + Math.cos(angles[idx]) * labelR;
            const ly = cy + Math.sin(angles[idx]) * labelR;
            const anchor =
              Math.abs(Math.cos(angles[idx])) < 0.2
                ? "middle"
                : Math.cos(angles[idx]) > 0
                ? "start"
                : "end";
            return (
              <text
                key={m.key}
                x={lx}
                y={ly + (Math.sin(angles[idx]) > 0.5 ? 8 : 2)}
                textAnchor={anchor}
                className="fill-slate-700 text-[9.5px] font-bold"
              >
                {m.label} ({m.score})
              </text>
            );
          })}
        </svg>
      </div>

      {workouts.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#00b8b0]/30 bg-[#e8fbfa] px-3 py-2">
            <div className="text-[10px] font-bold uppercase text-[#007e78]">
              {t.progress.strongestDomain}
            </div>
            <div className="text-xs font-black text-slate-950 mt-0.5">
              {strongest.label}
            </div>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2">
            <div className="text-[10px] font-bold uppercase text-amber-700">
              {t.progress.weakestDomain}
            </div>
            <div className="text-xs font-black text-slate-950 mt-0.5">
              {weakest.label}
            </div>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-600 leading-relaxed">
        {imbalanceSummary}
      </p>
    </div>
  );
}
