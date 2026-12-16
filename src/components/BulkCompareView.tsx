"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  ArrowUpDown,
  Award,
  Briefcase,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Play,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { AuditReport, BulkAuditResult, CityName } from "@/lib/types";

const NeighborhoodMap = dynamic(() => import("./NeighborhoodMap"), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full bg-slate-100 flex items-center justify-center font-mono-num text-xs text-slate-500">
      Loading multi-pin comparison map…
    </div>
  ),
});

interface BulkCompareViewProps {
  city: CityName;
  rawText: string;
  onChangeRawText: (val: string) => void;
  carriedCount: number;
  workplace: string;
  onChangeWorkplace: (val: string) => void;
  onClearShortlist: () => void;
  onInspectReport: (report: AuditReport) => void;
}

const CITY_MAP_CENTERS: Record<CityName, { lat: number; lng: number; label: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, label: "Bengaluru Metro Region" },
  Mumbai: { lat: 19.076, lng: 72.8777, label: "Mumbai & MMR Region" },
  "Delhi NCR": { lat: 28.6139, lng: 77.209, label: "Delhi NCR Region" },
  Hyderabad: { lat: 17.385, lng: 78.4867, label: "Hyderabad Metro Region" },
  Pune: { lat: 18.5204, lng: 73.8567, label: "Pune Metro Region" },
};

export default function BulkCompareView({
  city,
  rawText,
  onChangeRawText,
  carriedCount,
  workplace,
  onChangeWorkplace,
  onClearShortlist,
  onInspectReport,
}: BulkCompareViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulkResult, setBulkResult] = useState<BulkAuditResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"score" | "cost" | "commute">("score");
  const [progressText, setProgressText] = useState<string | null>(null);

  const handleRunBulk = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setProgressText("Starting shortlist audit…");
    try {
      const res = await fetch("/api/bulk-audit?stream=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText, city, workplace }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error || "Bulk audit failed.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      const streamedReports: AuditReport[] = [];
      const rowErrors: string[] = [];

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const evt = JSON.parse(line) as {
            type: string;
            index?: number;
            total?: number;
            report?: AuditReport;
            result?: BulkAuditResult;
            listingInput?: string;
            error?: string;
          };
          if (evt.type === "report" && evt.report) {
            streamedReports.push(evt.report);
            setProgressText(`Audited ${streamedReports.length} of ${evt.total || streamedReports.length} flats…`);
            setBulkResult({
              workplace: workplace || "City Hub",
              city,
              auditedAt: new Date().toISOString(),
              winnerId: streamedReports[0].id,
              worstTrapId: streamedReports[streamedReports.length - 1].id,
              reports: [...streamedReports],
            });
          } else if (evt.type === "row_error") {
            rowErrors.push(evt.listingInput || `Row ${(evt.index ?? 0) + 1}`);
          } else if (evt.type === "done" && evt.result) {
            setBulkResult(evt.result);
            setSelectedId(evt.result.winnerId);
          }
        }
      }
      if (rowErrors.length > 0) {
        setError(`Completed with ${rowErrors.length} failed row(s): ${rowErrors.join(", ")}`);
      }
    } catch {
      setError("Network error running bulk shortlist audit. Try fewer flats or check connection.");
    } finally {
      setLoading(false);
      setProgressText(null);
    }
  };

  const handleCsvUpload = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    onChangeRawText(text);
  };

  const handleDownloadCsv = () => {
    if (!bulkResult) return;
    const header = [
      "Property",
      "Locality",
      "Truth Score",
      "Risk Tier",
      "Ad Rent (INR)",
      "True Monthly Cost (INR)",
      "Hidden Inflation (%)",
      "Peak Commute (min)",
      "Live AQI",
      "Flood Risk",
      "Flags",
    ].join(",");
    const sanitizeCsvCell = (val: string | number) => {
      const s = String(val);
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = bulkResult.reports.map((r) =>
      [
        sanitizeCsvCell(r.propertyTitle),
        sanitizeCsvCell(r.locality),
        r.truthScore,
        sanitizeCsvCell(r.riskTier),
        r.monthlyCost.advertisedRent,
        r.monthlyCost.totalTrueMonthly,
        r.monthlyCost.hiddenInflationPct,
        r.commute.peakMinutes,
        r.telemetry.aqi ?? "",
        sanitizeCsvCell(r.telemetry.floodRisk),
        sanitizeCsvCell(r.flags.map((f) => f.title).join(" | ")),
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FlatLens-Bulk-Shortlist-${bulkResult.city}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sortedReports = bulkResult
    ? [...bulkResult.reports].sort((a, b) => {
      if (sortBy === "cost") return a.monthlyCost.totalTrueMonthly - b.monthlyCost.totalTrueMonthly;
      if (sortBy === "commute") return a.commute.peakMinutes - b.commute.peakMinutes;
      return b.truthScore - a.truthScore;
    })
    : [];

  const winner = bulkResult?.reports.find((r) => r.id === bulkResult.winnerId) ?? null;
  const worst = bulkResult?.reports.find((r) => r.id === bulkResult.worstTrapId) ?? null;

  return (
    <div className="space-y-6">
      {/* Bulk Input Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Bulk Shortlist Battle Mode (Compare 2–12 Flats at Once)
            </h1>
            <p className="text-sm text-slate-600">
              Paste your entire WhatsApp broker shortlist, multiple 99acres/NoBroker/MagicBricks URLs, or upload a CSV.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Upload CSV</span>
              <input
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={(e) => handleCsvUpload(e.target.files?.[0] ?? null)}
              />
            </label>
            {rawText.trim() && (
              <button
                type="button"
                onClick={() => {
                  setBulkResult(null);
                  onClearShortlist();
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Clear List</span>
              </button>
            )}
          </div>
        </div>

        {carriedCount > 0 && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            Carried {carriedCount} flat(s){workplace ? ` & workplace (${workplace})` : ""} automatically from your Single Audit session. Paste additional URLs/lines below to compare 2–12 flats side-by-side.
          </div>
        )}

        <form onSubmit={handleRunBulk} className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8">
              <label className="block font-mono-num text-[11px] text-slate-500 uppercase mb-1">
                One Listing URL or WhatsApp Line Per Row (up to 12)
              </label>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => onChangeRawText(e.target.value)}
                className="w-full p-3 border border-slate-200 rounded-lg font-mono-num text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                placeholder="Paste URLs or lines like: Sobha Dream Acres 2BHK 36k 2L dep 10 min metro"
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-3">
              <div>
                <label className="block font-mono-num text-[11px] text-slate-500 uppercase mb-1">
                  Common Workplace / Destination
                </label>
                <div className="relative flex items-center">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={workplace}
                    onChange={(e) => onChangeWorkplace(e.target.value)}
                    placeholder={`e.g. BKC Mumbai / Cyber City / IT Park in ${city}`}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  FlatLens runs live geocoding, OSRM peak routing, Open-Meteo AQI & elevation flood checks across every flat in parallel.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                <span>{loading ? progressText || "Auditing Shortlist…" : "Audit & Rank All Flats"}</span>
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}
      </section>

      {/* Bulk Results */}
      {bulkResult && (
        <>
          {/* Winner vs Trap Cards + Multi-Pin Map */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              {winner && (
                <div className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/70">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-num text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      <span>#1 BEST OVERALL VALUE</span>
                    </span>
                    <span className="font-mono-num text-sm font-bold text-emerald-800">
                      {winner.truthScore}/100
                    </span>
                  </div>
                  <div className="font-display font-bold text-base text-slate-900">
                    {winner.propertyTitle}
                  </div>
                  <div className="font-mono-num text-xs text-slate-700 mt-1">
                    True Cost: ₹{winner.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo ·
                    Peak Commute: {winner.commute.peakMinutes} min · Flood:{" "}
                    {winner.telemetry.floodRisk}
                  </div>
                </div>
              )}

              {worst && worst.id !== winner?.id && (
                <div className="p-5 rounded-xl border border-rose-200 bg-rose-50/70">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-num text-[11px] font-bold text-rose-800 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      <span>BIGGEST TRAP IN SHORTLIST</span>
                    </span>
                    <span className="font-mono-num text-sm font-bold text-rose-800">
                      {worst.truthScore}/100
                    </span>
                  </div>
                  <div className="font-display font-bold text-base text-slate-900">
                    {worst.propertyTitle}
                  </div>
                  <div className="font-mono-num text-xs text-slate-700 mt-1">
                    True Cost: ₹{worst.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo (+
                    {worst.monthlyCost.hiddenInflationPct}% hidden) · {worst.flags.length} red flag(s)
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between p-4 rounded-xl bg-white border border-slate-200">
                <div>
                  <div className="font-mono-num text-[11px] text-slate-500 uppercase">
                    EXPORT MATRIX
                  </div>
                  <div className="text-xs text-slate-600">
                    Share ranked shortlist with flatmates / spouse
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-sm text-slate-900">
                  Shortlist Spatial Map ({bulkResult.reports.length} flats vs. Workplace)
                </span>
                <span className="font-mono-num text-[11px] text-slate-500">
                  Click any pin to highlight route
                </span>
              </div>
              <NeighborhoodMap
                bulkReports={bulkResult.reports}
                selectedBulkId={selectedId}
                onSelectBulk={(id) => setSelectedId(id)}
                cityCenter={CITY_MAP_CENTERS[city]}
                heightClass="h-72"
              />
            </div>
          </div>

          {/* Comparison Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-sm text-slate-900">
                Truth Comparison Matrix ({sortedReports.length} Audited)
              </h2>
              <div className="flex items-center gap-1.5 font-mono-num text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-500">Sort by:</span>
                {(["score", "cost", "commute"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSortBy(mode)}
                    className={`px-2.5 py-1 rounded border text-[11px] uppercase ${sortBy === mode
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-mono-num text-[11px] text-slate-500 uppercase">
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Truth Score</th>
                    <th className="py-3 px-4">Ad Rent</th>
                    <th className="py-3 px-4">True Monthly</th>
                    <th className="py-3 px-4">9 AM Peak</th>
                    <th className="py-3 px-4">AQI / Flood</th>
                    <th className="py-3 px-4">Flags</th>
                    <th className="py-3 px-4 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedReports.map((item) => {
                    const isWinner = item.id === bulkResult.winnerId;
                    const isSelected = item.id === selectedId;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={`cursor-pointer transition-colors ${isSelected ? "bg-emerald-50/40" : "hover:bg-slate-50"
                          }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>{item.propertyTitle}</span>
                            {isWinner && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono-num text-[10px]">
                                WINNER
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">{item.locality}</div>
                        </td>
                        <td className="py-3 px-4 font-mono-num font-bold">
                          <span
                            className={`px-2 py-0.5 rounded border text-xs ${item.truthScore >= 76
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : item.truthScore >= 55
                                ? "bg-amber-50 border-amber-200 text-amber-700"
                                : "bg-rose-50 border-rose-200 text-rose-700"
                              }`}
                          >
                            {item.truthScore}/100
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-slate-600">
                          {item.monthlyCost.advertisedRent > 0
                            ? `₹${item.monthlyCost.advertisedRent.toLocaleString("en-IN")}`
                            : "Not stated"}
                        </td>
                        <td className="py-3 px-4 font-mono-num font-semibold text-slate-900">
                          {item.monthlyCost.totalTrueMonthly > 0
                            ? `₹${item.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}`
                            : "—"}
                          {item.monthlyCost.hiddenInflationPct > 0 && (
                            <span className="block text-[10px] text-rose-600">
                              +{item.monthlyCost.hiddenInflationPct}%
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-slate-800">
                          {item.commute.hasWorkplace ? `${item.commute.peakMinutes} min` : "No office"}
                          {item.commute.claimedMinutes && (
                            <span className="block text-[10px] text-slate-400">
                              ad: {item.commute.claimedMinutes}m
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs">
                          <span>{item.telemetry.aqi ?? "—"}</span>
                          <span className="text-slate-400"> · </span>
                          <span
                            className={
                              item.telemetry.floodRisk === "High"
                                ? "text-rose-600 font-semibold"
                                : "text-slate-700"
                            }
                          >
                            {item.telemetry.floodRisk}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-600">
                          {item.flags.length} flag(s)
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectReport(item);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800"
                          >
                            <span>Full Audit</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
