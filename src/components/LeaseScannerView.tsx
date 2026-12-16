"use client";

import { useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, FileWarning, Loader2, Scale } from "lucide-react";
import type { LeaseAnalysisResult } from "@/lib/types";

const SAMPLE_PREDATORY_LEASE = `1. Tenant shall pay ₹40,000 monthly rent and ₹2,40,000 security deposit. Token advance of ₹25,000 is non-refundable if Tenant cancels.
2. Lock-in period is 11 months. If Tenant vacates before 11 months, Landlord shall forfeit the entire security deposit plus remaining months rent.
3. One month rent shall be automatically deducted for painting and deep cleaning at move-out regardless of condition.
4. Annual rent escalation of 10% will apply upon renewal.
5. All repairs including seepage, concealed plumbing, geyser and electrical faults shall be borne by Tenant.
6. Landlord retains duplicate key and right to enter at any time for inspection. Deposit shall be refunded within 45 days after deducting dues.`;

export default function LeaseScannerView() {
  const [text, setText] = useState(SAMPLE_PREDATORY_LEASE);
  const [rentInput, setRentInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LeaseAnalysisResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const monthlyRent = rentInput ? Number(rentInput) : undefined;
      const res = await fetch("/api/lease-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          monthlyRent: monthlyRent && Number.isFinite(monthlyRent) && monthlyRent >= 3000 ? monthlyRent : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Scan failed");
        return;
      }
      setResult(data.analysis);
    } catch {
      setError("Network error scanning agreement.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyClause = async (id: string, clause: string) => {
    try {
      await navigator.clipboard.writeText(clause);
    } catch {
      // Fallback for restricted clipboard permissions
      const ta = document.createElement("textarea");
      ta.value = clause;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2400);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Lease & Broker Chat Trap Scanner
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Paste your draft Indian 11-month agreement or WhatsApp terms to catch deposit-theft clauses and generate counter-clauses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setText(SAMPLE_PREDATORY_LEASE)}
            className="shrink-0 px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono-num text-[11px] text-slate-700"
          >
            Load Sample Draft
          </button>
        </div>

        <form onSubmit={handleScan} className="space-y-3">
          <div>
            <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
              Optional Monthly Rent (₹) — scales deposit &amp; painting exposure
            </label>
            <input
              type="number"
              min={3000}
              value={rentInput}
              onChange={(e) => setRentInput(e.target.value)}
              placeholder="Auto-detected from draft text, or enter ₹ e.g. 32000"
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono-num text-slate-900"
            />
          </div>
          <textarea
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste rental agreement clauses or broker WhatsApp messages here..."
            className="w-full p-3.5 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-slate-900 leading-relaxed"
          />
          {error && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scale className="w-4 h-4" />}
            <span>{loading ? "Scanning Clauses…" : "Scan for Predatory Traps"}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-6 space-y-4">
        {!result ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
            <FileWarning className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="font-semibold text-slate-900">Ready to Audit Your Draft</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click “Scan for Predatory Traps” to test the sample agreement or paste your own landlord draft. You will get ₹ financial risk estimates and copy-paste counter-clauses.
            </p>
          </div>
        ) : (
          <>
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <span
                    className={`px-2 py-0.5 rounded border font-mono-num text-[11px] font-semibold ${
                      result.verdict === "FAIR AGREEMENT"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : result.verdict === "NEEDS NEGOTIATION"
                        ? "bg-amber-50 border-amber-200 text-amber-700"
                        : "bg-rose-50 border-rose-200 text-rose-700"
                    }`}
                  >
                    {result.verdict}
                  </span>
                  <h2 className="font-display text-lg font-bold text-slate-900 mt-1.5">
                    Lease Risk Score: {result.riskScore}/100
                  </h2>
                </div>
                <div className="text-right">
                  <div className="font-mono-num text-[10px] text-slate-500 uppercase">
                    EST. DEPOSIT / EXIT EXPOSURE
                  </div>
                  <div className="font-mono-num text-xl font-bold text-rose-600">
                    ₹{result.totalEstimatedExposureInr.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-600">{result.summary}</p>
            </section>

            {result.traps.map((trap) => (
              <section
                key={trap.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        trap.severity === "high" ? "text-rose-600" : "text-amber-600"
                      }`}
                    />
                    <div>
                      <h3 className="font-semibold text-sm text-slate-900">{trap.clauseTitle}</h3>
                      <p className="font-mono-num text-[11px] text-slate-500 mt-0.5">
                        Matched: “{trap.matchedExcerpt}”
                      </p>
                    </div>
                  </div>
                  {trap.estimatedFinancialRiskInr > 0 && (
                    <span className="shrink-0 font-mono-num text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                      ~₹{trap.estimatedFinancialRiskInr.toLocaleString("en-IN")} risk
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-700">{trap.whyDangerous}</p>

                <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num text-[10px] font-bold text-emerald-800 uppercase">
                      RECOMMENDED FAIR COUNTER-CLAUSE
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyClause(trap.id, trap.fairCounterClause)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-emerald-200 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50"
                    >
                      {copiedId === trap.id ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Clause</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-emerald-950 leading-relaxed">
                    {trap.fairCounterClause}
                  </p>
                </div>
              </section>
            ))}

            {result.safeSignals.length > 0 && (
              <section className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1.5">
                <div className="font-mono-num text-[11px] font-bold text-emerald-800 uppercase">
                  VERIFIED SAFE PROTECTIONS PRESENT
                </div>
                {result.safeSignals.map((sig) => (
                  <div key={sig} className="text-xs text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{sig}</span>
                  </div>
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
