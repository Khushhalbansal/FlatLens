"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Briefcase,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Layers,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

const PROD_HOST = "https://flatlens-one.vercel.app";

export default function ExtensionView() {
  const [workplace, setWorkplace] = useState("");
  const [copied, setCopied] = useState(false);
  const bookmarkLinkRef = useRef<HTMLAnchorElement | null>(null);

  const bookmarkletHref = useMemo(() => {
    const wp = workplace.trim() ? `&workplace=${encodeURIComponent(workplace.trim())}` : "";
    const code = `(()=>{const t=document.title||location.hostname;const h=location.href;const b=(document.body&&document.body.innerText||'').slice(0,8000);const m=b.match(/(?:rent|deposit|security|maint(?:enance)?)\\s*[:|\\-\\n\\s]*(?:₹|rs\\.?)\\s*\\d[\\d,.]*\\s*(?:k|lac|lakh|l)?|\\b\\d{3,4}\\s*(?:sq\\.?\\s*ft\\.?|sqft)\\b|\\b[1-5]\\s*bhk\\b|maint(?:enance)?\\s*(?:included|inclusive)/gi)||[];const a=b.match(/(?:address|landmarks?)\\s*[:|\\-\\n]+\\s*([^\\n]{5,90})/i);const q=/google\\.[^/]+\\/maps/i.test(h)?h:(h+' '+t+' '+(a?a[1]:'')+' '+m.slice(0,6).join(' ')).slice(0,440);window.open('${PROD_HOST}/?q='+encodeURIComponent(q)+'${wp}','_blank','noopener');})();`;
    return `javascript:${code}`;
  }, [workplace]);

  useEffect(() => {
    if (bookmarkLinkRef.current) {
      bookmarkLinkRef.current.setAttribute("href", bookmarkletHref);
    }
  }, [bookmarkletHref]);

  const handleCopyBookmarklet = async () => {
    await navigator.clipboard.writeText(bookmarkletHref);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-6">
        {/* Option 1: 0-Setup Bookmarklet */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Bookmark className="w-5 h-5" />
              </div>
              <div>
                <span className="font-mono-num text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  ZERO INSTALL · $0 · ANY BROWSER
                </span>
                <h1 className="font-display text-xl font-bold text-slate-900 mt-1">
                  1-Click FlatLens Bookmarklet
                </h1>
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            Skip Chrome Web Store fees and Developer Mode completely. Drag the{" "}
            <strong>Audit on FlatLens</strong> button below onto your browser’s{" "}
            <strong>Bookmarks Bar</strong> (press <code className="font-mono-num text-xs bg-slate-100 px-1 py-0.5 rounded">Ctrl+Shift+B</code> to show it). Whenever you’re viewing a flat on{" "}
            <strong>99acres, MagicBricks, NoBroker, or Housing.com</strong>, click that bookmark to run a full Truth Audit in one click.
          </p>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <div>
              <label className="block font-mono-num text-[10px] text-slate-500 uppercase mb-1">
                Bake Your Workplace Commute Into the Bookmarklet
              </label>
              <div className="relative flex items-center">
                <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={workplace}
                  onChange={(e) => setWorkplace(e.target.value)}
                  placeholder="Optional: e.g. BKC Mumbai / Bagmane Tech Park / Cyber City"
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                ref={bookmarkLinkRef}
                onClick={(e) => e.preventDefault()}
                draggable
                title="Drag me to your Bookmarks Bar!"
                className="cursor-grab active:cursor-grabbing px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 select-none"
              >
                <Bookmark className="w-4 h-4 text-emerald-400" />
                <span>Audit on FlatLens (Drag to Bookmarks Bar)</span>
              </a>

              <button
                type="button"
                onClick={handleCopyBookmarklet}
                className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied Bookmarklet URL</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Manual URL</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Tip: If dragging doesn’t work on mobile or locked browsers, click{" "}
              <strong>Copy Manual URL</strong> → create any bookmark → edit its URL and paste.
            </p>
          </div>
        </section>

        {/* Option 2: Full Chrome / Edge Extension */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <span className="font-mono-num text-[10px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                  MANIFEST V3 · EDGE ADD-ONS ($0) OR UNPACKED
                </span>
                <h2 className="font-display text-lg font-bold text-slate-900 mt-1">
                  Companion Extension Bundle (.zip)
                </h2>
              </div>
            </div>

            <a
              href="/api/extension-download"
              download="flatlens-chrome-extension.zip"
              className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Extension (.zip)</span>
            </a>
          </div>

          <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside">
            <li>
              Download & unzip <code className="font-mono-num bg-slate-100 px-1 py-0.5 rounded">flatlens-chrome-extension.zip</code>.
            </li>
            <li>
              For <strong>Chrome / Brave</strong>: open <code className="font-mono-num bg-slate-100 px-1 py-0.5 rounded">chrome://extensions</code> → toggle <strong>Developer mode</strong> → <strong>Load unpacked</strong>.
            </li>
            <li>
              For <strong>Free Public Store Hosting</strong>: upload the exact same <code className="font-mono-num bg-slate-100 px-1 py-0.5 rounded">.zip</code> to <strong>Microsoft Edge Add-ons</strong> (\$0 developer registration).
            </li>
          </ol>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <Layers className="w-4 h-4 text-slate-700 mb-1.5" />
              <div className="text-xs font-semibold text-slate-900">1-Click Shortlist Push</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Reads listing text & URL directly from the portal DOM.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <ShieldAlert className="w-4 h-4 text-rose-600 mb-1.5" />
              <div className="text-xs font-semibold text-slate-900">Inline Bait Scanner</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Flags “token advance” & “5 min metro” claims before you call brokers.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <Sparkles className="w-4 h-4 text-emerald-600 mb-1.5" />
              <div className="text-xs font-semibold text-slate-900">Zero Server Tracking</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Runs only when you click on supported property portals.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Right: Interactive Simulated Portal Preview */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-20">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="font-mono-num text-xs text-slate-500">
            PORTAL AUDIT PREVIEW
          </span>
          <span className="font-mono-num text-[10px] text-emerald-700 font-semibold">
            99ACRES / NOBROKER
          </span>
        </div>

        <div className="p-5 relative min-h-[300px] bg-slate-100/60 flex flex-col justify-between">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
            <div className="font-mono-num text-[10px] text-slate-400">PORTAL LISTING CARD</div>
            <div className="font-semibold text-sm text-slate-900">
              Spacious 2 BHK Apartment in Prestige Shantiniketan, Whitefield
            </div>
            <div className="font-mono-num text-xs text-slate-700">
              ₹42,000/mo · Deposit ₹2.5L · “5 min walk to Metro!”
            </div>
            <p className="text-xs text-slate-500">
              Contact Broker · Transfer token advance to block flat immediately…
            </p>
          </div>

          <div className="mt-6 self-end bg-slate-900 text-white rounded-xl p-3.5 border border-slate-700 max-w-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] text-emerald-400 font-bold">
                FLATLENS READY
              </span>
              <span className="font-mono-num text-[10px] text-rose-400">2 WARNINGS</span>
            </div>
            <div className="text-xs text-slate-200">
              Click your Bookmarklet (or floating extension pill) to open the full Truth Scorecard.
            </div>
            <Link
              href="/?q=Prestige+Shantiniketan+Whitefield+2BHK+42k+2.5L+dep+5+min+metro&city=Bengaluru"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              <span>Preview Live Audit</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
