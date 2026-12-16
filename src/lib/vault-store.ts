import { promises as fs } from "node:fs";
import path from "node:path";
import { createSupabaseAuthClient, createSupabaseReadClient } from "./supabase";
import type { AuditReport, CityName, SocietyHazardRecord } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const VAULT_FILE = path.join(DATA_DIR, "vault.json");
const SAVED_FILE = path.join(DATA_DIR, "saved-audits.json");

const SEEDED_SOCIETIES: SocietyHazardRecord[] = [
  {
    id: "soc-prestige-shantiniketan",
    societyName: "Prestige Shantiniketan",
    locality: "Whitefield / Hoodi",
    city: "Bengaluru",
    moldReports: 2,
    pestSeverity: "Low",
    waterTankerMonthsPerYear: 3.5,
    waterTankerWindow: "Mar–Jun",
    avgDepositReturnPct: 88,
    avgDepositReturnDays: 21,
    noiseLevel: "Moderate",
    powerBackup: "100% DG Backup",
    reportCount: 19,
    verifiedSubmissions: 19,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-ps-1",
        authorTag: "Verified Ex-Tenant · Tower 4",
        createdAt: "2026-10-12",
        moldIssue: true,
        pestIssue: false,
        depositReturnedPct: 90,
        tankerMonths: 3,
        comment:
          "Great metro access to Hoodi, but check utility balcony seepage in monsoon and clarify ₹6,200+ maintenance upfront.",
      },
    ],
  },
  {
    id: "soc-sobha-dream-acres",
    societyName: "Sobha Dream Acres",
    locality: "Panathur / Balagere",
    city: "Bengaluru",
    moldReports: 3,
    pestSeverity: "Moderate",
    waterTankerMonthsPerYear: 5,
    waterTankerWindow: "Feb–Jun",
    avgDepositReturnPct: 79,
    avgDepositReturnDays: 28,
    noiseLevel: "High (Traffic/Construction)",
    powerBackup: "Partial Backup",
    reportCount: 27,
    verifiedSubmissions: 27,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-sda-1",
        authorTag: "Verified Ex-Tenant · Wing 18",
        createdAt: "2026-11-04",
        moldIssue: true,
        pestIssue: true,
        depositReturnedPct: 75,
        tankerMonths: 5,
        comment:
          "Panathur railway underpass adds 25–40 mins during 9 AM rush. Tanker charges spike heavily every summer.",
      },
    ],
  },
  {
    id: "soc-brigade-metropolis",
    societyName: "Brigade Metropolis",
    locality: "Mahadevapura / Garudacharpalya",
    city: "Bengaluru",
    moldReports: 1,
    pestSeverity: "Low",
    waterTankerMonthsPerYear: 1.5,
    waterTankerWindow: "Apr–May",
    avgDepositReturnPct: 92,
    avgDepositReturnDays: 14,
    noiseLevel: "Quiet",
    powerBackup: "100% DG Backup",
    reportCount: 15,
    verifiedSubmissions: 15,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-bm-1",
        authorTag: "Verified Ex-Tenant · Summit",
        createdAt: "2026-09-20",
        moldIssue: false,
        pestIssue: false,
        depositReturnedPct: 93,
        tankerMonths: 1,
        comment:
          "Walkable to Garudacharpalya Metro. Good water supply and fair exit inspection if walls are clean.",
      },
    ],
  },
  {
    id: "soc-hiranandani-powai",
    societyName: "Hiranandani Gardens",
    locality: "Powai",
    city: "Mumbai",
    moldReports: 4,
    pestSeverity: "Moderate",
    waterTankerMonthsPerYear: 0.5,
    waterTankerWindow: "Rare (May)",
    avgDepositReturnPct: 84,
    avgDepositReturnDays: 18,
    noiseLevel: "Moderate",
    powerBackup: "Common Area + Lift",
    reportCount: 22,
    verifiedSubmissions: 22,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-hg-1",
        authorTag: "Verified Ex-Tenant · Cypress",
        createdAt: "2026-08-29",
        moldIssue: true,
        pestIssue: false,
        depositReturnedPct: 85,
        tankerMonths: 0,
        comment:
          "July–August humidity causes severe wardrobe/wall dampness on sea-facing sides; insist on dehumidifier or fresh waterproofing.",
      },
    ],
  },
  {
    id: "soc-dlf-regency-park",
    societyName: "DLF Regency Park",
    locality: "DLF Phase 4, Gurugram",
    city: "Delhi NCR",
    moldReports: 1,
    pestSeverity: "Low",
    waterTankerMonthsPerYear: 1,
    waterTankerWindow: "May–Jun",
    avgDepositReturnPct: 71,
    avgDepositReturnDays: 35,
    noiseLevel: "Quiet",
    powerBackup: "100% DG (High tariff)",
    reportCount: 14,
    verifiedSubmissions: 14,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-dlf-1",
        authorTag: "Verified Ex-Tenant · Tower B",
        createdAt: "2026-10-19",
        moldIssue: false,
        pestIssue: false,
        depositReturnedPct: 70,
        tankerMonths: 1,
        comment:
          "Check summer electricity/DG unit billing rates carefully and record exit video to avoid painting disputes.",
      },
    ],
  },
  {
    id: "soc-my-home-bhooja",
    societyName: "My Home Bhooja",
    locality: "Raidurg / HITEC City",
    city: "Hyderabad",
    moldReports: 0,
    pestSeverity: "Low",
    waterTankerMonthsPerYear: 1,
    waterTankerWindow: "Apr–May",
    avgDepositReturnPct: 91,
    avgDepositReturnDays: 15,
    noiseLevel: "Quiet",
    powerBackup: "100% DG Backup",
    reportCount: 18,
    verifiedSubmissions: 18,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-mhb-1",
        authorTag: "Verified Ex-Tenant · Block D",
        createdAt: "2026-11-11",
        moldIssue: false,
        pestIssue: false,
        depositReturnedPct: 92,
        tankerMonths: 1,
        comment:
          "Zero seepage issues and smooth corporate-style maintenance, though maintenance fee is steep (₹8k+).",
      },
    ],
  },
  {
    id: "soc-blue-ridge-hinjewadi",
    societyName: "Paranjape Blue Ridge",
    locality: "Hinjewadi Phase 1",
    city: "Pune",
    moldReports: 3,
    pestSeverity: "Moderate",
    waterTankerMonthsPerYear: 3,
    waterTankerWindow: "Mar–May",
    avgDepositReturnPct: 76,
    avgDepositReturnDays: 25,
    noiseLevel: "Moderate",
    powerBackup: "Partial Backup",
    reportCount: 21,
    verifiedSubmissions: 21,
    dataOrigin: "Seeded Community Baseline",
    recentNotes: [
      {
        id: "note-br-1",
        authorTag: "Verified Ex-Tenant · T12",
        createdAt: "2026-09-05",
        moldIssue: true,
        pestIssue: true,
        depositReturnedPct: 74,
        tankerMonths: 3,
        comment:
          "Super walkable to IT park, but monsoon fungus on north walls and Hinjewadi Phase 1 traffic choke are real.",
      },
    ],
  },
];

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
  tanker_months: number;
  deposit_returned_pct: number;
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
        depositReturnedPct: r.deposit_returned_pct,
        tankerMonths: Number(r.tanker_months),
        comment: r.comment,
        evidenceUrls: Array.isArray(r.evidence_urls) ? r.evidence_urls : [],
      })),
  };
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readLocalVault(): Promise<SocietyHazardRecord[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(VAULT_FILE, "utf8");
    const parsed = JSON.parse(raw) as SocietyHazardRecord[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Initialize seeded vault file on first run
  }
  await fs.writeFile(VAULT_FILE, JSON.stringify(SEEDED_SOCIETIES, null, 2), "utf8");
  return SEEDED_SOCIETIES;
}

export async function readVaultSocieties(): Promise<SocietyHazardRecord[]> {
  const supabase = createSupabaseReadClient();
  if (supabase) {
    try {
      const [{ data: socRows, error: socErr }, { data: repRows }] = await Promise.all([
        supabase
          .from("flatlens_societies")
          .select("*")
          .order("report_count", { ascending: false }),
        supabase
          .from("flatlens_society_reports")
          .select(
            "id, society_id, author_tag, mold_issue, pest_issue, tanker_months, deposit_returned_pct, comment, evidence_urls, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(150),
      ]);

      if (!socErr && socRows && socRows.length > 0) {
        return (socRows as DbSocietyRow[]).map((row) =>
          mapDbSociety(row, (repRows as DbReportRow[] | null) || [])
        );
      }
    } catch {
      // Fall back to local JSON if Supabase is offline
    }
  }
  return readLocalVault();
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

export interface NewSocietyReportInput {
  societyName: string;
  locality: string;
  city: CityName;
  moldIssue: boolean;
  pestIssue: boolean;
  tankerMonths: number;
  depositReturnedPct: number;
  noiseLevel: SocietyHazardRecord["noiseLevel"];
  comment: string;
  evidenceUrls?: string[];
  userId: string;
  clerkToken?: string | null;
}

export async function addVaultReport(
  input: NewSocietyReportInput
): Promise<SocietyHazardRecord> {
  const supabase = createSupabaseAuthClient(input.clerkToken);
  const slug = toSlug(input.city, input.societyName);
  const authorTag = `Verified Member · ${input.userId.slice(-6)}`;

  if (supabase) {
    try {
      const { data: existing } = await supabase
        .from("flatlens_societies")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      let societyRow: DbSocietyRow | null = existing as DbSocietyRow | null;

      if (societyRow) {
        const n = societyRow.report_count;
        const nextMold = societyRow.mold_reports + (input.moldIssue ? 1 : 0);
        const nextPest: SocietyHazardRecord["pestSeverity"] = input.pestIssue
          ? societyRow.pest_severity === "Low"
            ? "Moderate"
            : "High"
          : societyRow.pest_severity;
        const nextTanker =
          Math.round(
            ((Number(societyRow.water_tanker_months_per_year) * n + input.tankerMonths) /
              (n + 1)) *
              10
          ) / 10;
        const nextDeposit = Math.round(
          (societyRow.avg_deposit_return_pct * n + input.depositReturnedPct) / (n + 1)
        );

        const { data: updatedRow, error: updErr } = await supabase
          .from("flatlens_societies")
          .update({
            mold_reports: nextMold,
            pest_severity: nextPest,
            water_tanker_months_per_year: nextTanker,
            avg_deposit_return_pct: nextDeposit,
            noise_level: input.noiseLevel,
            report_count: n + 1,
            verified_submissions: societyRow.verified_submissions + 1,
            data_origin: "Community Verified",
            updated_at: new Date().toISOString(),
          })
          .eq("id", societyRow.id)
          .select("*")
          .single();

        if (!updErr && updatedRow) {
          societyRow = updatedRow as DbSocietyRow;
        }
      } else {
        const { data: insertedRow, error: insErr } = await supabase
          .from("flatlens_societies")
          .insert({
            slug,
            society_name: input.societyName.trim(),
            locality: input.locality.trim(),
            city: input.city,
            mold_reports: input.moldIssue ? 1 : 0,
            pest_severity: input.pestIssue ? "Moderate" : "Low",
            water_tanker_months_per_year: input.tankerMonths,
            water_tanker_window: input.tankerMonths >= 2 ? "Mar–Jun" : "Minimal",
            avg_deposit_return_pct: input.depositReturnedPct,
            avg_deposit_return_days: 21,
            noise_level: input.noiseLevel,
            power_backup: "Tenant Reported",
            report_count: 1,
            verified_submissions: 1,
            data_origin: "Community Verified",
          })
          .select("*")
          .single();

        if (!insErr && insertedRow) {
          societyRow = insertedRow as DbSocietyRow;
        }
      }

      if (societyRow) {
        const { error: repErr } = await supabase.from("flatlens_society_reports").insert({
          society_id: societyRow.id,
          user_id: input.userId,
          author_tag: authorTag,
          mold_issue: input.moldIssue,
          pest_issue: input.pestIssue,
          tanker_months: input.tankerMonths,
          deposit_returned_pct: input.depositReturnedPct,
          noise_level: input.noiseLevel,
          comment: input.comment.trim(),
          evidence_urls: input.evidenceUrls ?? [],
        });

        if (!repErr) {
          const { data: repRows } = await supabase
            .from("flatlens_society_reports")
            .select(
              "id, society_id, author_tag, mold_issue, pest_issue, tanker_months, deposit_returned_pct, comment, evidence_urls, created_at"
            )
            .eq("society_id", societyRow.id)
            .order("created_at", { ascending: false });

          return mapDbSociety(societyRow, (repRows as DbReportRow[] | null) || []);
        }
      }
    } catch {
      // Fall through to local JSON backup if Clerk Third-Party Auth isn't enabled in Supabase yet
    }
  }

  // Local fallback persistence
  const list = await readLocalVault();
  const norm = input.societyName.trim().toLowerCase();
  const idx = list.findIndex(
    (s) => s.city === input.city && s.societyName.trim().toLowerCase() === norm
  );

  const note = {
    id: `note-${Date.now()}`,
    authorTag,
    createdAt: new Date().toISOString().slice(0, 10),
    moldIssue: input.moldIssue,
    pestIssue: input.pestIssue,
    depositReturnedPct: input.depositReturnedPct,
    tankerMonths: input.tankerMonths,
    comment: input.comment.trim(),
  };

  if (idx >= 0) {
    const existing = list[idx];
    const n = existing.reportCount;
    const updated: SocietyHazardRecord = {
      ...existing,
      moldReports: existing.moldReports + (input.moldIssue ? 1 : 0),
      pestSeverity: input.pestIssue
        ? existing.pestSeverity === "Low"
          ? "Moderate"
          : "High"
        : existing.pestSeverity,
      waterTankerMonthsPerYear:
        Math.round(((existing.waterTankerMonthsPerYear * n + input.tankerMonths) / (n + 1)) * 10) /
        10,
      avgDepositReturnPct: Math.round(
        (existing.avgDepositReturnPct * n + input.depositReturnedPct) / (n + 1)
      ),
      noiseLevel: input.noiseLevel,
      reportCount: n + 1,
      verifiedSubmissions: existing.verifiedSubmissions + 1,
      dataOrigin: "Community Verified",
      recentNotes: [note, ...existing.recentNotes].slice(0, 8),
    };
    list[idx] = updated;
    await fs.writeFile(VAULT_FILE, JSON.stringify(list, null, 2), "utf8");
    return updated;
  }

  const created: SocietyHazardRecord = {
    id: `soc-${Date.now()}`,
    societyName: input.societyName.trim(),
    locality: input.locality.trim(),
    city: input.city,
    moldReports: input.moldIssue ? 1 : 0,
    pestSeverity: input.pestIssue ? "Moderate" : "Low",
    waterTankerMonthsPerYear: input.tankerMonths,
    waterTankerWindow: input.tankerMonths >= 2 ? "Mar–Jun" : "Minimal",
    avgDepositReturnPct: input.depositReturnedPct,
    avgDepositReturnDays: 21,
    noiseLevel: input.noiseLevel,
    powerBackup: "Tenant Reported",
    reportCount: 1,
    verifiedSubmissions: 1,
    dataOrigin: "Community Verified",
    recentNotes: [note],
  };

  const next = [created, ...list];
  await fs.writeFile(VAULT_FILE, JSON.stringify(next, null, 2), "utf8");
  return created;
}

export async function flagVaultReport(params: {
  reportId: string;
  reason: string;
  userId: string;
  clerkToken?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = createSupabaseAuthClient(params.clerkToken);
  if (!supabase || !/^\d+$/.test(params.reportId)) {
    return { ok: true };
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
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("flatlens_saved_audits")
        .select("id, user_id, saved_at, report_json")
        .eq("user_id", userId)
        .order("saved_at", { ascending: false })
        .limit(50);
      if (!error && data) {
        return data.map((row) => ({
          id: String(row.id),
          userId: row.user_id as string,
          savedAt: row.saved_at as string,
          report: row.report_json as AuditReport,
        }));
      }
    } catch {
      // Fall back to local file store
    }
  }

  await ensureDataDir();
  try {
    const raw = await fs.readFile(SAVED_FILE, "utf8");
    const all = JSON.parse(raw) as SavedAuditEntry[];
    return all.filter((e) => e.userId === userId);
  } catch {
    return [];
  }
}

export async function saveUserAudit(
  userId: string,
  report: AuditReport,
  clerkToken?: string | null
): Promise<SavedAuditEntry> {
  const supabase = createSupabaseAuthClient(clerkToken);
  if (supabase) {
    try {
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

      if (!error && data) {
        return {
          id: String(data.id),
          userId: data.user_id as string,
          savedAt: data.saved_at as string,
          report: data.report_json as AuditReport,
        };
      }
    } catch {
      // Fall back to local file store
    }
  }

  await ensureDataDir();
  let all: SavedAuditEntry[] = [];
  try {
    const raw = await fs.readFile(SAVED_FILE, "utf8");
    all = JSON.parse(raw) as SavedAuditEntry[];
  } catch {
    all = [];
  }
  const deduped = all.filter(
    (item) => !(item.userId === userId && item.report.propertyTitle === report.propertyTitle)
  );
  const entry: SavedAuditEntry = {
    id: `saved-${Date.now()}`,
    userId,
    savedAt: new Date().toISOString(),
    report,
  };
  const next = [entry, ...deduped].slice(0, 50);
  await fs.writeFile(SAVED_FILE, JSON.stringify(next, null, 2), "utf8");
  return entry;
}

export async function deleteSavedAudit(
  userId: string,
  id: string,
  clerkToken?: string | null
): Promise<void> {
  const supabase = createSupabaseAuthClient(clerkToken);
  if (supabase && /^\d+$/.test(id)) {
    try {
      const { error } = await supabase
        .from("flatlens_saved_audits")
        .delete()
        .eq("id", Number(id))
        .eq("user_id", userId);
      if (!error) return;
    } catch {
      // Fall back to local file store
    }
  }

  await ensureDataDir();
  try {
    const raw = await fs.readFile(SAVED_FILE, "utf8");
    const all = JSON.parse(raw) as SavedAuditEntry[];
    const next = all.filter((item) => !(item.userId === userId && item.id === id));
    await fs.writeFile(SAVED_FILE, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Ignore missing file
  }
}
