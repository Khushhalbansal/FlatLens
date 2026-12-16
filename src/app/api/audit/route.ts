import { NextResponse } from "next/server";
import { runPropertyTruthAudit } from "@/lib/audit-engine";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { AuditInput, CityName } from "@/lib/types";

export const maxDuration = 60;

const VALID_CITIES = new Set<CityName>([
  "Bengaluru",
  "Mumbai",
  "Delhi NCR",
  "Hyderabad",
  "Pune",
]);

function sanitizeNum(val: unknown, min: number, max: number): number | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val !== "number" || !Number.isFinite(val)) return undefined;
  if (val < min || val > max) return undefined;
  return val;
}

export async function POST(req: Request) {
  const rl = checkRateLimit(`audit:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a few seconds before running another audit." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: Partial<AuditInput>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    body = parsed as Partial<AuditInput>;
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body." }, { status: 400 });
  }

  if (typeof body.listingInput !== "string" || !body.listingInput.trim()) {
    return NextResponse.json(
      { error: "Please provide a listing URL, society name, or locality." },
      { status: 400 }
    );
  }
  if (body.listingInput.length > 4000) {
    return NextResponse.json(
      { error: "Listing input is too long (max 4,000 characters)." },
      { status: 400 }
    );
  }
  if (body.city !== undefined && !VALID_CITIES.has(body.city)) {
    return NextResponse.json(
      { error: "Unsupported city. Supported: Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune." },
      { status: 400 }
    );
  }

  const hasLat = body.overrideLat !== undefined;
  const hasLng = body.overrideLng !== undefined;
  let validLat: number | undefined;
  let validLng: number | undefined;
  if (hasLat || hasLng) {
    if (
      typeof body.overrideLat !== "number" ||
      typeof body.overrideLng !== "number" ||
      !Number.isFinite(body.overrideLat) ||
      !Number.isFinite(body.overrideLng) ||
      body.overrideLat < 6 ||
      body.overrideLat > 38 ||
      body.overrideLng < 68 ||
      body.overrideLng > 98
    ) {
      return NextResponse.json(
        { error: "Pin coordinates must fall inside India (lat 6..38, lng 68..98)." },
        { status: 400 }
      );
    }
    validLat = body.overrideLat;
    validLng = body.overrideLng;
  }

  try {
    const city: CityName = body.city || "Bengaluru";
    const workplace = typeof body.workplace === "string" ? body.workplace.slice(0, 300).trim() : "";
    const listingText = typeof body.listingText === "string" ? body.listingText.slice(0, 4000) : undefined;

    const report = await runPropertyTruthAudit({
      listingInput: body.listingInput.trim(),
      workplace,
      city,
      advertisedRent: sanitizeNum(body.advertisedRent, 1000, 2_000_000),
      maintenance: sanitizeNum(body.maintenance, 0, 500_000),
      maintenanceIncluded: typeof body.maintenanceIncluded === "boolean" ? body.maintenanceIncluded : undefined,
      deposit: sanitizeNum(body.deposit, 0, 50_000_000),
      brokerageMonths: sanitizeNum(body.brokerageMonths, 0, 12),
      claimedMetroMinutes: sanitizeNum(body.claimedMetroMinutes, 1, 240),
      listingText,
      overrideLat: validLat,
      overrideLng: validLng,
    });

    return NextResponse.json({ report });
  } catch (err) {
    console.error("Audit error:", err);
    return NextResponse.json(
      { error: "Unable to complete property truth audit." },
      { status: 500 }
    );
  }
}
