import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { moderateTenantNote } from "@/lib/moderation";
import { checkRateLimit } from "@/lib/rate-limit";
import type { CityName, SocietyHazardRecord } from "@/lib/types";
import { addVaultReport, readVaultSocieties } from "@/lib/vault-store";

const VALID_RECORD_TYPES = new Set([
  "ex_tenant_review",
  "move_in_inspection",
  "move_out_inspection",
]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city");
  const query = (searchParams.get("q") || "").trim().toLowerCase();

  let societies = await readVaultSocieties();
  if (city && city !== "All") {
    societies = societies.filter((s) => s.city === city);
  }
  if (query) {
    societies = societies.filter(
      (s) =>
        s.societyName.toLowerCase().includes(query) ||
        s.locality.toLowerCase().includes(query)
    );
  }

  return NextResponse.json({ societies });
}

export async function POST(req: Request) {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { error: "Sign in with Clerk to submit a verified anonymous society report." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`vault-post:${userId}`, 12, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Submission rate limit reached. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body." }, { status: 400 });
  }

  const societyName = typeof body.societyName === "string" ? body.societyName.trim() : "";
  const locality = typeof body.locality === "string" ? body.locality.trim() : "";
  const commentRaw = typeof body.comment === "string" ? body.comment : "";

  if (!societyName || !locality || !commentRaw.trim()) {
    return NextResponse.json(
      { error: "Society name, locality, and tenant notes are required." },
      { status: 400 }
    );
  }

  const mod = moderateTenantNote(commentRaw);
  if (!mod.allowed) {
    return NextResponse.json(
      { error: mod.blockReason || "Submission rejected by moderation rules." },
      { status: 400 }
    );
  }

  const supabaseBase = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const allowedBucketPrefix = supabaseBase
    ? `${supabaseBase}/storage/v1/object/public/vault-evidence/`
    : "";

  const safeEvidence = Array.isArray(body.evidenceUrls)
    ? body.evidenceUrls
        .filter(
          (u): u is string =>
            typeof u === "string" &&
            Boolean(allowedBucketPrefix) &&
            u.startsWith(allowedBucketPrefix)
        )
        .slice(0, 3)
    : [];

  const recordType =
    typeof body.recordType === "string" && VALID_RECORD_TYPES.has(body.recordType)
      ? (body.recordType as "ex_tenant_review" | "move_in_inspection" | "move_out_inspection")
      : "ex_tenant_review";

  const deductionReason =
    typeof body.deductionReason === "string"
      ? body.deductionReason.trim().slice(0, 60) || "Unspecified"
      : "Unspecified";

  try {
    const clerkToken = await getToken();
    const tanker = Number(body.tankerMonths ?? 0);
    const depPct = Number(body.depositReturnedPct ?? 90);

    const updated = await addVaultReport({
      societyName: societyName.slice(0, 120),
      locality: locality.slice(0, 120),
      city: (body.city as CityName) || "Bengaluru",
      moldIssue: Boolean(body.moldIssue),
      pestIssue: Boolean(body.pestIssue),
      electricalIssue: Boolean(body.electricalIssue),
      plumbingIssue: Boolean(body.plumbingIssue),
      tankerMonths: Number.isFinite(tanker) ? Math.max(0, Math.min(12, tanker)) : 0,
      depositReturnedPct: Number.isFinite(depPct) ? Math.max(0, Math.min(100, depPct)) : 90,
      noiseLevel: (body.noiseLevel as SocietyHazardRecord["noiseLevel"]) || "Moderate",
      recordType,
      deductionReason,
      proofAttested: Boolean(body.proofAttested),
      comment: mod.sanitizedText.slice(0, 1000),
      evidenceUrls: safeEvidence,
      userId,
      clerkToken,
    });

    return NextResponse.json({
      society: updated,
      redactedItems: mod.redactedItems,
    });
  } catch (err) {
    console.error("Vault POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save report." },
      { status: 503 }
    );
  }
}
