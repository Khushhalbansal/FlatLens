"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useAuth, SignInButton } from "@clerk/nextjs";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  MapPin,
  ReceiptText,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  TrainFront,
  Upload,
  Wind,
  Briefcase,
} from "lucide-react";
import { analyzeListingPhoto, type PhotoForensicReport } from "@/lib/image-forensics";
import { CITY_RERA_PORTALS } from "@/lib/rera";
import type { AuditReport, CityName } from "@/lib/types";
import TruthReceiptModal from "./TruthReceiptModal";

const NeighborhoodMap = dynamic(() => import("./NeighborhoodMap"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full bg-slate-100 flex items-center justify-center font-mono-num text-xs text-slate-500">
      Loading telemetry map…
    </div>
  ),
});

interface SingleAuditViewProps {
  city: CityName;
  report: AuditReport | null;
  loading: boolean;
  error: string | null;
  onRunAudit: (payload: {
    listingInput: string;
    workplace: string;
    city: CityName;
    advertisedRent?: number;
    maintenance?: number;
    deposit?: number;
    claimedMetroMinutes?: number;
    listingText?: string;
  }) => Promise<void>;
  onNavigateTab: (tab: "vault" | "bulk" | "lease") => void;
}

const CITY_PRESETS: Record<
  CityName,
  Array<{ label: string; listingInput: string; workplace: string; rent: number; maint: number; dep: number; metroMin: number }>
> = {
  Bengaluru: [
    {
      label: "Prestige Shantiniketan, Whitefield",
      listingInput: "Prestige Shantiniketan, Whitefield — 2BHK 42k + 6.2k maint 2.5L dep 5 min walk metro",
      workplace: "Bagmane Tech Park, CV Raman Nagar",
      rent: 42000,
      maint: 6200,
      dep: 250000,
      metroMin: 5,
    },
    {
      label: "Sobha Dream Acres, Panathur",
      listingInput: "Sobha Dream Acres, Panathur 2BHK 36k 2L dep 10 min metro",
      workplace: "Ecospace Bellandur",
      rent: 36000,
      maint: 0,
      dep: 200000,
      metroMin: 10,
    },
  ],
  Mumbai: [
    {
      label: "Hiranandani Gardens, Powai",
      listingInput: "Hiranandani Gardens Powai 2BHK 72k 3L dep 10 min metro",
      workplace: "Bandra Kurla Complex (BKC)",
      rent: 72000,
      maint: 0,
      dep: 300000,
      metroMin: 10,
    },
  ],
  "Delhi NCR": [
    {
      label: "DLF Regency Park, Phase 4",
      listingInput: "DLF Regency Park DLF Phase 4 Gurugram 3BHK 54k 1.1L dep 6 min metro",
      workplace: "DLF Cyber City, Gurugram",
      rent: 54000,
      maint: 5500,
      dep: 110000,
      metroMin: 6,
    },
  ],
  Hyderabad: [
    {
      label: "My Home Bhooja, Raidurg",
      listingInput: "My Home Bhooja Raidurg HITEC City 3BHK 68k + 8.5k maint 2L dep 5 min metro",
      workplace: "Mindspace Madhapur",
      rent: 68000,
      maint: 8500,
      dep: 200000,
      metroMin: 5,
    },
  ],
  Pune: [
    {
      label: "Paranjape Blue Ridge, Hinjewadi",
      listingInput: "Paranjape Blue Ridge Hinjewadi Phase 1 2BHK 31k 90k dep 8 min metro",
      workplace: "Kharadi EON IT Park",
      rent: 31000,
      maint: 3200,
      dep: 90000,
      metroMin: 8,
    },
  ],
};

export default function SingleAuditView({
  city,
  report,
  loading,
  error,
  onRunAudit,
  onNavigateTab,
}: SingleAuditViewProps) {
  const { isSignedIn } = useAuth();
  const [listingInput, setListingInput] = useState(
    "Prestige Shantiniketan, Whitefield — 2BHK 42k + 6.2k maint 2.5L dep 5 min walk metro"
  );
  const [workplace, setWorkplace] = useState("Bagmane Tech Park, CV Raman Nagar");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [rentStr, setRentStr] = useState("");
  const [maintStr, setMaintStr] = useState("");
  const [depStr, setDepStr] = useState("");
  const [claimedMetroStr, setClaimedMetroStr] = useState("");
  const [extraText, setExtraText] = useState("");

  const [showFloodOverlay, setShowFloodOverlay] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [photos, setPhotos] = useState<PhotoForensicReport[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveState("idle");
    await onRunAudit({
      listingInput,
      workplace,
      city,
      advertisedRent: rentStr ? Number(rentStr) : undefined,
      maintenance: maintStr ? Number(maintStr) : undefined,
      deposit: depStr ? Number(depStr) : undefined,
      claimedMetroMinutes: claimedMetroStr ? Number(claimedMetroStr) : undefined,
      listingText: extraText || undefined,
    });
  };

  const handlePreset = async (preset: (typeof CITY_PRESETS)["Bengaluru"][number]) => {
    setListingInput(preset.listingInput);
    setWorkplace(preset.workplace);
    setRentStr(String(preset.rent));
    setMaintStr(String(preset.maint));
    setDepStr(String(preset.dep));
    setClaimedMetroStr(String(preset.metroMin));
    setSaveState("idle");
    await onRunAudit({
      listingInput: preset.listingInput,
      workplace: preset.workplace,
      city,
      advertisedRent: preset.rent,
      maintenance: preset.maint,
      deposit: preset.dep,
      claimedMetroMinutes: preset.metroMin,
    });
  };

  const handlePhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    try {
      const existingHashes = photos.map((p) => ({ fileName: p.fileName, dHash: p.dHash }));
      const next: PhotoForensicReport[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const res = await analyzeListingPhoto(file, [...existingHashes, ...next.map((n) => ({ fileName: n.fileName, dHash: n.dHash }))]);
        next.push(res);
      }
      setPhotos((prev) => [...next, ...prev].slice(0, 8));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSaveAudit = async () => {
    if (!report) return;
    setSaveState("saving");
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report }),
      });
      if (res.ok) setSaveState("saved");
      else setSaveState("idle");
    } catch {
      setSaveState("idle");
    }
  };

  const scoreRingOffset = report ? 169.6 - (169.6 * report.truthScore) / 100 : 169.6;
  const scoreStrokeColor =
    !report
      ? "text-slate-300"
      : report.truthScore >= 76
      ? "text-emerald-600"
      : report.truthScore >= 55
      ? "text-amber-500"
      : "text-rose-600";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT / CENTER COLUMN */}
      <div className="lg:col-span-7 space-y-6">
        {/* Omnibox / Audit Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label className="block font-mono-num text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">
                  Listing URL, Society, or WhatsApp Text
                </label>
                <div className="relative flex items-center">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={listingInput}
                    onChange={(e) => setListingInput(e.target.value)}
                    placeholder="Paste 99acres / NoBroker URL or '2BHK Indiranagar 40k'"
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-4">
                <label className="block font-mono-num text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">
                  Workplace / Daily Commute
                </label>
                <div className="relative flex items-center">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={workplace}
                    onChange={(e) => setWorkplace(e.target.value)}
                    placeholder="e.g. Bagmane Tech Park"
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>{loading ? "Auditing…" : "Audit Flat"}</span>
                </button>
              </div>
            </div>

            {/* Advanced overrides toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num text-[11px] text-slate-500 mr-1">
                  TRY LIVE PRESETS:
                </span>
                {(CITY_PRESETS[city] || CITY_PRESETS.Bengaluru).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handlePreset(p)}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 font-mono-num text-[11px] text-slate-700 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1 font-mono-num text-[11px] text-slate-600 hover:text-slate-900"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Fine-tune ₹ / Broker Text</span>
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {showAdvanced && (
              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    Ad Rent (₹/mo)
                  </label>
                  <input
                    type="number"
                    value={rentStr}
                    onChange={(e) => setRentStr(e.target.value)}
                    placeholder="42000"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    Maintenance (₹)
                  </label>
                  <input
                    type="number"
                    value={maintStr}
                    onChange={(e) => setMaintStr(e.target.value)}
                    placeholder="0 if hidden"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    Deposit (₹)
                  </label>
                  <input
                    type="number"
                    value={depStr}
                    onChange={(e) => setDepStr(e.target.value)}
                    placeholder="250000"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    Claimed Commute (min)
                  </label>
                  <input
                    type="number"
                    value={claimedMetroStr}
                    onChange={(e) => setClaimedMetroStr(e.target.value)}
                    placeholder="5"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono-num"
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    Paste Broker Description / WhatsApp Pitch (Optional Scam Scan)
                  </label>
                  <textarea
                    rows={2}
                    value={extraText}
                    onChange={(e) => setExtraText(e.target.value)}
                    placeholder="e.g. Transfer ₹5,000 token advance for gate pass, NRI owner shifting urgently..."
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs"
                  />
                </div>
              </div>
            )}
          </form>

          {error && (
            <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}
        </section>

        {/* Loading Skeleton */}
        {loading && !report && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-4 w-40 bg-slate-200 rounded" />
                <div className="h-6 w-72 bg-slate-200 rounded" />
              </div>
              <div className="w-16 h-16 rounded-full bg-slate-200" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="h-16 bg-slate-100 rounded-lg" />
              <div className="h-16 bg-slate-100 rounded-lg" />
              <div className="h-16 bg-slate-100 rounded-lg" />
              <div className="h-16 bg-slate-100 rounded-lg" />
            </div>
          </section>
        )}

        {/* Main Scorecard */}
        {report && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Header Row */}
            <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded border font-mono-num text-[11px] font-semibold ${
                      report.riskTier === "LOW RISK"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : report.riskTier === "MODERATE RISK"
                        ? "bg-amber-50 border-amber-200 text-amber-700"
                        : "bg-rose-50 border-rose-200 text-rose-700"
                    }`}
                  >
                    {report.riskTier} · {report.portalSource.toUpperCase()}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    {report.commute.sourceMode === "LIVE_OSRM" ? "LIVE OSRM + " : ""}
                    {report.telemetry.sourceMode === "LIVE_OPEN_METEO_OSM"
                      ? "LIVE AQI / ELEVATION / OSM"
                      : "HYBRID ESTIMATE"}
                  </span>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {report.propertyTitle}
                </h1>
                <p className="text-sm text-slate-600 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {report.locality} · {report.bhkLabel} · {report.city}
                  </span>
                </p>
              </div>

              {/* Circular Score Ring + Save */}
              <div className="flex items-center gap-4 shrink-0">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                    <circle
                      className="text-slate-200"
                      cx="32"
                      cy="32"
                      fill="none"
                      r="27"
                      stroke="currentColor"
                      strokeWidth="5"
                    />
                    <circle
                      className={scoreStrokeColor}
                      cx="32"
                      cy="32"
                      fill="none"
                      r="27"
                      stroke="currentColor"
                      strokeDasharray="169.6"
                      strokeDashoffset={scoreRingOffset}
                      strokeLinecap="round"
                      strokeWidth="5"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono-num text-base font-bold text-slate-900 leading-none">
                      {report.truthScore}
                    </span>
                    <span className="font-mono-num text-[10px] text-slate-500 leading-none mt-0.5">
                      /100
                    </span>
                  </div>
                </div>

                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={handleSaveAudit}
                    disabled={saveState === "saving"}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center gap-1.5"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        saveState === "saved" ? "fill-emerald-600 text-emerald-600" : ""
                      }`}
                    />
                    <span>{saveState === "saved" ? "Saved" : "Save Flat"}</span>
                  </button>
                ) : (
                  <SignInButton mode="modal">
                    <button
                      type="button"
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </SignInButton>
                )}
              </div>
            </div>

            {/* Sub-score micro bar */}
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500">Commute Honesty: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.subScores.commuteHonesty}/100
                </span>
              </div>
              <div>
                <span className="text-slate-500">Env Safety: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.subScores.environmentalSafety}/100
                </span>
              </div>
              <div>
                <span className="text-slate-500">Price Clarity: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.subScores.priceTransparency}/100
                </span>
              </div>
              <div>
                <span className="text-slate-500">Society Health: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.subScores.societyHealth}/100
                </span>
              </div>
            </div>

            {/* Section A: Commute Reality Check */}
            <div className="p-6 border-b border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span>Section A · Commute Reality Check</span>
                </h2>
                {report.commute.slowdownMultiplier && report.commute.slowdownMultiplier >= 1.5 && (
                  <span className="font-mono-num text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    {report.commute.slowdownMultiplier}x SLOWER THAN CLAIMED
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <span className="text-xs text-slate-600">Listing / Ad Claim</span>
                  <span
                    className={`font-mono-num text-sm font-semibold ${
                      report.commute.claimedMinutes
                        ? "text-rose-600 line-through"
                        : "text-slate-500"
                    }`}
                  >
                    {report.commute.claimedText}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-900 bg-white flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-900">
                    Actual 9 AM Peak ({report.commute.distanceKm} km)
                  </span>
                  <span className="font-mono-num text-sm font-bold text-slate-900">
                    {report.commute.peakMinutes} min{" "}
                    <span className="text-xs font-normal text-slate-500">
                      (off-peak {report.commute.offPeakMinutes}m)
                    </span>
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-xs text-slate-700">
                  {report.commute.routeSummary}
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono-num text-[11px] text-slate-600">
                  Chokepoint: {report.commute.chokepointWarning}
                </span>
              </div>
            </div>

            {/* Section B: Hyperlocal Telemetry Strip */}
            <div className="p-6 border-b border-slate-200">
              <h2 className="font-semibold text-sm text-slate-900 flex items-center gap-2 mb-3">
                <Wind className="w-4 h-4 text-slate-500" />
                <span>Section B · Live Environmental & Civic Telemetry</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    LIVE US AQI
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        report.telemetry.aqi === null
                          ? "bg-slate-300"
                          : report.telemetry.aqi <= 80
                          ? "bg-emerald-500"
                          : report.telemetry.aqi <= 150
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      }`}
                    />
                    <span>
                      {report.telemetry.aqi ?? "N/A"} · {report.telemetry.aqiCategory}
                    </span>
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 mt-1">
                    PM2.5: {report.telemetry.pm25 ?? "—"} µg/m³
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    FLOOD / ELEVATION
                  </div>
                  <div
                    className={`font-mono-num text-sm font-semibold ${
                      report.telemetry.floodRisk === "Low"
                        ? "text-emerald-700"
                        : report.telemetry.floodRisk === "Moderate"
                        ? "text-amber-700"
                        : "text-rose-700"
                    }`}
                  >
                    {report.telemetry.floodRisk} ·{" "}
                    {report.telemetry.elevationMeters !== null
                      ? `${report.telemetry.elevationMeters}m ASL`
                      : "N/A"}
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 mt-1">
                    Terrain delta:{" "}
                    {report.telemetry.elevationDeltaMeters !== null
                      ? `${report.telemetry.elevationDeltaMeters > 0 ? "+" : ""}${report.telemetry.elevationDeltaMeters}m`
                      : "—"}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    NEARBY TRANSIT
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-slate-900 flex items-center gap-1">
                    <TrainFront className="w-3.5 h-3.5 text-slate-500" />
                    <span>{report.telemetry.nearbyMetroCount} stations</span>
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 mt-1 truncate">
                    {report.telemetry.nearestMetroName
                      ? `${report.telemetry.nearestMetroName} (${report.telemetry.nearestMetroKm} km)`
                      : "Check bus / auto feed"}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    CIVIC RADIUS (2.5 KM)
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-slate-900">
                    {report.telemetry.nearbyHospitalCount} hosp ·{" "}
                    {report.telemetry.nearbySchoolCount} sch
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 mt-1">
                    Verified via Overpass
                  </div>
                </div>
              </div>
            </div>

            {/* Section C: Broker Clickbait & Photo Forensics */}
            <div className="p-6 border-b border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>Section C · Broker Clickbait & Photo Forensics</span>
                </h2>
                <span className="font-mono-num text-[11px] text-slate-500">
                  {report.flags.length} FLAG(S) DETECTED
                </span>
              </div>

              {report.flags.length === 0 ? (
                <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>No text scam patterns or severe pricing discrepancies detected.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                  {report.flags.map((flag) => (
                    <div
                      key={flag.id}
                      className="p-3.5 bg-white flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{flag.title}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{flag.detail}</div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded border font-mono-num text-[10px] font-semibold ${
                          flag.severity === "high"
                            ? "bg-rose-50 border-rose-200 text-rose-700"
                            : "bg-amber-50 border-amber-200 text-amber-700"
                        }`}
                      >
                        {flag.category.replace("_", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Photo Forensics Dropzone */}
              <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-slate-600" />
                      <span>Listing Photo Forensics (Perceptual dHash & Compression Check)</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Drop broker photos from WhatsApp/portals to detect recycled duplicates, screenshot crops, or wide-angle stretch.
                    </p>
                  </div>
                  <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-900 inline-flex items-center gap-1.5">
                    {photoBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Analyze Photos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handlePhotos(e.target.files)}
                    />
                  </label>
                </div>

                {photos.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {photos.map((p) => (
                      <div
                        key={p.id}
                        className="p-2.5 bg-white border border-slate-200 rounded-lg flex gap-2.5 items-start"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.previewUrl}
                          alt={p.fileName}
                          className="w-14 h-14 object-cover rounded border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="font-mono-num text-[11px] font-semibold text-slate-900 truncate">
                            {p.fileName}
                          </div>
                          {p.flags.map((pf, idx) => (
                            <div
                              key={idx}
                              className={`text-[11px] leading-tight ${
                                pf.severity === "high"
                                  ? "text-rose-700 font-medium"
                                  : pf.severity === "medium"
                                  ? "text-amber-700"
                                  : "text-emerald-700"
                              }`}
                            >
                              • <strong>{pf.label}:</strong> {pf.detail}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Section D: Society Hazard & Deposit History */}
            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-slate-500" />
                  <span>Section D · Society Mold, Tanker & Deposit History</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab("vault")}
                  className="font-mono-num text-[11px] text-emerald-700 hover:underline"
                >
                  Open Renters Vault →
                </button>
              </div>

              {report.societyHistory ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                        MOLD / SEEPAGE
                      </div>
                      <div className="font-mono-num text-sm font-semibold text-slate-900">
                        {report.societyHistory.moldReports} report(s) · Pest:{" "}
                        {report.societyHistory.pestSeverity}
                      </div>
                    </div>
                    <div
                      className={`p-3.5 rounded-lg border ${
                        report.societyHistory.waterTankerMonthsPerYear >= 3
                          ? "border-rose-200 bg-rose-50"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="font-mono-num text-[10px] text-slate-600 uppercase mb-1">
                        WATER TANKER MONTHS
                      </div>
                      <div className="font-mono-num text-sm font-semibold text-slate-900">
                        {report.societyHistory.waterTankerMonthsPerYear} mo/yr (
                        {report.societyHistory.waterTankerWindow})
                      </div>
                    </div>
                    <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50">
                      <div className="font-mono-num text-[10px] text-emerald-800 uppercase mb-1">
                        AVG DEPOSIT RETURN
                      </div>
                      <div className="font-mono-num text-sm font-semibold text-emerald-900">
                        {report.societyHistory.avgDepositReturnPct}% in{" "}
                        {report.societyHistory.avgDepositReturnDays}d
                      </div>
                    </div>
                  </div>
                  {report.societyHistory.recentNotes[0] && (
                    <div className="p-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-700">
                      <span className="font-mono-num text-[10px] text-slate-400 uppercase mr-2">
                        [{report.societyHistory.dataOrigin}]
                      </span>
                      “{report.societyHistory.recentNotes[0].comment}” —{" "}
                      <span className="text-slate-500">
                        {report.societyHistory.recentNotes[0].authorTag}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    No prior tenant reports logged for this exact building yet. Lived here before?
                    Add an anonymous mold/deposit check to warn future renters.
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab("vault")}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium shrink-0"
                  >
                    Log First Report
                  </button>
                </div>
              )}

              {/* Official State RERA Verification Links */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] text-slate-500 uppercase">
                  OFFICIAL RERA VERIFICATION ({report.city}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {(CITY_RERA_PORTALS[report.city] || []).map((rera) => (
                    <a
                      key={rera.authority}
                      href={rera.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={rera.tip}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 font-mono-num text-[11px] text-slate-700"
                    >
                      <span>{rera.authority}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* RIGHT STICKY PANEL */}
      {report && (
        <aside className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          {/* Interactive Map Card */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-sm text-slate-900">
                  Neighborhood Telemetry Map
                </h2>
                <p className="font-mono-num text-[10px] text-slate-500 uppercase">
                  PROPERTY · WORKPLACE ROUTE · OVERPASS TRANSIT
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFloodOverlay((v) => !v)}
                className={`px-2.5 py-1 rounded border font-mono-num text-[11px] transition-colors ${
                  showFloodOverlay
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                Flood Basin: {showFloodOverlay ? "ON" : "OFF"}
              </button>
            </div>
            <NeighborhoodMap report={report} showFloodOverlay={showFloodOverlay} />
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
              <span className="truncate">{report.telemetry.floodReason}</span>
            </div>
          </section>

          {/* True Monthly Cost Breakdown */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-sm text-slate-900">True Monthly Cost</h2>
              <span className="font-mono-num text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                +{report.monthlyCost.hiddenInflationPct}% ABOVE AD
              </span>
            </div>
            <div className="divide-y divide-slate-100 px-5 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Advertised Base Rent</span>
                <span className="font-mono-num font-medium text-slate-900">
                  ₹{report.monthlyCost.advertisedRent.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Society Maintenance</span>
                <span className="font-mono-num font-medium text-rose-600">
                  + ₹{report.monthlyCost.hiddenMaintenance.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Amortized Brokerage (/11 mo)</span>
                <span className="font-mono-num font-medium text-slate-900">
                  ₹{report.monthlyCost.amortizedBrokerage.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Peak Commute Cost (22d/mo)</span>
                <span className="font-mono-num font-medium text-slate-900">
                  ₹{report.monthlyCost.peakCommuteMonthly.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Water Tanker Surcharge (Avg)</span>
                <span className="font-mono-num font-medium text-slate-900">
                  ₹{report.monthlyCost.waterTankerMonthlyAvg.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">
                  Deposit Opportunity Cost (₹
                  {(report.monthlyCost.depositAmount / 100000).toFixed(1)}L @ 7%)
                </span>
                <span className="font-mono-num font-medium text-slate-900">
                  ₹{report.monthlyCost.depositOpportunityCost.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
            <div className="p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-mono-num text-[10px] text-slate-500 uppercase">
                  TOTAL TRUE MONTHLY COST
                </div>
                <div className="text-xs text-slate-500">
                  vs. ₹{report.monthlyCost.advertisedRent.toLocaleString("en-IN")} advertised
                </div>
              </div>
              <div className="font-mono-num text-xl font-bold text-slate-900">
                ₹{report.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")} / mo
              </div>
            </div>
          </section>

          {/* Viral CTA + Lease cross-link */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowReceiptModal(true)}
              className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <ReceiptText className="w-4 h-4" />
              <span>Export Viral Truth Receipt</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab("bulk")}
                className="py-2 px-3 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Compare 5+ Flats</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab("lease")}
                className="py-2 px-3 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Scan Lease Traps</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {showReceiptModal && report && (
        <TruthReceiptModal report={report} onClose={() => setShowReceiptModal(false)} />
      )}
    </div>
  );
}
