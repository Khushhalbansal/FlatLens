"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Show, SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { Bookmark, ChevronDown, MapPin, Trash2, X } from "lucide-react";
import type { AuditReport, CityName } from "@/lib/types";
import BulkCompareView from "./BulkCompareView";
import ExtensionView from "./ExtensionView";
import LeaseScannerView from "./LeaseScannerView";
import RentersVaultView from "./RentersVaultView";
import SingleAuditView from "./SingleAuditView";

type ModeTab = "single" | "bulk" | "lease" | "vault" | "extension";

const CITIES: CityName[] = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Pune"];

interface SavedItem {
  id: string;
  savedAt: string;
  report: AuditReport;
}

function FlatLensWorkspaceInner() {
  const searchParams = useSearchParams();
  const { isSignedIn } = useAuth();

  const initialQuery = searchParams.get("q")?.trim() || "";
  const initialWorkplace = searchParams.get("workplace")?.trim() || "";
  const initialCity = (searchParams.get("city") as CityName) || "Bengaluru";
  const [city, setCity] = useState<CityName>(
    CITIES.includes(initialCity) ? initialCity : "Bengaluru"
  );
  const [activeTab, setActiveTab] = useState<ModeTab>("single");
  const [cityMenuOpen, setCityMenuOpen] = useState(false);

  const [report, setReport] = useState<AuditReport | null>(null);
  const [loading, setLoading] = useState(() => Boolean(initialQuery));
  const [error, setError] = useState<string | null>(null);

  // Shared Single-Audit -> Bulk-Compare shortlist state (no useEffect sync needed)
  const [singleListingInput, setSingleListingInput] = useState(initialQuery);
  const [shortlistLines, setShortlistLines] = useState<string[]>([]);
  const [bulkRawText, setBulkRawText] = useState("");
  const [sharedWorkplace, setSharedWorkplace] = useState(initialWorkplace);

  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);

  const enqueueShortlist = useCallback(
    (rawLine: string, workplaceText?: string) => {
      const cleaned = rawLine.trim();
      if (workplaceText?.trim()) {
        setSharedWorkplace(workplaceText.trim());
      }
      if (!cleaned) return;
      setShortlistLines((prev) => {
        if (prev.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
          return prev;
        }
        return [...prev, cleaned].slice(-12);
      });
      setBulkRawText((prev) => {
        const lines = prev
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.some((l) => l.toLowerCase() === cleaned.toLowerCase())) {
          return prev;
        }
        return [...lines, cleaned].slice(-12).join("\n");
      });
    },
    []
  );

  const runAudit = useCallback(
    async (payload: {
      listingInput: string;
      workplace: string;
      city: CityName;
      advertisedRent?: number;
      maintenance?: number;
      maintenanceIncluded?: boolean;
      deposit?: number;
      claimedMetroMinutes?: number;
      listingText?: string;
    }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Audit failed");
          return;
        }
        setReport(data.report);
        if (data.report?.city && CITIES.includes(data.report.city)) {
          setCity(data.report.city);
        }
        // Format a rich single line carrying user's numeric/text overrides into Bulk Compare
        const extraBits = [
          payload.advertisedRent ? `₹${payload.advertisedRent}` : "",
          payload.maintenanceIncluded
            ? "maintenance included"
            : payload.maintenance && payload.maintenance > 0
            ? `+ ${payload.maintenance} maint`
            : "",
          payload.deposit ? `${payload.deposit} dep` : "",
          payload.claimedMetroMinutes ? `${payload.claimedMetroMinutes} min metro` : "",
          payload.listingText ? payload.listingText : "",
        ]
          .filter(Boolean)
          .join(" ");
        const carriedLine = extraBits
          ? `${payload.listingInput.trim()} ${extraBits}`
          : payload.listingInput.trim();
        enqueueShortlist(carriedLine, payload.workplace);
      } catch {
        setError("Network error running Truth Audit.");
      } finally {
        setLoading(false);
      }
    },
    [enqueueShortlist]
  );

  // Only auto-run on mount when explicitly opened via ?q=... from Extension or Bookmarklet
  useEffect(() => {
    const q = searchParams.get("q")?.trim();
    if (!q) return;

    let active = true;
    const w = searchParams.get("workplace")?.trim() || "";
    const c = (searchParams.get("city") as CityName) || "Bengaluru";
    const resolvedCity = CITIES.includes(c) ? c : "Bengaluru";

    fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingInput: q,
        workplace: w,
        city: resolvedCity,
      }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (ok && data.report) {
          setReport(data.report);
          setCity(data.report.city);
          enqueueShortlist(q, w);
        } else {
          setError(data.error || "Audit failed");
        }
      })
      .catch(() => {
        if (active) setError("Network error running Truth Audit.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSavedDrawer = async () => {
    setSavedDrawerOpen(true);
    if (!isSignedIn) {
      setSavedItems([]);
      return;
    }
    const res = await fetch("/api/saved");
    if (res.ok) {
      const data = await res.json();
      setSavedItems(data.saved || []);
    }
  };

  const handleDeleteSaved = async (id: string) => {
    await fetch(`/api/saved?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setSavedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const navTabs: Array<{ id: ModeTab; label: string }> = [
    { id: "single", label: "Single Audit" },
    { id: "bulk", label: "Bulk Compare (5+)" },
    { id: "lease", label: "Lease Trap Scanner" },
    { id: "vault", label: "Renters Vault" },
    { id: "extension", label: "Bookmarklet & Extension" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 w-full z-40 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand + City Selector */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("single")}
              className="flex items-center gap-2 text-left whitespace-nowrap"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white shrink-0">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <rect height="18" rx="2" strokeOpacity="0.4" width="18" x="3" y="3" />
                  <circle cx="12" cy="12" r="5" />
                  <path d="M12 3v4M12 17v4M3 12h4M17 12h4" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <span className="font-display text-lg font-bold text-slate-900 tracking-tight block leading-none">
                  FlatLens
                </span>
                <span className="font-mono-num text-[9px] text-slate-500 uppercase tracking-wider whitespace-nowrap">
                  TRUTH LAYER
                </span>
              </div>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setCityMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-mono-num text-xs text-slate-900"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                <span>{city}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {cityMenuOpen && (
                <div className="absolute left-0 mt-1.5 w-44 rounded-lg bg-white border border-slate-200 py-1 z-50 shadow-sm">
                  {CITIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCity(c);
                        setCityMenuOpen(false);
                        setError(null);
                        if (report && report.city !== c) {
                          setReport(null);
                        }
                      }}
                      className={`w-full text-left px-3 py-1.5 font-mono-num text-xs hover:bg-slate-50 ${
                        c === city ? "text-emerald-700 font-semibold bg-emerald-50/50" : "text-slate-700"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Center: Mode Tabs (Desktop) */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-5 h-full">
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-full flex items-center border-b-2 font-mono-num text-xs whitespace-nowrap transition-colors ${
                    active
                      ? "border-emerald-600 text-emerald-700 font-semibold"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Saved + Clerk Auth */}
          <div className="flex items-center gap-2 shrink-0">
            <Suspense fallback={<div className="w-20 h-8 bg-slate-100 rounded-lg" />}>
              <Show when="signed-in">
                <button
                  type="button"
                  onClick={openSavedDrawer}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-mono-num text-xs text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Saved</span>
                </button>
                <UserButton />
              </Show>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-mono-num text-xs text-slate-800 whitespace-nowrap"
                  >
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button
                    type="button"
                    className="hidden sm:inline-flex px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 font-mono-num text-xs text-white whitespace-nowrap"
                  >
                    Get Free Account
                  </button>
                </SignUpButton>
              </Show>
            </Suspense>
          </div>
        </div>

        {/* Mobile Mode Tabs */}
        <div className="lg:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 px-3 py-1 rounded-md font-mono-num text-xs border ${
                activeTab === tab.id
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "single" && (
          <SingleAuditView
            city={city}
            report={report}
            loading={loading}
            error={error}
            listingInput={singleListingInput}
            onChangeListingInput={setSingleListingInput}
            workplace={sharedWorkplace}
            onChangeWorkplace={setSharedWorkplace}
            shortlistCount={shortlistLines.length}
            onRunAudit={runAudit}
            onQueueToBulk={(line, wp) => {
              enqueueShortlist(line, wp);
              setActiveTab("bulk");
            }}
            onNavigateTab={(t) => setActiveTab(t)}
          />
        )}

        {activeTab === "bulk" && (
          <BulkCompareView
            city={city}
            rawText={bulkRawText}
            onChangeRawText={setBulkRawText}
            carriedCount={shortlistLines.length}
            workplace={sharedWorkplace}
            onChangeWorkplace={setSharedWorkplace}
            onClearShortlist={() => {
              setShortlistLines([]);
              setBulkRawText("");
            }}
            onInspectReport={(selected) => {
              setReport(selected);
              setCity(selected.city);
              setSingleListingInput(selected.originalUrl || selected.propertyTitle);
              setActiveTab("single");
            }}
          />
        )}

        {activeTab === "lease" && <LeaseScannerView />}
        {activeTab === "vault" && <RentersVaultView city={city} />}
        {activeTab === "extension" && <ExtensionView />}
      </main>

      {/* Saved Audits Slide-Over Drawer */}
      {savedDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex justify-end">
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 p-5 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display font-bold text-base text-slate-900">
                Saved Flat Audits
              </h2>
              <button
                type="button"
                onClick={() => setSavedDrawerOpen(false)}
                className="p-1 rounded hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {savedItems.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  No saved flats yet. Click “Save Flat” on any audited property to bookmark it here.
                </p>
              ) : (
                savedItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-300 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReport(item.report);
                          setCity(item.report.city);
                          setSingleListingInput(
                            item.report.originalUrl || item.report.propertyTitle
                          );
                          setActiveTab("single");
                          setSavedDrawerOpen(false);
                        }}
                        className="text-left font-semibold text-sm text-slate-900 hover:underline"
                      >
                        {item.report.propertyTitle}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(item.id)}
                        className="text-slate-400 hover:text-rose-600 p-0.5"
                        aria-label="Remove saved flat"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-mono-num text-xs text-slate-600">
                      Score: {item.report.truthScore}/100 · True Cost: ₹
                      {item.report.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FlatLensApp() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center font-mono-num text-xs text-slate-500">
          Initializing FlatLens…
        </div>
      }
    >
      <FlatLensWorkspaceInner />
    </Suspense>
  );
}
