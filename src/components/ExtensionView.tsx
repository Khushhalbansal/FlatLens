"use client";

import Link from "next/link";
import { Download, ExternalLink, Globe, Layers, ShieldAlert, Sparkles } from "lucide-react";

export default function ExtensionView() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <span className="font-mono-num text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                MANIFEST V3 · READY TO INSTALL
              </span>
              <h1 className="font-display text-xl font-bold text-slate-900 mt-1">
                FlatLens Companion Chrome Extension
              </h1>
            </div>
          </div>

          <a
            href="/api/extension-download"
            download="flatlens-chrome-extension.zip"
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Extension (.zip)</span>
          </a>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Browse <strong>NoBroker, 99acres, MagicBricks, and Housing.com</strong> normally—the
          companion extension automatically scans listing text on the page and injects a floating{" "}
          <strong>“Audit This Listing on FlatLens”</strong> pill in the bottom-right corner.
        </p>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h2 className="font-semibold text-sm text-slate-900">
            Install in Chrome (30 Seconds)
          </h2>
          <ol className="space-y-2.5 text-sm text-slate-700 list-decimal list-inside">
            <li>
              Click <strong>Download Extension (.zip)</strong> above and unzip the downloaded folder
              (or directly select <code className="font-mono-num text-xs bg-slate-100 px-1.5 py-0.5 rounded">flatlens/extension</code>).
            </li>
            <li>
              Open <code className="font-mono-num text-xs bg-slate-100 px-1.5 py-0.5 rounded">chrome://extensions</code> in Google Chrome and turn on <strong>Developer mode</strong> (top-right).
            </li>
            <li>
              Click <strong>Load unpacked</strong> and choose the unzipped{" "}
              <code className="font-mono-num text-xs bg-slate-100 px-1.5 py-0.5 rounded">flatlens-extension</code> folder.
            </li>
            <li>
              Click the extension icon to verify your FlatLens URL (default{" "}
              <code className="font-mono-num text-xs bg-slate-100 px-1.5 py-0.5 rounded">http://localhost:3099</code>{" "}
              or your live Vercel URL) and workplace, then open any listing on 99acres / NoBroker / MagicBricks!
            </li>
          </ol>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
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
              Highlights “token advance” & “5 min metro” claims before you call brokers.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <Sparkles className="w-4 h-4 text-emerald-600 mb-1.5" />
            <div className="text-xs font-semibold text-slate-900">Zero Server Tracking</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Only runs on property portal pages when you click to audit.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Simulated Portal Preview */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="font-mono-num text-xs text-slate-500">
            SIMULATED PORTAL OVERLAY PREVIEW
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
                FLATLENS OVERLAY ACTIVE
              </span>
              <span className="font-mono-num text-[10px] text-rose-400">2 WARNINGS</span>
            </div>
            <div className="text-xs text-slate-200">
              Detected token-advance keyword & metro-walk claim on this listing.
            </div>
            <Link
              href="/?q=Prestige+Shantiniketan+Whitefield+2BHK+42k+2.5L+dep+5+min+metro&city=Bengaluru"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              <span>Run Full Truth Audit</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
