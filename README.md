# FlatLens — Indian Real Estate Truth Layer

**Built & Solved by [Khushhal Kumar Bansal](https://github.com/Khushhalbansal)**  
**Live App:** https://flatlens-one.vercel.app  
**Fix My Itch Problem Solved:** *Housing — "Why can't renters access verified mold, pests or hazards before signing leases?"* ([Razorpay Fix My Itch](https://razorpay.com/m/fix-my-itch/))

Real-time property & neighborhood intelligence for Indian renters and homebuyers across Bengaluru, Mumbai, Delhi NCR, Hyderabad, and Pune.

## Core Capabilities
- **Single Property Truth Audit (`/api/audit`):** Parses 99acres, MagicBricks, NoBroker, Housing.com URLs or WhatsApp broker snippets (with optional Firecrawl extraction), runs Nominatim + ArcGIS geocoding, OSRM road routing + city peak-hour congestion modeling, Open-Meteo US AQI + 5-point elevation flood-basin detection, ArcGIS/Nominatim transit/hospital/school/market/park lookups, True Monthly Cost calculation, and Official State RERA Registry links.
- **Listing Photo Forensics (`src/lib/image-forensics.ts` & `/api/photo-proxy`):** Browser-side 64-bit perceptual dHash duplicate detection, WhatsApp compression detection, and aspect-ratio distortion checks across both uploaded files and fetched portal listing images.
- **Bulk Shortlist Battle Mode (`/api/bulk-audit`):** Paste 2–12 listings or upload a CSV with live streaming progress (`?stream=1`), rank the #1 Best Value vs. Biggest Trap on a multi-pin interactive Leaflet map, and export a sanitized CSV matrix.
- **Lease & Broker Chat Trap Scanner (`/api/lease-scan`):** Detects predatory 11-month agreement clauses with negation awareness (blanket painting deductions, asymmetric notice, lock-in forfeiture, missing Landlord PAN for HRA) and provides 1-click fair counter-clauses.
- **Renters Vault (`/api/vault`, `/api/vault/upload`, `/api/vault/flag`):** Supabase Postgres + Storage-backed anonymous building inspection & review ledger (move-in/move-out logs, mold/seepage, pests, electrical/plumbing, deposit return & deduction reasons), secured with Clerk Third-Party Auth, strict RLS policies + atomic Postgres triggers, automatic EXIF/GPS image metadata stripping, PII/defamation redaction, and community flagging.
- **Companion Chrome Extension & Zero-Setup Bookmarklet (`extension/` & `/api/extension-download`):** Manifest V3 extension and instant bookmarklet for 1-click audits on Indian property portals.

## Local Setup
1. Copy `.env.example` to `.env.local` and fill in your Clerk, Supabase, and optional Firecrawl keys.
2. Run `npm install && npm run dev`.
