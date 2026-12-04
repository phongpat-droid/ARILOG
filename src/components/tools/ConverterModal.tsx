"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import { kgToLbs, lbsToKg } from "@/lib/fitness-math";
import { KM_PER_MILE, formatClock, parseClock, parsePositive, round } from "@/lib/converters";

type Tab = "weight" | "distance" | "pace";

const INPUT =
  "w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-base font-bold text-slate-950 focus:border-[#00b8b0] focus:bg-white focus:outline-none";

function Field({
  label,
  value,
  onChange,
  placeholder,
  clock = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  clock?: boolean;
}) {
  return (
    <label className="block min-w-0 flex-1 space-y-1">
      <span className="block text-[11px] font-bold text-slate-500">{label}</span>
      <input
        // numeric keypads on phones have no ":" so clock fields use the text keyboard
        inputMode={clock ? "text" : "decimal"}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
      />
    </label>
  );
}

/** Two linked fields: typing in either one fills the other. */
function Pair({
  left,
  right,
  toRight,
  toLeft,
}: {
  left: string;
  right: string;
  toRight: (v: number) => number;
  toLeft: (v: number) => number;
}) {
  const [edit, setEdit] = useState<{ side: "left" | "right"; text: string }>({ side: "left", text: "" });
  const n = parsePositive(edit.text);
  const other = n === null ? "" : String(round((edit.side === "left" ? toRight : toLeft)(n)));

  return (
    <div className="flex items-end gap-2">
      <Field
        label={left}
        value={edit.side === "left" ? edit.text : other}
        onChange={(text) => setEdit({ side: "left", text })}
      />
      <span className="pb-2.5 font-black text-slate-400">⇄</span>
      <Field
        label={right}
        value={edit.side === "right" ? edit.text : other}
        onChange={(text) => setEdit({ side: "right", text })}
      />
    </div>
  );
}

function PaceTool() {
  const { t } = useI18n();
  const [mode, setMode] = useState<"pace" | "time">("pace");
  const [distance, setDistance] = useState("");
  const [time, setTime] = useState("");
  const [pace, setPace] = useState("");

  const km = parsePositive(distance);
  const seconds = parseClock(mode === "pace" ? time : pace);
  let result: string | null = null;
  let extra: string | null = null;
  if (km && seconds) {
    if (mode === "pace") {
      const perKm = seconds / km;
      result = `${formatClock(perKm)} /km`;
      extra = `${formatClock(perKm * KM_PER_MILE)} /mi`;
    } else {
      result = formatClock(seconds * km);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["pace", "time"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-lg py-1.5 text-[11px] font-black ${
              mode === m ? "bg-white text-[#007e78] shadow-sm" : "text-slate-500"
            }`}
          >
            {m === "pace" ? t.tools.findPace : t.tools.findTime}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Field label={t.tools.distanceKm} value={distance} onChange={setDistance} placeholder="10" />
        {mode === "pace" ? (
          <Field label={t.tools.time} value={time} onChange={setTime} placeholder="50:00" clock />
        ) : (
          <Field label={t.tools.pacePerKm} value={pace} onChange={setPace} placeholder="5:30" clock />
        )}
      </div>
      <div className="rounded-2xl bg-[#0b1215] px-4 py-3 text-center text-white" aria-live="polite">
        <p className="text-2xl font-black text-[#6df0e9] tabular-nums">{result ?? "—"}</p>
        {extra && <p className="text-xs font-bold text-slate-300 tabular-nums">{extra}</p>}
      </div>
    </div>
  );
}

export function ConverterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("weight");
  if (!open) return null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "weight", label: t.tools.weight },
    { id: "distance", label: t.tools.distance },
    { id: "pace", label: t.tools.pace },
  ];

  return (
    // top aligned so the phone keyboard does not cover the fields
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16"
      role="dialog"
      aria-modal="true"
      aria-label={t.tools.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-full overflow-y-auto rounded-3xl bg-white p-4 text-slate-900 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black">{t.tools.title}</h2>
          <button type="button" onClick={onClose} aria-label={t.common.close} className="p-1.5 text-slate-500">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 p-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl py-2 text-xs font-black ${
                tab === item.id ? "bg-[#0b1215] text-[#14c5bd]" : "text-slate-600"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "weight" && <Pair left="lb" right="kg" toRight={lbsToKg} toLeft={kgToLbs} />}
        {tab === "distance" && (
          <div className="space-y-3">
            <Pair left="mile" right="km" toRight={(v) => v * KM_PER_MILE} toLeft={(v) => v / KM_PER_MILE} />
            <Pair left={t.tools.meters} right="km" toRight={(v) => v / 1000} toLeft={(v) => v * 1000} />
          </div>
        )}
        {tab === "pace" && <PaceTool />}
      </div>
    </div>
  );
}
