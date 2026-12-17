"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useAuth, SignInButton } from "@clerk/nextjs";
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Droplets,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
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
  listingInput: string;
  onChangeListingInput: (val: string) => void;
  workplace: string;
  onChangeWorkplace: (val: string) => void;
  shortlistCount: number;
  onRunAudit: (payload: {
    listingInput: string;
    workplace: string;
    city: CityName;
    advertisedRent?: number;
    maintenance?: number;
    maintenanceIncluded?: boolean;
    deposit?: number;
    claimedMetroMinutes?: number;
    listingText?: string;
    overrideLat?: number;
    overrideLng?: number;
  }) => Promise<void>;
  onQueueToBulk: (line: string, workplace: string) => void;
  onNavigateTab: (tab: "vault" | "bulk" | "lease") => void;
}

const CITY_MAP_CENTERS: Record<CityName, { lat: number; lng: number; label: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, label: "Bengaluru Metro Region" },
  Mumbai: { lat: 19.076, lng: 72.8777, label: "Mumbai & MMR Region" },
  "Delhi NCR": { lat: 28.6139, lng: 77.209, label: "Delhi NCR Region" },
  Hyderabad: { lat: 17.385, lng: 78.4867, label: "Hyderabad Metro Region" },
  Pune: { lat: 18.5204, lng: 73.8567, label: "Pune Metro Region" },
};

const CITY_WORKPLACE_HINTS: Record<CityName, string> = {
  Bengaluru: "e.g. Bagmane Tech Park / Ecospace Bellandur",
  Mumbai: "e.g. Bandra Kurla Complex (BKC) / Lower Parel / Andheri",
  "Delhi NCR": "e.g. DLF Cyber City Gurugram / Noida Sector 62",
  Hyderabad: "e.g. Mindspace Madhapur / Financial District",
  Pune: "e.g. Hinjewadi Phase 1 / Kharadi EON IT Park",
};

const POI_BADGE_CLASS: Record<string, string> = {
  railway: "bg-slate-900 text-white",
  metro: "bg-sky-700 text-white",
  bus: "bg-sky-50 text-sky-800 border border-sky-200",
  mall: "bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200",
  shopping_center: "bg-purple-50 text-purple-800 border border-purple-200",
  market: "bg-orange-50 text-orange-800 border border-orange-200",
  supermarket: "bg-amber-50 text-amber-800 border border-amber-200",
  hospital: "bg-rose-50 text-rose-800 border border-rose-200",
  pharmacy: "bg-pink-50 text-pink-800 border border-pink-200",
  school: "bg-violet-50 text-violet-800 border border-violet-200",
  coaching: "bg-slate-100 text-slate-700 border border-slate-300",
  college: "bg-indigo-50 text-indigo-800 border border-indigo-200",
  police: "bg-blue-50 text-blue-800 border border-blue-200",
  park: "bg-emerald-50 text-emerald-800 border border-emerald-200",
};

export default function SingleAuditView({
  city,
  report,
  loading,
  error,
  listingInput,
  onChangeListingInput,
  workplace,
  onChangeWorkplace,
  shortlistCount,
  onRunAudit,
  onQueueToBulk,
  onNavigateTab,
}: SingleAuditViewProps) {
  const { isSignedIn } = useAuth();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [rentStr, setRentStr] = useState("");
  const [maintStr, setMaintStr] = useState("");
  const [maintIncluded, setMaintIncluded] = useState(false);
  const [depStr, setDepStr] = useState("");
  const [claimedMetroStr, setClaimedMetroStr] = useState("");
  const [extraText, setExtraText] = useState("");

  const [showFloodOverlay, setShowFloodOverlay] = useState(false);
  const [refinePinMode, setRefinePinMode] = useState(false);
  const [openPoiGroup, setOpenPoiGroup] = useState<string | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [photos, setPhotos] = useState<PhotoForensicReport[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [checkedVisitIds, setCheckedVisitIds] = useState<Record<string, boolean>>({});
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingInput.trim()) return;
    setSaveState("idle");
    await onRunAudit({
      listingInput,
      workplace,
      city,
      advertisedRent: rentStr ? Number(rentStr) : undefined,
      maintenance: maintIncluded ? 0 : maintStr ? Number(maintStr) : undefined,
      maintenanceIncluded: maintIncluded || undefined,
      deposit: depStr ? Number(depStr) : undefined,
      claimedMetroMinutes: claimedMetroStr ? Number(claimedMetroStr) : undefined,
      listingText: extraText || undefined,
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

  const handleAuditListingPhotos = async (urls: string[]) => {
    setPhotoBusy(true);
    try {
      const existingHashes = photos.map((p) => ({ fileName: p.fileName, dHash: p.dHash }));
      const next: PhotoForensicReport[] = [];
      for (let i = 0; i < Math.min(urls.length, 6); i++) {
        try {
          const r = await fetch(`/api/photo-proxy?url=${encodeURIComponent(urls[i])}`);
          if (!r.ok) continue;
          const blob = await r.blob();
          const ext = blob.type.split("/")[1] || "jpg";
          const file = new File([blob], `listing-photo-${i + 1}.${ext}`, { type: blob.type });
          const res = await analyzeListingPhoto(file, [
            ...existingHashes,
            ...next.map((n) => ({ fileName: n.fileName, dHash: n.dHash })),
          ]);
          next.push(res);
        } catch {
          // Skip unfetchable single image
        }
      }
      if (next.length > 0) {
        setPhotos((prev) => [...next, ...prev].slice(0, 8));
      }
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
    !report || report.riskTier === "INSUFFICIENT DATA"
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
                    onChange={(e) => onChangeListingInput(e.target.value)}
                    placeholder={`Paste NoBroker / 99acres / MagicBricks URL or type flat details in ${city}…`}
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
                    onChange={(e) => onChangeWorkplace(e.target.value)}
                    placeholder={CITY_WORKPLACE_HINTS[city]}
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

            {/* Advanced overrides + quick carry toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="font-mono-num text-[11px] text-slate-500">
                City target: <span className="font-semibold text-slate-800">{city}</span> · Auto-fetches stations, amenities, AQI & flood terrain
              </div>

              <div className="flex items-center gap-3">
                {(listingInput.trim() || shortlistCount > 0) && (
                  <button
                    type="button"
                    onClick={() => onQueueToBulk(listingInput, workplace)}
                    className="inline-flex items-center gap-1 font-mono-num text-[11px] text-emerald-700 hover:underline font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Compare 5+ ({shortlistCount > 0 ? shortlistCount : "Add"})</span>
                  </button>
                )}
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
                    placeholder="e.g. 25000"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    Maintenance (₹)
                  </label>
                  <input
                    type="number"
                    disabled={maintIncluded}
                    value={maintIncluded ? "0" : maintStr}
                    onChange={(e) => setMaintStr(e.target.value)}
                    placeholder="0 if omitted"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono-num disabled:bg-slate-100 disabled:text-slate-400"
                  />
                  <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={maintIncluded}
                      onChange={(e) => {
                        setMaintIncluded(e.target.checked);
                        if (e.target.checked) setMaintStr("0");
                      }}
                      className="rounded border-slate-300"
                    />
                    <span>Included in rent</span>
                  </label>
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

        {/* Clean Empty State before any Audit is submitted */}
        {!loading && !report && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2 font-mono-num text-[11px] text-emerald-700 uppercase font-semibold">
              <Sparkles className="w-4 h-4" />
              <span>Ready to Audit in {city}</span>
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              Paste a property link or locality to reveal hidden costs & neighborhood reality
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Even if your listing omits commute, maintenance, or nearby facilities, FlatLens automatically resolves the exact suburb coordinates in{" "}
              <strong>{city}</strong>, fetches nearby railway/metro stations, bus stops, hospitals, schools, supermarkets, parks with walk/auto times, live Open-Meteo AQI, and monsoon flood elevation.
            </p>
          </section>
        )}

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
                    className={`px-2 py-0.5 rounded border font-mono-num text-[11px] font-semibold ${report.riskTier === "INSUFFICIENT DATA"
                      ? "bg-slate-100 border-slate-300 text-slate-700"
                      : report.riskTier === "LOW RISK"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : report.riskTier === "MODERATE RISK"
                          ? "bg-amber-50 border-amber-200 text-amber-700"
                          : "bg-rose-50 border-rose-200 text-rose-700"
                      }`}
                  >
                    {report.riskTier} · {report.portalSource.toUpperCase()}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    {report.commute.sourceMode === "LIVE_GOOGLE_MAPS"
                      ? "GOOGLE ROUTES + "
                      : report.commute.sourceMode === "LIVE_OSRM"
                      ? "LIVE OSRM + "
                      : ""}
                    {report.telemetry.sourceMode === "LIVE_GOOGLE_MAPS"
                      ? "LIVE GOOGLE PLACES / AQI / ELEVATION"
                      : report.telemetry.sourceMode === "LIVE_OPEN_METEO_OSM"
                      ? "LIVE AQI / ELEVATION / OSM"
                      : "HYBRID ESTIMATE"}
                  </span>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {report.propertyTitle}
                </h1>
                <p className="text-sm text-slate-600 flex flex-wrap items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {report.locality} · {report.bhkLabel}
                    {report.areaSqFt ? ` (${report.areaSqFt} sq.ft.)` : ""} · {report.city}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] border ${
                      report.locationConfidence === "EXACT_BUILDING_GPS"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : report.locationConfidence === "STREET_LANDMARK_MATCH"
                        ? "bg-sky-50 border-sky-200 text-sky-700"
                        : "bg-amber-50 border-amber-200 text-amber-700"
                    }`}
                  >
                    {report.locationConfidence === "EXACT_BUILDING_GPS"
                      ? "PIN: BUILDING GPS"
                      : report.locationConfidence === "STREET_LANDMARK_MATCH"
                      ? "PIN: STREET MATCH"
                      : report.locationConfidence === "WEB_SEARCH_REFINED"
                      ? "PIN: WEB REFINED"
                      : report.locationConfidence === "UNVERIFIED_LOCATION"
                      ? "PIN: UNVERIFIED"
                      : "PIN: AREA APPROX"}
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
                      {report.riskTier === "INSUFFICIENT DATA" ? "—" : report.truthScore}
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
                      className={`w-3.5 h-3.5 ${saveState === "saved" ? "fill-emerald-600 text-emerald-600" : ""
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
                  {report.subScores.commuteHonesty !== null
                    ? `${report.subScores.commuteHonesty}/100`
                    : "Unrated"}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Env Safety: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.locationResolved === false
                    ? "Unrated"
                    : `${report.subScores.environmentalSafety}/100`}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Price Clarity: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.subScores.priceTransparency !== null
                    ? `${report.subScores.priceTransparency}/100`
                    : "Unrated"}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Society Health: </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {report.subScores.societyHealth !== null
                    ? `${report.subScores.societyHealth}/100`
                    : "0 Reports"}
                </span>
              </div>
            </div>
            {report.scoreCompleteness && report.scoreCompleteness.verifiedDimensions < 4 && (
              <div className="px-6 py-2 bg-amber-50/60 border-b border-amber-100 text-[11px] font-mono-num text-amber-800">
                Score completeness: {report.scoreCompleteness.verifiedDimensions}/4 verified signals · Missing:{" "}
                {report.scoreCompleteness.unratedDimensions.join(", ")}
              </div>
            )}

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
                      report.commute.claimedMinutes ? "text-rose-600 line-through" : "text-slate-500"
                    }`}
                  >
                    {report.commute.claimedText}
                  </span>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-900 bg-white flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-900">
                    {report.commute.hasWorkplace
                      ? `${report.commute.sourceMode === "LIVE_GOOGLE_MAPS" ? "Live" : "Est."} 9 AM Peak (${report.commute.distanceKm} km)`
                      : "Daily Workplace Commute"}
                  </span>
                  <span className="font-mono-num text-sm font-bold text-slate-900">
                    {report.commute.hasWorkplace ? (
                      <>
                        {report.commute.peakMinutes} min{" "}
                        <span className="text-xs font-normal text-slate-500">
                          (off-peak {report.commute.offPeakMinutes}m)
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-normal text-slate-500">Enter workplace</span>
                    )}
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
                      className={`w-2 h-2 rounded-full ${report.telemetry.aqi === null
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
                    className={`font-mono-num text-sm font-semibold ${report.telemetry.floodRisk === "Low"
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

                <button
                  type="button"
                  onClick={() => setOpenPoiGroup((prev) => (prev === "transit" ? null : "transit"))}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    openPoiGroup === "transit"
                      ? "border-slate-900 bg-slate-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1 flex items-center justify-between">
                    <span>NEARBY TRANSIT</span>
                    <ChevronDown
                      className={`w-3 h-3 text-slate-400 transition-transform ${
                        openPoiGroup === "transit" ? "rotate-180 text-slate-900" : ""
                      }`}
                    />
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-slate-900 flex items-center gap-1">
                    <TrainFront className="w-3.5 h-3.5 text-slate-500" />
                    <span>{report.telemetry.nearbyMetroCount} stations</span>
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400 mt-1 truncate">
                    {report.telemetry.nearestMetroName
                      ? `${report.telemetry.nearestMetroName} (${report.telemetry.nearestMetroKm} km)`
                      : "Click to view transit"}
                  </div>
                </button>

                <div className="p-3 rounded-lg border border-slate-200 bg-white">
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                    CIVIC RADIUS (CLICK TO FILTER)
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {[
                      { key: "school", label: `${report.telemetry.nearbySchoolCount} sch` },
                      { key: "coaching", label: `${report.telemetry.nearbyCoachingCount ?? 0} coach` },
                      { key: "supermarket", label: `${report.telemetry.nearbySupermarketCount ?? 0} supmkt` },
                      { key: "mall", label: `${report.telemetry.nearbyMallCount ?? 0} malls` },
                      { key: "shopping_center", label: `${report.telemetry.nearbyShoppingCenterCount ?? 0} plazas` },
                      { key: "hospital", label: `${report.telemetry.nearbyHospitalCount} hosp` },
                      { key: "police", label: `${report.telemetry.nearbyPoliceCount ?? 0} police` },
                      { key: "park", label: `${report.telemetry.nearbyParkCount ?? 0} park` },
                    ].map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() =>
                          setOpenPoiGroup((prev) => (prev === chip.key ? null : chip.key))
                        }
                        className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] border transition-colors ${
                          openPoiGroup === chip.key
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Clustered Category Dropdowns (replaces cluttered ungrouped wall of cards) */}
              <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                {report.telemetry.nearbyAreas && report.telemetry.nearbyAreas.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono-num text-[10px] text-slate-500 uppercase mr-1">
                      NEARBY AREAS:
                    </span>
                    {report.telemetry.nearbyAreas.map((area) => (
                      <span
                        key={area}
                        className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono-num text-[11px] text-slate-700"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                )}

                {report.telemetry.pois &&
                  report.telemetry.pois.length > 0 &&
                  (() => {
                    const poiGroups = [
                      {
                        id: "transit",
                        title: "Railway & Metro Stations",
                        badge: "RAIL / METRO",
                        badgeClass: "bg-slate-900 text-white",
                        items: report.telemetry.pois.filter(
                          (p) => p.category === "railway" || p.category === "metro"
                        ),
                      },
                      {
                        id: "bus",
                        title: "Bus Stops & Stands",
                        badge: "BUS",
                        badgeClass: POI_BADGE_CLASS.bus,
                        items: report.telemetry.pois.filter((p) => p.category === "bus"),
                      },
                      {
                        id: "school",
                        title: "Schools (Nursery to 10th/12th)",
                        badge: "SCHOOL",
                        badgeClass: POI_BADGE_CLASS.school,
                        items: report.telemetry.pois.filter((p) => p.category === "school"),
                      },
                      {
                        id: "coaching",
                        title: "Coaching & Tuition Classes",
                        badge: "COACHING",
                        badgeClass: POI_BADGE_CLASS.coaching,
                        items: report.telemetry.pois.filter((p) => p.category === "coaching"),
                      },
                      {
                        id: "college",
                        title: "Colleges & Universities",
                        badge: "COLLEGE",
                        badgeClass: POI_BADGE_CLASS.college,
                        items: report.telemetry.pois.filter((p) => p.category === "college"),
                      },
                      {
                        id: "mall",
                        title: "Verified Shopping Malls",
                        badge: "MALL",
                        badgeClass: POI_BADGE_CLASS.mall,
                        items: report.telemetry.pois.filter((p) => p.category === "mall"),
                      },
                      {
                        id: "supermarket",
                        title: "DMart, Reliance & Supermarkets",
                        badge: "SUPERMARKET",
                        badgeClass: POI_BADGE_CLASS.supermarket,
                        items: report.telemetry.pois.filter((p) => p.category === "supermarket"),
                      },
                      {
                        id: "shopping_center",
                        title: "Other Shopping Centers & Plazas",
                        badge: "SHOPPING CENTER",
                        badgeClass: POI_BADGE_CLASS.shopping_center,
                        items: report.telemetry.pois.filter((p) => p.category === "shopping_center"),
                      },
                      {
                        id: "market",
                        title: "Local Markets & Mandis",
                        badge: "MARKET",
                        badgeClass: POI_BADGE_CLASS.market,
                        items: report.telemetry.pois.filter((p) => p.category === "market"),
                      },
                      {
                        id: "hospital",
                        title: "Hospitals & Clinics",
                        badge: "HOSPITAL",
                        badgeClass: POI_BADGE_CLASS.hospital,
                        items: report.telemetry.pois.filter((p) => p.category === "hospital"),
                      },
                      {
                        id: "pharmacy",
                        title: "Pharmacies & Chemists",
                        badge: "PHARMACY",
                        badgeClass: POI_BADGE_CLASS.pharmacy,
                        items: report.telemetry.pois.filter((p) => p.category === "pharmacy"),
                      },
                      {
                        id: "police",
                        title: "Police Stations & Chowkies",
                        badge: "POLICE",
                        badgeClass: POI_BADGE_CLASS.police,
                        items: report.telemetry.pois.filter((p) => p.category === "police"),
                      },
                      {
                        id: "park",
                        title: "Parks & Grounds",
                        badge: "PARK",
                        badgeClass: POI_BADGE_CLASS.park,
                        items: report.telemetry.pois.filter((p) => p.category === "park"),
                      },
                    ].filter((g) => g.items.length > 0);

                    const activeGroup = poiGroups.find((g) => g.id === openPoiGroup) || null;

                    return (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-num text-[10px] text-slate-500 uppercase">
                            NEARBY PLACES BY CATEGORY (SELECT A BOX TO EXPAND)
                          </span>
                          {activeGroup && (
                            <button
                              type="button"
                              onClick={() => setOpenPoiGroup(null)}
                              className="font-mono-num text-[10px] text-slate-600 hover:text-slate-900 underline"
                            >
                              Collapse
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {poiGroups.map((grp) => {
                            const isOpen = openPoiGroup === grp.id;
                            const nearest = grp.items[0];
                            const nearestDist =
                              nearest.distanceMeters < 1000
                                ? `${nearest.distanceMeters} m`
                                : `${(nearest.distanceMeters / 1000).toFixed(1)} km`;
                            const nearestWalk =
                              nearest.walkMinutes ??
                              Math.max(1, Math.round(((nearest.distanceMeters / 1000) / 4.5) * 60));

                            return (
                              <button
                                key={grp.id}
                                type="button"
                                onClick={() => setOpenPoiGroup(isOpen ? null : grp.id)}
                                className={`px-3 py-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                                  isOpen
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-900"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold truncate">{grp.title}</span>
                                    <span
                                      className={`px-1.5 py-0.2 rounded font-mono-num text-[10px] font-bold ${
                                        isOpen
                                          ? "bg-white/20 text-white"
                                          : "bg-white border border-slate-200 text-slate-700"
                                      }`}
                                    >
                                      {grp.items.length}
                                    </span>
                                  </div>
                                  <div
                                    className={`font-mono-num text-[10px] truncate mt-0.5 ${
                                      isOpen ? "text-slate-300" : "text-slate-500"
                                    }`}
                                  >
                                    Nearest: {nearest.name} · {nearestDist} ({nearestWalk}m walk)
                                  </div>
                                </div>
                                {isOpen ? (
                                  <ChevronUp className="w-4 h-4 shrink-0 text-white" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {activeGroup && (
                          <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
                            <div className="px-3.5 py-2 bg-slate-50 flex items-center justify-between">
                              <span className="font-mono-num text-[11px] font-semibold text-slate-800 uppercase">
                                {activeGroup.title} ({activeGroup.items.length})
                              </span>
                              <span className="font-mono-num text-[10px] text-slate-500">
                                Click any place to verify on Google Maps
                              </span>
                            </div>
                            {activeGroup.items.map((poi) => {
                              const distText =
                                poi.distanceMeters < 1000
                                  ? `${poi.distanceMeters} m`
                                  : `${(poi.distanceMeters / 1000).toFixed(1)} km`;
                              const walkMin =
                                poi.walkMinutes ??
                                Math.max(1, Math.round(((poi.distanceMeters / 1000) / 4.5) * 60));
                              const autoMin =
                                poi.autoMinutes ??
                                Math.max(2, Math.round(((poi.distanceMeters / 1000) / 18) * 60) + 1);
                              const gUrl =
                                poi.googleMapsUrl ||
                                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                  poi.name
                                )}%20${poi.lat.toFixed(5)},${poi.lng.toFixed(5)}`;
                              return (
                                <a
                                  key={poi.id}
                                  href={gUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3.5 py-2.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 group"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-medium text-slate-900 truncate flex items-center gap-1.5">
                                      <span className="truncate">{poi.name}</span>
                                      <ExternalLink className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 shrink-0" />
                                    </div>
                                    <div className="font-mono-num text-[10px] text-slate-500">
                                      {distText} · {walkMin}m walk · {autoMin}m auto
                                      {poi.subType ? ` · ${poi.subType}` : ""}
                                    </div>
                                  </div>
                                  <span
                                    className={`shrink-0 px-1.5 py-0.5 rounded font-mono-num text-[9px] font-semibold uppercase ${
                                      POI_BADGE_CLASS[poi.category] || "bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {poi.category.replace("_", " ")}
                                  </span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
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
                        className={`shrink-0 px-2 py-0.5 rounded border font-mono-num text-[10px] font-semibold ${flag.severity === "high"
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
                      {report.imageUrls && report.imageUrls.length > 0
                        ? `Found ${report.imageUrls.length} listing photo(s) from this URL — scan directly or drop WhatsApp/portal photos.`
                        : "Drop broker photos from WhatsApp/portals to detect recycled duplicates, screenshot crops, or wide-angle stretch."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {report.imageUrls && report.imageUrls.length > 0 && (
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => handleAuditListingPhotos(report.imageUrls!)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-xs font-medium text-white inline-flex items-center gap-1.5"
                      >
                        {photoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                        <span>Scan URL Photos ({report.imageUrls.length})</span>
                      </button>
                    )}
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-900 inline-flex items-center gap-1.5">
                      {photoBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Upload Photos</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handlePhotos(e.target.files)}
                      />
                    </label>
                  </div>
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
                              className={`text-[11px] leading-tight ${pf.severity === "high"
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
                      className={`p-3.5 rounded-lg border ${report.societyHistory.waterTankerMonthsPerYear >= 3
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
                <div className="space-y-3">
                  <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                      <strong>Unrated Building (0 verified tenant reports):</strong> No prior reports exist for this exact complex. We do not assign another building’s mold or deposit issues here.
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab("vault")}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium shrink-0"
                    >
                      Lived Here? Log Inspection (30s)
                    </button>
                  </div>

                  {report.telemetry.dampnessRisk && (
                    <div
                      className={`p-3.5 rounded-lg border text-xs ${
                        report.telemetry.dampnessRisk === "High"
                          ? "border-rose-200 bg-rose-50/80 text-rose-900"
                          : report.telemetry.dampnessRisk === "Moderate"
                          ? "border-amber-200 bg-amber-50/70 text-amber-900"
                          : "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                      }`}
                    >
                      <div className="font-mono-num text-[10px] font-semibold uppercase mb-1">
                        LIVE MOLD / DAMPNESS SUSCEPTIBILITY: {report.telemetry.dampnessRisk}
                        {report.telemetry.relativeHumidityPct !== null && report.telemetry.relativeHumidityPct !== undefined
                          ? ` (${report.telemetry.relativeHumidityPct}% HUMIDITY)`
                          : ""}
                      </div>
                      <p>{report.telemetry.dampnessReason}</p>
                    </div>
                  )}

                  {report.nearbyAreaHazards && (
                    <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/60 text-xs text-amber-950 space-y-1">
                      <div className="font-mono-num text-[10px] font-semibold uppercase text-amber-800">
                        NEARBY AREA VAULT SIGNALS ({report.nearbyAreaHazards.trackedBuildings} BUILDING(S) IN {report.nearbyAreaHazards.areaName})
                      </div>
                      {report.nearbyAreaHazards.topWarnings.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5">
                          {report.nearbyAreaHazards.topWarnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          Nearby tracked buildings average {report.nearbyAreaHazards.avgDepositReturnPct}% deposit return and {report.nearbyAreaHazards.avgTankerMonths} tanker mo/yr.
                        </p>
                      )}
                    </div>
                  )}

                  {report.localityAdvisory && (
                    <div className="p-3 rounded-lg border border-sky-200 bg-sky-50/70 text-xs text-sky-900">
                      <span className="font-mono-num text-[10px] uppercase font-semibold mr-2">
                        [AREA CONTEXT · NOT BUILDING-SPECIFIC]
                      </span>
                      {report.localityAdvisory.note}
                    </div>
                  )}
                </div>
              )}

              {/* Interactive 5-Min Pre-Token Flat Inspection Checklist + WhatsApp Verification Copy */}
              {(() => {
                const visitItems = [
                  {
                    id: "mold-walls",
                    label: "Check wardrobe backs, bathroom false ceilings, window sills & exterior walls for dampness/fresh paint cover-ups",
                  },
                  {
                    id: "pests-drains",
                    label: "Inspect under kitchen sink, behind fridge & bathroom traps for cockroach/termite signs or foul drain odor",
                  },
                  {
                    id: "water-supply",
                    label: "Test shower/flush water pressure & confirm municipal (BMC/BBMP) vs. tanker water hours and monthly surcharge",
                  },
                  {
                    id: "deposit-terms",
                    label: "Get exact maintenance inclusion, painting deduction cap & notice-period terms on WhatsApp before paying token",
                  },
                  ...(report.telemetry.floodRisk !== "Low"
                    ? [
                        {
                          id: "flood-drain",
                          label: `Check stilt/ground parking watermarks & street storm drains (${report.telemetry.floodRisk} terrain flood risk)`,
                        },
                      ]
                    : []),
                ];
                const checkedCount = visitItems.filter((item) => checkedVisitIds[item.id]).length;
                const whatsappMsg = [
                  `Hi, I am interested in the ${report.bhkLabel} at ${report.propertyTitle} (${report.locality}). Before paying any token advance, please confirm in writing:`,
                  `1. Exact monthly rent & whether society maintenance is included.`,
                  `2. Any history of monsoon wall seepage/leakage or pest issues.`,
                  `3. Municipal water supply timing & whether summer tanker charges apply.`,
                  `4. Security deposit refund timeline & painting/wear-and-tear terms (no blanket 1-month deduction).`,
                ].join("\n");

                return (
                  <div className="mt-4 p-4 rounded-lg border border-slate-200 bg-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono-num text-[10px] font-semibold text-slate-600 uppercase">
                          PRE-TOKEN 5-MIN PHYSICAL / VIDEO-TOUR CHECKLIST ({checkedCount}/{visitItems.length} VERIFIED)
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Protect your security deposit — verify hidden mold, pests &amp; water terms before transferring token money.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(whatsappMsg);
                            setCopiedWhatsApp(true);
                            window.setTimeout(() => setCopiedWhatsApp(false), 2500);
                          } catch {
                            // Ignore clipboard fallback
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium inline-flex items-center gap-1.5 shrink-0"
                      >
                        {copiedWhatsApp ? <Check className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                        <span>{copiedWhatsApp ? "Copied for WhatsApp!" : "Copy Owner Check (WhatsApp)"}</span>
                        {!copiedWhatsApp && <Copy className="w-3 h-3 opacity-80" />}
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {visitItems.map((item) => {
                        const checked = Boolean(checkedVisitIds[item.id]);
                        return (
                          <label
                            key={item.id}
                            className={`flex items-start gap-2.5 p-2 rounded border text-xs cursor-pointer transition-colors ${
                              checked
                                ? "bg-emerald-50/70 border-emerald-200 text-emerald-950"
                                : "bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100/70"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setCheckedVisitIds((prev) => ({ ...prev, [item.id]: e.target.checked }))
                              }
                              className="mt-0.5 rounded border-slate-300 text-emerald-600"
                            />
                            <span className={checked ? "line-through opacity-80" : ""}>{item.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Official State RERA Registry Links */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] text-slate-500 uppercase">
                  OFFICIAL RERA REGISTRY LINKS ({report.city}):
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

      {/* RIGHT STICKY PANEL — ALWAYS VISIBLE SO CITY MAP SWITCHING WORKS IMMEDIATELY */}
      <aside className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
        {/* Interactive Map Card */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-sm text-slate-900">
                Neighborhood Telemetry Map
              </h2>
              <p className="font-mono-num text-[10px] text-slate-500 uppercase">
                {report
                  ? "PROPERTY · WORKPLACE ROUTE · ARCGIS / OSM TRANSIT"
                  : `${city.toUpperCase()} · LIVE CITY MAP`}
              </p>
            </div>
            {report && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRefinePinMode((v) => !v)}
                  className={`px-2.5 py-1 rounded border font-mono-num text-[11px] transition-colors ${
                    refinePinMode
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {refinePinMode ? "Click Map to Snap Pin…" : "Adjust Pin"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowFloodOverlay((v) => !v)}
                  className={`px-2.5 py-1 rounded border font-mono-num text-[11px] transition-colors ${
                    showFloodOverlay
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Flood: {showFloodOverlay ? "ON" : "OFF"}
                </button>
              </div>
            )}
          </div>
          <NeighborhoodMap
            report={report}
            cityCenter={CITY_MAP_CENTERS[city]}
            showFloodOverlay={showFloodOverlay}
            allowPinClick={refinePinMode}
            activePoiFilter={openPoiGroup}
            onRelocatePin={async (lat, lng) => {
              setRefinePinMode(false);
              await onRunAudit({
                listingInput: listingInput.trim() || report?.originalUrl || report?.propertyTitle || city,
                workplace,
                city,
                advertisedRent: rentStr ? Number(rentStr) : report?.monthlyCost.advertisedRent || undefined,
                maintenance: maintIncluded ? 0 : maintStr ? Number(maintStr) : undefined,
                maintenanceIncluded: maintIncluded || report?.monthlyCost.maintenanceStatus === "included",
                deposit: depStr ? Number(depStr) : report?.monthlyCost.depositAmount || undefined,
                overrideLat: lat,
                overrideLng: lng,
              });
            }}
          />
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span className="truncate">
              {refinePinMode
                ? "Click the exact building/road on the map above to re-sync stations, walk times & flood data."
                : report
                ? report.telemetry.floodReason
                : `Centered on ${CITY_MAP_CENTERS[city].label}. Audit any listing to auto-pin nearby stations & amenities.`}
            </span>
            {report && (
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${report.propertyPoint.lat},${report.propertyPoint.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono-num text-[11px] font-medium text-emerald-700 hover:underline"
                >
                  <span>Verify Pin in Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {report.workplacePoint && (
                  <>
                    <span className="text-slate-300">|</span>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${report.propertyPoint.lat},${report.propertyPoint.lng}&destination=${report.workplacePoint.lat},${report.workplacePoint.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono-num text-[11px] font-medium text-slate-700 hover:underline"
                    >
                      <span>Route</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* True Monthly Cost Breakdown */}
        {report && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-sm text-slate-900">Verified Monthly Budget</h2>
                {report.monthlyCost.rentPerSqFt !== null && (
                  <div className="font-mono-num text-[11px] text-slate-500">
                    ₹{report.monthlyCost.rentPerSqFt}/sq.ft. ({report.monthlyCost.areaSqFt} sq.ft.)
                  </div>
                )}
              </div>
              {report.monthlyCost.hiddenInflationPct > 0 ? (
                <span className="font-mono-num text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                  +{report.monthlyCost.hiddenInflationPct}% ABOVE AD
                </span>
              ) : (
                <span className="font-mono-num text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  ZERO FAKE DEFAULTS
                </span>
              )}
            </div>
            <div className="divide-y divide-slate-100 px-5 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Advertised Base Rent</span>
                {report.monthlyCost.rentStatus === "NOT_PROVIDED" ? (
                  <span className="font-mono-num text-xs text-amber-700">Not stated (enter above)</span>
                ) : (
                  <span className="font-mono-num font-medium text-slate-900">
                    ₹{report.monthlyCost.advertisedRent.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">
                  Society Maintenance{" "}
                  {report.monthlyCost.maintenanceStatus === "included"
                    ? "(Included)"
                    : report.monthlyCost.maintenanceStatus === "explicit"
                    ? "(Stated)"
                    : "(Unstated)"}
                </span>
                {report.monthlyCost.maintenanceStatus === "included" ? (
                  <span className="font-mono-num font-medium text-emerald-700">
                    Included (₹0)
                  </span>
                ) : report.monthlyCost.hiddenMaintenance > 0 ? (
                  <span className="font-mono-num font-medium text-rose-600">
                    + ₹{report.monthlyCost.hiddenMaintenance.toLocaleString("en-IN")}
                  </span>
                ) : (
                  <span className="font-mono-num text-xs text-slate-500">
                    Not stated
                    {report.monthlyCost.estimatedExtraMaintenanceHint > 0
                      ? ` (~₹${report.monthlyCost.estimatedExtraMaintenanceHint.toLocaleString("en-IN")} if extra)`
                      : ""}
                  </span>
                )}
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Amortized Brokerage (/11 mo)</span>
                {report.monthlyCost.brokerageStatus === "NOT_PROVIDED" ? (
                  <span className="font-mono-num text-xs text-slate-500">Not stated</span>
                ) : (
                  <span className="font-mono-num font-medium text-slate-900">
                    ₹{report.monthlyCost.amortizedBrokerage.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Peak Commute Cost (22d/mo)</span>
                {report.monthlyCost.commuteStatus === "NOT_PROVIDED" ? (
                  <span className="font-mono-num text-xs text-slate-500">No workplace entered</span>
                ) : (
                  <span className="font-mono-num font-medium text-slate-900">
                    ₹{report.monthlyCost.peakCommuteMonthly.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Building Tanker History</span>
                {report.monthlyCost.tankerStatus === "NOT_PROVIDED" ? (
                  <span className="font-mono-num text-xs text-slate-500">₹0 (no tanker logs)</span>
                ) : (
                  <span className="font-mono-num font-medium text-rose-600">
                    + ₹{report.monthlyCost.waterTankerMonthlyAvg.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span
                  className="text-slate-600 cursor-help"
                  title="Non-cash capital cost: locked security deposit earning 7% p.a. opportunity cost rather than staying invested."
                >
                  {report.monthlyCost.depositStatus === "NOT_PROVIDED"
                    ? "Deposit Opportunity Cost"
                    : `Deposit Capital Cost (₹${(
                        report.monthlyCost.depositAmount / 100000
                      ).toFixed(1)}L @ 7% non-cash)`}
                </span>
                {report.monthlyCost.depositStatus === "NOT_PROVIDED" ? (
                  <span className="font-mono-num text-xs text-slate-500">Deposit not stated</span>
                ) : (
                  <span className="font-mono-num font-medium text-slate-900">
                    ₹{report.monthlyCost.depositOpportunityCost.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
            </div>
            <div className="p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-mono-num text-[10px] text-slate-500 uppercase">
                  TOTAL VERIFIED MONTHLY OUTLAY
                </div>
                <div className="text-xs text-slate-500">
                  {report.monthlyCost.advertisedRent > 0
                    ? `Commit: ₹${report.monthlyCost.verifiedMonthlyCommit.toLocaleString("en-IN")} vs. ₹${report.monthlyCost.advertisedRent.toLocaleString("en-IN")} ad`
                    : "Enter rent/deposit above for full ₹ sum"}
                </div>
              </div>
              <div className="font-mono-num text-xl font-bold text-slate-900">
                {report.monthlyCost.totalTrueMonthly > 0
                  ? `₹${report.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")} / mo`
                  : "—"}
              </div>
            </div>
          </section>
        )}

        {/* Viral CTA + Lease cross-link */}
        {report && (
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
                onClick={() =>
                  onQueueToBulk(
                    listingInput.trim() || report.originalUrl || report.propertyTitle,
                    workplace
                  )
                }
                className="py-2 px-3 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Compare Flats (2–12){shortlistCount > 0 ? ` (${shortlistCount})` : ""}
                </span>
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
        )}
      </aside>

      {showReceiptModal && report && (
        <TruthReceiptModal report={report} onClose={() => setShowReceiptModal(false)} />
      )}
    </div>
  );
}
