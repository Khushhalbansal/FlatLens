import { createHash } from "node:crypto";
import { createSupabaseAuthClient, createSupabaseReadClient } from "./supabase";
import type { AuditReport, CityName, SocietyHazardRecord } from "./types";

function anonymousReporterTag(userId: string, slug: string): string {
  const salt = process.env.CLERK_SECRET_KEY?.slice(0, 16) || "flatlens-salt";
  const digest = createHash("sha256")
    .update(`${salt}:${userId}:${slug}`)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  return `Verified Resident #${digest}`;
}
// No synthetic society reviews are stored or displayed; societies appear only from real community submissions.

interface DbSocietyRow {
  id: number;
  slug: string;
  society_name: string;
  locality: string;
  city: CityName;
  mold_reports: number;
  pest_severity: "Low" | "Moderate" | "High";
  water_tanker_months_per_year: number;
  water_tanker_window: string;
  avg_deposit_return_pct: number;
  avg_deposit_return_days: number;
  noise_level: SocietyHazardRecord["noiseLevel"];
  power_backup: string;
  report_count: number;
  verified_submissions: number;
  data_origin: SocietyHazardRecord["dataOrigin"];
}

interface DbReportRow {
  id: number;
  society_id: number;
  author_tag: string;
  mold_issue: boolean;
  pest_issue: boolean;
  electrical_issue?: boolean;
  plumbing_issue?: boolean;
  tanker_months: number;
  deposit_returned_pct: number;
  record_type?: string;
  deduction_reason?: string;
  verification_tier?: string;
  comment: string;
  evidence_urls?: string[] | null;
  created_at: string;
}

function toSlug(city: CityName, societyName: string): string {
  return `${city}-${societyName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function mapDbSociety(row: DbSocietyRow, reports: DbReportRow[]): SocietyHazardRecord {
  return {
    id: String(row.id),
    societyName: row.society_name,
    locality: row.locality,
    city: row.city,
    moldReports: row.mold_reports,
    pestSeverity: row.pest_severity,
    waterTankerMonthsPerYear: Number(row.water_tanker_months_per_year),
    waterTankerWindow: row.water_tanker_window,
    avgDepositReturnPct: row.avg_deposit_return_pct,
    avgDepositReturnDays: row.avg_deposit_return_days,
    noiseLevel: row.noise_level,
    powerBackup: row.power_backup,
    reportCount: row.report_count,
    verifiedSubmissions: row.verified_submissions,
    dataOrigin: row.data_origin,
    recentNotes: reports
      .filter((r) => r.society_id === row.id)
      .slice(0, 8)
      .map((r) => ({
        id: String(r.id),
        authorTag: r.author_tag,
        createdAt: r.created_at.slice(0, 10),
        moldIssue: r.mold_issue,
        pestIssue: r.pest_issue,
        electricalIssue: Boolean(r.electrical_issue),
        plumbingIssue: Boolean(r.plumbing_issue),
        depositReturnedPct: r.deposit_returned_pct,
        tankerMonths: Number(r.tanker_months),
        recordType: r.record_type || "ex_tenant_review",
        deductionReason: r.deduction_reason || "Unspecified",
        verificationTier: r.verification_tier || "Account Verified",
        comment: r.comment,
        evidenceUrls: Array.isArray(r.evidence_urls) ? r.evidence_urls : [],
      })),
  };
}

export async function readVaultSocieties(): Promise<SocietyHazardRecord[]> {
  const supabase = createSupabaseReadClient();
  if (!supabase) return [];

  try {
    const [{ data: socRows, error: socErr }, { data: repRows }] = await Promise.all([
      supabase
        .from("flatlens_societies")
        .select("*")
        .gt("report_count", 0)
        .order("report_count", { ascending: false }),
      supabase
        .from("flatlens_society_reports")
        .select(
          "id, society_id, author_tag, mold_issue, pest_issue, electrical_issue, plumbing_issue, tanker_months, deposit_returned_pct, record_type, deduction_reason, verification_tier, comment, evidence_urls, created_at"
        )
        .eq("is_hidden", false)
        .order("created_at", { ascending: false })
        .limit(150),
    ]);

    if (!socErr && socRows) {
      return (socRows as DbSocietyRow[]).map((row) =>
        mapDbSociety(row, (repRows as DbReportRow[] | null) || [])
      );
    }
  } catch {
    // Return empty ledger if Supabase is unreachable (never invent demo societies)
  }
  return [];
}

const CITY_DEPOSIT_NORMS: Record<CityName, number> = {
  Bengaluru: 5,
  Mumbai: 3,
  "Delhi NCR": 2,
  Hyderabad: 2,
  Pune: 2,
};

export async function findMatchingSociety(
  query: string,
  city: CityName
): Promise<SocietyHazardRecord | null> {
  const list = await readVaultSocieties();
  const q = query.toLowerCase();

  // Strict building-name match ONLY (never blame an unlisted flat for another society's mold/deposit history)
  const exact = list.find((s) => {
    if (s.city !== city) return false;
    const socLower = s.societyName.toLowerCase().trim();
    if (q.includes(socLower)) return true;
    const tokens = socLower
      .split(/\s+/)
      .filter((w) => w.length > 3 && !/tower|apartments?|residency|heights|enclave|greens/i.test(w));
    return tokens.length >= 2 && tokens.every((w) => q.includes(w));
  });
  return exact ?? null;
}

export async function findLocalityAdvisory(
  locality: string,
  city: CityName
): Promise<{ areaName: string; note: string; depositNormMonths: number } | null> {
  const depositNormMonths = CITY_DEPOSIT_NORMS[city];
  const list = await readVaultSocieties();
  const q = locality.toLowerCase();
  const ignoredTokens = new Set([
    "road", "street", "west", "east", "north", "south", "phase", "sector", "nagar",
    "layout", "colony", "mumbai", "delhi", "bengaluru", "hyderabad", "pune", "extension", "thane",
  ]);
  const areaMatches = list.filter(
    (s) =>
      s.city === city &&
      s.locality
        .toLowerCase()
        .split(/[/,\s]+/)
        .filter((w) => w.length > 4 && !ignoredTokens.has(w))
        .some((w) => q.includes(w))
  );

  if (areaMatches.length === 0) {
    return {
      areaName: locality || city,
      note: `Typical ${city} security deposit benchmark is ${depositNormMonths} months; ask owner/society about municipal vs tanker water supply.`,
      depositNormMonths,
    };
  }

  const avgTanker =
    Math.round(
      (areaMatches.reduce((s, r) => s + r.waterTankerMonthsPerYear, 0) / areaMatches.length) * 10
    ) / 10;
  return {
    areaName: areaMatches[0].locality,
    note: `Area context from ${areaMatches.length} nearby benchmarked complex(es) (not building-specific): avg ${avgTanker} tanker mo/yr reported nearby; typical ${city} deposit is ~${depositNormMonths} months.`,
    depositNormMonths,
  };
}

export async function findNearbyAreaHazards(
  locality: string,
  city: CityName,
  excludeSocietyId?: string
): Promise<AuditReport["nearbyAreaHazards"]> {
  const list = await readVaultSocieties();
  const q = locality.toLowerCase();
  const ignoredTokens = new Set([
    "road", "street", "west", "east", "north", "south", "phase", "sector", "nagar",
    "layout", "colony", "mumbai", "delhi", "bengaluru", "hyderabad", "pune", "extension", "thane",
  ]);
  const matches = list.filter((s) => {
    if (s.city !== city) return false;
    if (excludeSocietyId && s.id === excludeSocietyId) return false;
    const tokens = s.locality
      .toLowerCase()
      .split(/[/,\s]+/)
      .filter((w) => w.length > 3 && !ignoredTokens.has(w));
    return tokens.some((w) => q.includes(w));
  });

  if (matches.length === 0) return null;

  const moldReportCount = matches.reduce((sum, s) => sum + s.moldReports, 0);
  const avgTankerMonths =
    Math.round((matches.reduce((sum, s) => sum + s.waterTankerMonthsPerYear, 0) / matches.length) * 10) / 10;
  const avgDepositReturnPct = Math.round(
    matches.reduce((sum, s) => sum + s.avgDepositReturnPct, 0) / matches.length
  );

  const topWarnings: string[] = [];
  if (moldReportCount > 0) {
    topWarnings.push(`${moldReportCount} mold/seepage report(s) logged in nearby buildings`);
  }
  if (avgTankerMonths >= 2) {
    topWarnings.push(`Avg ${avgTankerMonths} mo/yr water tanker dependency in area`);
  }
  if (avgDepositReturnPct < 80) {
    topWarnings.push(`Avg deposit return in nearby societies is ${avgDepositReturnPct}%`);
  }

  return {
    areaName: matches[0].locality,
    trackedBuildings: matches.length,
    moldReportCount,
    avgTankerMonths,
    avgDepositReturnPct,
    topWarnings,
  };
}

export interface NewSocietyReportInput {
  societyName: string;
  locality: string;
  city: CityName;
  moldIssue: boolean;
  pestIssue: boolean;
  electricalIssue?: boolean;
  plumbingIssue?: boolean;
  tankerMonths: number;
  depositReturnedPct: number;
  noiseLevel: SocietyHazardRecord["noiseLevel"];
  recordType?: "ex_tenant_review" | "move_in_inspection" | "move_out_inspection";
  deductionReason?: string;
  proofAttested?: boolean;
  comment: string;
  evidenceUrls?: string[];
  userId: string;
  clerkToken?: string | null;
}

export async function addVaultReport(
  input: NewSocietyReportInput
): Promise<SocietyHazardRecord> {
  const supabase = createSupabaseAuthClient(input.clerkToken);
  if (!supabase) {
    throw new Error("Database authentication unavailable. Ensure Clerk + Supabase JWT auth is active.");
  }

  const slug = toSlug(input.city, input.societyName);
  const authorTag = anonymousReporterTag(input.userId, slug);
  const evidenceList = input.evidenceUrls ?? [];
  const verificationTier = input.proofAttested
    ? "Proof-Checked"
    : evidenceList.length > 0
    ? "Photo-Backed"
    : "Account Verified";

  // Ensure parent society row exists (initializes with report_count=0; trigger recomputes totals)
  const { data: existingData, error: selErr } = await supabase
    .from("flatlens_societies")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (selErr) {
    throw new Error(`Unable to look up society record: ${selErr.message}`);
  }

  let existing = existingData;

  if (!existing) {
    const { data: insertedRow, error: insErr } = await supabase
      .from("flatlens_societies")
      .insert({
        slug,
        society_name: input.societyName.trim(),
        locality: input.locality.trim(),
        city: input.city,
        mold_reports: 0,
        pest_severity: "Low",
        water_tanker_months_per_year: 0,
        water_tanker_window: "Minimal",
        avg_deposit_return_pct: 90,
        avg_deposit_return_days: 21,
        noise_level: input.noiseLevel,
        power_backup: "Tenant Reported",
        report_count: 0,
        verified_submissions: 0,
        data_origin: "Community Verified",
      })
      .select("*")
      .single();

    if (insErr) {
      // Handle concurrent first-insert race cleanly by re-selecting
      const retry = await supabase.from("flatlens_societies").select("*").eq("slug", slug).maybeSingle();
      if (!retry.data) {
        throw new Error(`Unable to create society entry: ${insErr.message}`);
      }
      existing = retry.data;
    } else {
      existing = insertedRow;
    }
  }

  const societyRow = existing as DbSocietyRow;

  // Upsert 1 report per user per building; Postgres trigger recomputes aggregates atomically
  const { error: repErr } = await supabase.from("flatlens_society_reports").upsert(
    {
      society_id: societyRow.id,
      user_id: input.userId,
      author_tag: authorTag,
      mold_issue: input.moldIssue,
      pest_issue: input.pestIssue,
      electrical_issue: Boolean(input.electricalIssue),
      plumbing_issue: Boolean(input.plumbingIssue),
      tanker_months: input.tankerMonths,
      deposit_returned_pct: input.depositReturnedPct,
      noise_level: input.noiseLevel,
      record_type: input.recordType || "ex_tenant_review",
      deduction_reason: input.deductionReason || "Unspecified",
      verification_tier: verificationTier,
      comment: input.comment.trim(),
      evidence_urls: evidenceList,
    },
    { onConflict: "society_id,user_id" }
  );

  if (repErr) {
    throw new Error(`Failed to save tenant report: ${repErr.message}`);
  }

  const [{ data: freshSoc }, { data: repRows }] = await Promise.all([
    supabase.from("flatlens_societies").select("*").eq("id", societyRow.id).single(),
    supabase
      .from("flatlens_society_reports")
      .select(
        "id, society_id, author_tag, mold_issue, pest_issue, electrical_issue, plumbing_issue, tanker_months, deposit_returned_pct, record_type, deduction_reason, verification_tier, comment, evidence_urls, created_at"
      )
      .eq("society_id", societyRow.id)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  return mapDbSociety((freshSoc as DbSocietyRow) || societyRow, (repRows as DbReportRow[] | null) || []);
}

export async function flagVaultReport(params: {
  reportId: string;
  reason: string;
  userId: string;
  clerkToken?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!/^\d+$/.test(params.reportId)) {
    return { ok: false, error: "Invalid report ID." };
  }
  const supabase = createSupabaseAuthClient(params.clerkToken);
  if (!supabase) {
    return { ok: false, error: "Database session unavailable; please sign in again." };
  }
  const { error } = await supabase.from("flatlens_report_flags").insert({
    report_id: Number(params.reportId),
    reporter_user_id: params.userId,
    reason: params.reason.slice(0, 400),
  });
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "You already flagged this note." };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export interface SavedAuditEntry {
  id: string;
  userId: string;
  savedAt: string;
  report: AuditReport;
}

export async function readSavedAudits(
  userId: string,
  clerkToken?: string | null
): Promise<SavedAuditEntry[]> {
  const supabase = createSupabaseAuthClient(clerkToken);
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("flatlens_saved_audits")
    .select("id, user_id, saved_at, report_json")
    .eq("user_id", userId)
    .order("saved_at", { ascending: false })
    .limit(50);
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    userId: row.user_id as string,
    savedAt: row.saved_at as string,
    report: row.report_json as AuditReport,
  }));
}

export async function saveUserAudit(
  userId: string,
  report: AuditReport,
  clerkToken?: string | null
): Promise<SavedAuditEntry> {
  const supabase = createSupabaseAuthClient(clerkToken);
  if (!supabase) {
    throw new Error("Database session unavailable; please sign in again to save shortlists.");
  }
  const { data, error } = await supabase
    .from("flatlens_saved_audits")
    .upsert(
      {
        user_id: userId,
        property_title: report.propertyTitle,
        city: report.city,
        truth_score: report.truthScore,
        report_json: report,
        saved_at: new Date().toISOString(),
      },
      { onConflict: "user_id,property_title" }
    )
    .select("id, user_id, saved_at, report_json")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to persist saved audit.");
  }
  return {
    id: String(data.id),
    userId: data.user_id as string,
    savedAt: data.saved_at as string,
    report: data.report_json as AuditReport,
  };
}

export async function deleteSavedAudit(
  userId: string,
  id: string,
  clerkToken?: string | null
): Promise<void> {
  const supabase = createSupabaseAuthClient(clerkToken);
  if (!supabase || !/^\d+$/.test(id)) return;
  await supabase
    .from("flatlens_saved_audits")
    .delete()
    .eq("id", Number(id))
    .eq("user_id", userId);
}
