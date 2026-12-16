"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth, SignInButton } from "@clerk/nextjs";
import {
  Camera,
  Droplets,
  Flag,
  Loader2,
  PlusCircle,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { CityName, SocietyHazardRecord } from "@/lib/types";

interface RentersVaultViewProps {
  city: CityName;
  prefill?: { societyName: string; locality: string; city: CityName } | null;
}

export default function RentersVaultView({ city, prefill }: RentersVaultViewProps) {
  const { isSignedIn } = useAuth();
  const [filterCity, setFilterCity] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [societies, setSocieties] = useState<SocietyHazardRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Submission state
  const [societyName, setSocietyName] = useState(prefill?.societyName || "");
  const [locality, setLocality] = useState(prefill?.locality || "");
  const [formCity, setFormCity] = useState<CityName>(prefill?.city || city);
  const [recordType, setRecordType] = useState<
    "ex_tenant_review" | "move_in_inspection" | "move_out_inspection"
  >("move_in_inspection");
  const [moldIssue, setMoldIssue] = useState(false);
  const [pestIssue, setPestIssue] = useState(false);
  const [electricalIssue, setElectricalIssue] = useState(false);
  const [plumbingIssue, setPlumbingIssue] = useState(false);
  const [tankerMonths, setTankerMonths] = useState(0);
  const [depositReturnedPct, setDepositReturnedPct] = useState(100);
  const [deductionReason, setDeductionReason] = useState("No Deduction");
  const [proofAttested, setProofAttested] = useState(false);
  const [noiseLevel, setNoiseLevel] =
    useState<SocietyHazardRecord["noiseLevel"]>("Moderate");
  const [comment, setComment] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [flagNotice, setFlagNotice] = useState<string | null>(null);

  const fetchVaultData = useCallback(async (cityFilter: string, qText: string) => {
    const params = new URLSearchParams();
    if (cityFilter !== "All") params.set("city", cityFilter);
    if (qText.trim()) params.set("q", qText.trim());
    const res = await fetch(`/api/vault?${params.toString()}`);
    const data = await res.json();
    return (data.societies || []) as SocietyHazardRecord[];
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      fetchVaultData(filterCity, query)
        .then((rows) => {
          if (active) setSocieties(rows);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 240);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filterCity, query, fetchVaultData]);

  const handleEvidenceUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingPhoto(true);
    setSubmitMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/vault/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitMessage(data.error || "Could not upload evidence image.");
        return;
      }
      if (data.url) {
        setEvidenceUrls((prev) => [...prev, data.url].slice(0, 3));
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      const res = await fetch("/api/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          societyName,
          locality,
          city: formCity,
          recordType,
          moldIssue,
          pestIssue,
          electricalIssue,
          plumbingIssue,
          tankerMonths,
          depositReturnedPct,
          deductionReason,
          proofAttested,
          noiseLevel,
          comment,
          evidenceUrls,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitMessage(data.error || "Could not submit report.");
        return;
      }
      const redactedMsg =
        Array.isArray(data.redactedItems) && data.redactedItems.length > 0
          ? ` (Auto-redacted: ${data.redactedItems.join(", ")})`
          : "";
      setSubmitMessage(`Anonymous verified report added to Renters Vault.${redactedMsg}`);
      setSocietyName("");
      setLocality("");
      setComment("");
      setEvidenceUrls([]);
      const rows = await fetchVaultData(filterCity, query);
      setSocieties(rows);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFlagNote = async (reportId: string) => {
    const res = await fetch("/api/vault/flag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportId,
        reason: "User requested moderation review",
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFlagNotice("Report flagged for moderation review.");
    } else {
      setFlagNotice(data.error || "Could not flag report.");
    }
    setTimeout(() => setFlagNotice(null), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Searchable Vault */}
      <div className="lg:col-span-7 space-y-4">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Renters Vault · Society Mold, Water & Deposit Ledger
              </h1>
              <p className="text-sm text-slate-600">
                Anonymous ex-tenant intelligence across {societies.length} tracked societies. Personal names & phones are automatically redacted.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search society or locality (e.g. Prestige, Powai, Hinjewadi)…"
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <select
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="All">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Delhi NCR">Delhi NCR</option>
              <option value="Hyderabad">Hyderabad</option>
              <option value="Pune">Pune</option>
            </select>
          </div>

          {flagNotice && (
            <div className="p-2.5 rounded bg-slate-900 text-white text-xs">{flagNotice}</div>
          )}
        </section>

        {loading ? (
          <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
            Loading society ledger…
          </div>
        ) : societies.length === 0 ? (
          <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
            No matching societies yet—be the first to log one on the right!
          </div>
        ) : (
          <div className="space-y-3">
            {societies.map((s) => (
              <article
                key={s.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-bold text-base text-slate-900">
                        {s.societyName}
                      </h2>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono-num text-[10px] text-slate-600">
                        {s.city}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {s.locality} · {s.reportCount} report(s) · {s.dataOrigin}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded border font-mono-num text-xs font-semibold ${
                      s.avgDepositReturnPct >= 85
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-amber-50 border-amber-200 text-amber-700"
                    }`}
                  >
                    Deposit Return: {s.avgDepositReturnPct}%
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <div className="font-mono-num text-[10px] text-slate-500">MOLD / SEEPAGE</div>
                    <div className="font-mono-num font-semibold text-slate-900">
                      {s.moldReports} report(s)
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <div className="font-mono-num text-[10px] text-slate-500">PEST RISK</div>
                    <div className="font-mono-num font-semibold text-slate-900">
                      {s.pestSeverity}
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <div className="font-mono-num text-[10px] text-slate-500">WATER TANKERS</div>
                    <div className="font-mono-num font-semibold text-slate-900">
                      {s.waterTankerMonthsPerYear} mo/yr
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <div className="font-mono-num text-[10px] text-slate-500">NOISE</div>
                    <div className="font-mono-num font-semibold text-slate-900 truncate">
                      {s.noiseLevel}
                    </div>
                  </div>
                </div>

                {s.recentNotes[0] && (
                  <div className="border-t border-slate-100 pt-2.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono-num text-[10px] text-slate-700">
                        {s.recentNotes[0].recordType === "move_in_inspection"
                          ? "MOVE-IN LOG"
                          : s.recentNotes[0].recordType === "move_out_inspection"
                          ? "MOVE-OUT LOG"
                          : "EX-TENANT"}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 font-mono-num text-[10px] text-emerald-800">
                        {s.recentNotes[0].verificationTier || "Account Verified"}
                      </span>
                      {s.recentNotes[0].deductionReason &&
                        s.recentNotes[0].deductionReason !== "Unspecified" && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 font-mono-num text-[10px] text-amber-800">
                            Deduction: {s.recentNotes[0].deductionReason}
                          </span>
                        )}
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-slate-700">
                        “{s.recentNotes[0].comment}” —{" "}
                        <span className="text-slate-400">{s.recentNotes[0].authorTag}</span>
                      </p>
                      {isSignedIn && (
                        <button
                          type="button"
                          onClick={() => handleFlagNote(s.recentNotes[0].id)}
                          title="Flag inaccurate or abusive note"
                          className="shrink-0 text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {s.recentNotes[0].evidenceUrls &&
                      s.recentNotes[0].evidenceUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {s.recentNotes[0].evidenceUrls.map((url) => (
                            <a
                              key={url}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block w-16 h-16 rounded border border-slate-200 overflow-hidden"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt="Tenant hazard evidence"
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Right: Submit Anonymous Verified Report */}
      <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 lg:sticky lg:top-20">
        <div className="flex items-center gap-2">
          <Droplets className="w-4 h-4 text-emerald-600" />
          <h2 className="font-semibold text-sm text-slate-900">
            Log Anonymous Society Hazard & Deposit Report
          </h2>
        </div>

        <p className="text-xs text-slate-600">
          Your public note stays anonymous and auto-redacts personal names/phones, while Clerk verification prevents broker spam.
        </p>

        {!isSignedIn ? (
          <div className="p-5 rounded-lg bg-slate-50 border border-slate-200 text-center space-y-3">
            <ShieldCheck className="w-7 h-7 text-emerald-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-900">
              Sign in to Contribute Verified Tenant Intel
            </div>
            <p className="text-xs text-slate-500">
              Prevents fake landlord/broker spam while keeping your identity hidden on public society cards.
            </p>
            <SignInButton mode="modal">
              <button
                type="button"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium"
              >
                Sign In with Clerk
              </button>
            </SignInButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2">
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  Society / Apartment Name
                </label>
                <input
                  type="text"
                  required
                  value={societyName}
                  onChange={(e) => setSocietyName(e.target.value)}
                  placeholder="e.g. Prestige Lakeside Habitat"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm"
                />
              </div>
              <div>
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  Locality
                </label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Varthur"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm"
                />
              </div>
              <div>
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  City
                </label>
                <select
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value as CityName)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm bg-white"
                >
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Delhi NCR">Delhi NCR</option>
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Pune">Pune</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  Log Type
                </label>
                <select
                  value={recordType}
                  onChange={(e) =>
                    setRecordType(
                      e.target.value as
                        | "ex_tenant_review"
                        | "move_in_inspection"
                        | "move_out_inspection"
                    )
                  }
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm bg-white"
                >
                  <option value="move_in_inspection">Move-In Inspection Log</option>
                  <option value="move_out_inspection">Move-Out Exit Log</option>
                  <option value="ex_tenant_review">Ex-Tenant Review</option>
                </select>
              </div>
              <div>
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  Deposit Deduction Reason
                </label>
                <select
                  value={deductionReason}
                  onChange={(e) => setDeductionReason(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm bg-white"
                >
                  <option value="No Deduction">No Deduction</option>
                  <option value="Painting">Painting</option>
                  <option value="Deep Cleaning">Deep Cleaning</option>
                  <option value="Damages">Repair / Damages</option>
                  <option value="Unfair Withholding">Unfair Withholding</option>
                  <option value="Still Active Stay">Still Active Stay</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={moldIssue}
                  onChange={(e) => setMoldIssue(e.target.checked)}
                />
                <span>Mold / Seepage</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pestIssue}
                  onChange={(e) => setPestIssue(e.target.checked)}
                />
                <span>Pests / Termites</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={plumbingIssue}
                  onChange={(e) => setPlumbingIssue(e.target.checked)}
                />
                <span>Plumbing / Leakage</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={electricalIssue}
                  onChange={(e) => setElectricalIssue(e.target.checked)}
                />
                <span>Electrical / Earthing</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  Water Tanker Months/Yr
                </label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={tankerMonths}
                  onChange={(e) => setTankerMonths(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                  Deposit Returned (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={depositReturnedPct}
                  onChange={(e) => setDepositReturnedPct(Number(e.target.value))}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                Noise Level
              </label>
              <select
                value={noiseLevel}
                onChange={(e) =>
                  setNoiseLevel(e.target.value as SocietyHazardRecord["noiseLevel"])
                }
                className="w-full px-3 py-1.5 border border-slate-200 rounded text-sm bg-white"
              >
                <option value="Quiet">Quiet</option>
                <option value="Moderate">Moderate</option>
                <option value="High (Traffic/Construction)">
                  High (Traffic / Construction)
                </option>
              </select>
            </div>

            <div>
              <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                Honest Experience Note
              </label>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Describe seepage walls, tanker frequency, or deposit deductions (avoid naming individuals)..."
                className="w-full px-3 py-2 border border-slate-200 rounded text-xs"
              />
            </div>

            {/* Evidence Photo Upload to Supabase Storage */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-dashed border-slate-300 bg-slate-50">
              <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-slate-500" />
                <span>Attach Timestamped Photo (EXIF/GPS auto-stripped)</span>
              </div>
              <label className="cursor-pointer px-2.5 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-medium text-slate-800">
                {uploadingPhoto ? "Uploading…" : "Upload"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleEvidenceUpload(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={proofAttested}
                onChange={(e) => setProofAttested(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I lived in or physically inspected this building and can back this log with dated room photos or rent receipts.
              </span>
            </label>

            {evidenceUrls.length > 0 && (
              <div className="flex gap-2">
                {evidenceUrls.map((url) => (
                  <div
                    key={url}
                    className="w-12 h-12 rounded border border-slate-200 overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Uploaded evidence" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}

            {submitMessage && (
              <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                {submitMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PlusCircle className="w-4 h-4" />
              )}
              <span>Publish Anonymous Report</span>
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
