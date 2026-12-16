# FlatLens — Indian Real Estate Truth Layer

**Built & Solved by [Khushhal Kumar Bansal](https://github.com/Khushhalbansal)**  
**Live App:** https://flatlens-one.vercel.app  
**Fix My Itch Problem Solved:** *Housing — "Why can't renters access verified mold, pests or hazards before signing leases?"* ([Razorpay Fix My Itch](https://razorpay.com/m/fix-my-itch/))

Real-time property & neighborhood intelligence for Indian renters and homebuyers across Bengaluru, Mumbai, Delhi NCR, Hyderabad, and Pune.

## Core Capabilities
- **Single Property Truth Audit (`/api/audit`):** Parses 99acres, MagicBricks, NoBroker, Housing.com URLs or WhatsApp broker snippets (with optional Firecrawl extraction), runs OpenStreetMap Nominatim geocoding, OSRM road routing + peak-hour congestion modeling, Open-Meteo US AQI + 5-point elevation flood-basin detection, Overpass transit/hospital/school lookups, True Monthly Cost calculation, and Official State RERA verification links.
- **Listing Photo Forensics (`src/lib/image-forensics.ts`):** Browser-side 64-bit perceptual dHash duplicate detection, WhatsApp compression detection, and aspect-ratio distortion checks.
- **Bulk Shortlist Battle Mode (`/api/bulk-audit`):** Paste 2–12 listings or upload a CSV to rank the #1 Best Value vs. Biggest Trap on a multi-pin interactive Leaflet map and export a CSV matrix.
- **Lease & Broker Chat Trap Scanner (`/api/lease-scan`):** Detects predatory 11-month agreement clauses (blanket painting deductions, asymmetric notice, lock-in forfeiture, missing Landlord PAN for HRA) and provides 1-click fair counter-clauses.
- **Renters Vault (`/api/vault`, `/api/vault/upload`, `/api/vault/flag`):** Supabase Postgres + Storage-backed anonymous society ledger for mold/seepage, pest risk, water tanker months, and deposit return history, secured with Clerk Third-Party Auth, RLS policies, PII/defamation redaction, and community flagging.
- **Companion Chrome Extension (`extension/` & `/api/extension-download`):** Manifest V3 extension downloadable directly from the web app for 1-click audits on Indian property portals.

## Local Setup
1. Copy `.env.example` to `.env.local` and fill in your Clerk, Supabase, and optional Firecrawl keys.
2. Run `npm install && npm run dev`.
