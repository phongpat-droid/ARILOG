"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Download, Share2, X, Sparkles, Layers } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";
import { formatDisplayDate } from "@/lib/locale";
import type { AthWorkout } from "@/types/arilog";

interface FlexCardModalProps {
  workout: AthWorkout | null;
  onClose: () => void;
}

type CardStyle = "dark" | "sticker";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function FlexCardModal({ workout, onClose }: FlexCardModalProps) {
  const { t, lang } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [style, setStyle] = useState<CardStyle>("dark");
  const [sharing, setSharing] = useState(false);

  const renderCard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !workout) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    ctx.clearRect(0, 0, W, H);

    if (style === "dark") {
      // Bold Athletic Ink Black + ARIFIT Teal Background
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, "#0b1115");
      bgGrad.addColorStop(0.6, "#090c0f");
      bgGrad.addColorStop(1, "#062122");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(0, 184, 176, 0.08)";
      ctx.lineWidth = 2;
      for (let i = -H; i < W + H; i += 72) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - H * 0.5, H);
        ctx.stroke();
      }

      drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 48);
      ctx.strokeStyle = "rgba(0, 184, 176, 0.45)";
      ctx.lineWidth = 4;
      ctx.stroke();

      drawRoundedRect(ctx, 96, 96, 120, 14, 7);
      ctx.fillStyle = "#00b8b0";
      ctx.fill();
    } else {
      ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 6;
    }

    ctx.textAlign = "left";
    ctx.font = "800 32px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#19c8c0";
    ctx.fillText(
      `${workout.part_type.replace("_", " ").toUpperCase()}  •  ${formatDisplayDate(workout.date, lang).toUpperCase()}`,
      96,
      176
    );

    if (workout.is_pr) {
      const badgeX = 96;
      const badgeY = 224;
      drawRoundedRect(ctx, badgeX, badgeY, 270, 74, 20);
      ctx.fillStyle = "#00b8b0";
      ctx.fill();

      ctx.save();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 40px Inter, system-ui, sans-serif";
      ctx.fillText("★ NEW PR!", badgeX + 34, badgeY + 51);
      ctx.restore();
    }

    const titleY = workout.is_pr ? 384 : 300;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 76px Inter, system-ui, sans-serif";
    const mainTitle = (
      workout.wod_title ||
      workout.movement ||
      "WORKOUT"
    ).toUpperCase();
    ctx.fillText(mainTitle.slice(0, 22), 96, titleY);

    if (
      workout.movement &&
      workout.movement.toLowerCase() !== (workout.wod_title || "").toLowerCase()
    ) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "700 44px Inter, system-ui, sans-serif";
      ctx.fillText(workout.movement.slice(0, 32), 96, titleY + 68);
    }

    drawRoundedRect(ctx, 96, 540, W - 192, 6, 3);
    ctx.fillStyle = style === "dark" ? "#1e293b" : "rgba(255,255,255,0.35)";
    ctx.fill();

    ctx.fillStyle = "#19c8c0";
    const scoreText =
      workout.score_display || `${workout.score_numeric} ${workout.unit}`;
    const scoreFontSize = scoreText.length > 10 ? 116 : 160;
    ctx.font = `900 ${scoreFontSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(scoreText, 96, 760);

    if (
      workout.part_type === "weightlifting" &&
      workout.reps &&
      workout.reps > 1
    ) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 42px Inter, system-ui, sans-serif";
      ctx.fillText(`${workout.reps} REPS`, 96, 830);
    } else if (workout.run_details) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 38px Inter, system-ui, sans-serif";
      const surfaceTag = workout.run_details.surface === "trail" ? "TRAIL  •  " : "";
      const elevTag = workout.run_details.elevation_m
        ? `  •  +${workout.run_details.elevation_m}M D+`
        : "";
      const hrTag = workout.run_details.avg_hr
        ? `  •  HR ${workout.run_details.avg_hr}`
        : "";
      const runSub = `${surfaceTag}${workout.run_details.distance_km} KM${elevTag}${hrTag}`;
      ctx.fillText(runSub, 96, 830);
    } else if (workout.race_details) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 40px Inter, system-ui, sans-serif";
      const raceSub = `${(workout.race_details.division || "OPEN").toUpperCase()}  •  ${workout.race_details.total_stations} STATIONS`;
      ctx.fillText(raceSub, 96, 830);
    }

    const pillY = 890;
    const pillColor =
      workout.level === "Rx+"
        ? "#f59e0b"
        : workout.level === "Rx"
        ? "#19c8c0"
        : "#38bdf8";

    drawRoundedRect(ctx, 96, pillY, 220, 76, 38);
    ctx.fillStyle =
      style === "dark" ? "rgba(255,255,255,0.08)" : "rgba(9,9,11,0.72)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = pillColor;
    ctx.stroke();

    ctx.fillStyle = pillColor;
    ctx.font = "900 40px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(workout.level.toUpperCase(), 96 + 110, pillY + 52);

    ctx.textAlign = "left";
    if (workout.gym_name) {
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 38px Inter, system-ui, sans-serif";
      ctx.fillText(`@ ${workout.gym_name}`, 96, 1080);
    }

    ctx.textAlign = "right";
    ctx.fillStyle =
      style === "dark" ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.88)";
    ctx.font = "700 30px Inter, system-ui, sans-serif";
    ctx.fillText("Scanned via ARILOG", W - 96, H - 96);

    ctx.textAlign = "left";
    ctx.fillStyle = "#00b8b0";
    ctx.font = "900 38px Inter, system-ui, sans-serif";
    ctx.fillText("ARI", 96, H - 94);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("LOG", 164, H - 94);
  }, [workout, style, lang]);

  useEffect(() => {
    renderCard();
  }, [renderCard]);

  if (!workout) return null;

  async function getPngBlob(): Promise<Blob | null> {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  async function handleDownload() {
    const blob = await getPngBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (workout?.wod_title || workout?.movement || "workout")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `arilog-${safeName}-${style}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleShare() {
    setSharing(true);
    try {
      const blob = await getPngBlob();
      if (!blob) return;
      const file = new File([blob], `arilog-flex-${style}.png`, {
        type: "image/png",
      });

      if (
        typeof navigator !== "undefined" &&
        "share" in navigator &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: `${workout?.wod_title || workout?.movement} — ARILOG`,
          text: `${workout?.score_display} (${workout?.level}) • Scanned via ARILOG`,
          files: [file],
        });
      } else {
        await handleDownload();
      }
    } catch {
      // cancelled
    } finally {
      setSharing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#00b8b0]" />
            <h2 className="text-sm font-black text-slate-950">
              {t.flexCard.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="h-8 w-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            type="button"
            onClick={() => setStyle("dark")}
            className={`rounded-xl py-2 text-xs font-bold border-2 transition ${
              style === "dark"
                ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                : "border-slate-200 bg-slate-50 text-slate-500"
            }`}
          >
            {t.flexCard.darkMode}
          </button>
          <button
            type="button"
            onClick={() => setStyle("sticker")}
            className={`rounded-xl py-2 text-xs font-bold border-2 transition flex items-center justify-center gap-1.5 ${
              style === "sticker"
                ? "border-[#00b8b0] bg-[#e8fbfa] text-[#007e78]"
                : "border-slate-200 bg-slate-50 text-slate-500"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {t.flexCard.stickerMode}
          </button>
        </div>

        <div
          className={`relative rounded-2xl overflow-hidden border border-slate-200 mx-auto max-w-[290px] aspect-[4/5] ${
            style === "sticker"
              ? "bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:14px_14px] bg-slate-200"
              : "bg-slate-950"
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full object-contain" />
        </div>

        {style === "sticker" && (
          <p className="text-[11px] text-slate-500 text-center mt-2">
            {t.flexCard.stickerHint}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 mt-4">
          <button
            type="button"
            onClick={handleDownload}
            className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs py-3 flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            {t.flexCard.downloadBtn}
          </button>
          <button
            type="button"
            disabled={sharing}
            onClick={handleShare}
            className="rounded-xl bg-[#00b8b0] hover:bg-[#009690] text-white font-black text-xs py-3 flex items-center justify-center gap-2 shadow-sm"
          >
            <Share2 className="h-4 w-4" />
            {t.flexCard.shareBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
