"use client";

import { useState } from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import type { AuditReport } from "@/lib/types";

interface TruthReceiptModalProps {
  report: AuditReport;
  onClose: () => void;
}

export default function TruthReceiptModal({ report, onClose }: TruthReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  const shareText = [
    `FLATLENS TRUTH RECEIPT · ${report.city.toUpperCase()}`,
    `${report.propertyTitle} (${report.locality})`,
    `FlatTruth Score: ${report.truthScore}/100 [${report.riskTier}]`,
    `Ad Rent: ${
      report.monthlyCost.advertisedRent > 0
        ? `₹${report.monthlyCost.advertisedRent.toLocaleString("en-IN")}/mo -> Verified Cost: ₹${report.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo (+${report.monthlyCost.hiddenInflationPct}%)`
        : "Not stated in listing"
    }`,
    `Commute Reality: ${
      !report.commute.hasWorkplace
        ? report.commute.routeSummary
        : report.commute.claimedMinutes
        ? `${report.commute.claimedMinutes}m claimed vs ${report.commute.peakMinutes}m actual 9 AM peak`
        : `${report.commute.peakMinutes}m actual 9 AM peak (${report.commute.distanceKm} km)`
    }`,
    `Live Telemetry: AQI ${report.telemetry.aqi ?? "N/A"} (${report.telemetry.aqiCategory}) · Flood Risk: ${report.telemetry.floodRisk}`,
    report.flags.length > 0
      ? `Red Flags: ${report.flags.slice(0, 3).map((f) => f.title).join(" | ")}`
      : "Red Flags: None detected",
  ].join("\n");

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1280;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Card surface
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 3;
    ctx.fillRect(56, 56, 968, 1168);
    ctx.strokeRect(56, 56, 968, 1168);

    // Top bar
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(56, 56, 968, 110);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("FLATLENS · TRUTH RECEIPT", 104, 122);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "22px monospace";
    ctx.fillText(`${report.city.toUpperCase()} · ${report.portalSource.toUpperCase()}`, 700, 122);

    // Title
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText(report.propertyTitle.slice(0, 38), 104, 240);
    ctx.fillStyle = "#475569";
    ctx.font = "26px sans-serif";
    ctx.fillText(report.locality.slice(0, 56), 104, 286);

    // Score badge
    const scoreColor =
      report.truthScore >= 76 ? "#059669" : report.truthScore >= 55 ? "#D97706" : "#E11D48";
    ctx.fillStyle = scoreColor;
    ctx.fillRect(104, 330, 290, 110);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 54px monospace";
    ctx.fillText(`${report.truthScore}/100`, 132, 396);
    ctx.font = "bold 20px monospace";
    ctx.fillText(report.riskTier, 132, 426);

    // Cost block
    ctx.fillStyle = "#F1F5F9";
    ctx.fillRect(420, 330, 556, 110);
    ctx.fillStyle = "#475569";
    ctx.font = "20px monospace";
    ctx.fillText("TRUE MONTHLY COST VS HEADLINE", 448, 368);
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 42px monospace";
    ctx.fillText(
      `₹${report.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo`,
      448,
      418
    );
    ctx.fillStyle = "#E11D48";
    ctx.font = "bold 22px monospace";
    ctx.fillText(`(+${report.monthlyCost.hiddenInflationPct}% vs ad)`, 755, 416);

    // Telemetry lines
    const rows = [
      ["AD CLAIM VS 9 AM PEAK", `${report.commute.claimedText} → ${report.commute.peakMinutes} min peak (${report.commute.distanceKm} km)`],
      ["LIVE AQI & FLOOD BASIN", `AQI ${report.telemetry.aqi ?? "N/A"} (${report.telemetry.aqiCategory}) · Flood Risk: ${report.telemetry.floodRisk}`],
      ["BASE RENT + MAINTENANCE", `₹${report.monthlyCost.advertisedRent.toLocaleString("en-IN")} + ₹${report.monthlyCost.hiddenMaintenance.toLocaleString("en-IN")}/mo`],
      ["COMMUTE + TANKER + BROKER", `₹${(report.monthlyCost.peakCommuteMonthly + report.monthlyCost.waterTankerMonthlyAvg + report.monthlyCost.amortizedBrokerage).toLocaleString("en-IN")}/mo hidden load`],
    ];

    let y = 510;
    for (const [k, v] of rows) {
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(104, y + 66);
      ctx.lineTo(976, y + 66);
      ctx.stroke();

      ctx.fillStyle = "#64748B";
      ctx.font = "bold 19px monospace";
      ctx.fillText(k, 104, y + 20);
      ctx.fillStyle = "#0F172A";
      ctx.font = "24px sans-serif";
      ctx.fillText(v.slice(0, 60), 104, y + 52);
      y += 96;
    }

    // Flags
    ctx.fillStyle = "#E11D48";
    ctx.font = "bold 22px monospace";
    ctx.fillText(`DETECTED RED FLAGS (${report.flags.length})`, 104, 935);

    ctx.fillStyle = "#0F172A";
    ctx.font = "24px sans-serif";
    const flagLines =
      report.flags.length > 0
        ? report.flags.slice(0, 3).map((f) => `• ${f.title}`)
        : ["• No critical red flags detected during audit."];

    flagLines.forEach((line, i) => {
      ctx.fillText(line.slice(0, 62), 104, 982 + i * 44);
    });

    // Footer
    ctx.fillStyle = "#64748B";
    ctx.font = "20px monospace";
    ctx.fillText(
      `Generated by FlatLens · Verified Open Telemetry · ${new Date().toLocaleDateString("en-IN")}`,
      104,
      1180
    );

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `FlatLens-Truth-Receipt-${report.city}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-emerald-400" />
            <span className="font-mono-num text-xs font-semibold tracking-wider uppercase">
              Viral Truth Receipt · Ready to Share
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="border border-dashed border-slate-300 rounded-lg bg-slate-50 p-4 font-mono-num text-xs space-y-2 text-slate-800">
            <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-2">
              <span className="font-bold text-slate-900">FLATLENS AUDIT RECEIPT</span>
              <span className="text-slate-500">{report.city.toUpperCase()}</span>
            </div>
            <div className="font-sans text-sm font-semibold text-slate-900">
              {report.propertyTitle}
            </div>
            <div className="flex justify-between">
              <span>FlatTruth Score</span>
              <span className="font-bold">
                {report.truthScore}/100 ({report.riskTier})
              </span>
            </div>
            <div className="flex justify-between">
              <span>Advertised Rent</span>
              <span>₹{report.monthlyCost.advertisedRent.toLocaleString("en-IN")}/mo</span>
            </div>
            <div className="flex justify-between text-rose-600 font-semibold">
              <span>True Monthly Cost</span>
              <span>
                ₹{report.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo (+
                {report.monthlyCost.hiddenInflationPct}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span>9 AM Peak Commute</span>
              <span>
                {report.commute.peakMinutes} min ({report.commute.distanceKm} km)
              </span>
            </div>
            <div className="flex justify-between">
              <span>Live AQI / Flood Basin</span>
              <span>
                {report.telemetry.aqi ?? "N/A"} ({report.telemetry.aqiCategory}) /{" "}
                {report.telemetry.floodRisk}
              </span>
            </div>
            {report.flags.length > 0 && (
              <div className="pt-2 border-t border-dashed border-slate-300 space-y-1 text-rose-700">
                <div className="font-semibold">TOP FLAGS:</div>
                {report.flags.slice(0, 3).map((f) => (
                  <div key={f.id}>• {f.title}</div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 font-medium text-sm transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Copied for WhatsApp / X</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Share Text</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG Receipt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
