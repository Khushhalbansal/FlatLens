import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { moderateTenantNote } from "@/lib/moderation";
import type { CityName, SocietyHazardRecord } from "@/lib/types";
import { addVaultReport, readVaultSocieties } from "@/lib/vault-store";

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

  try {
    const clerkToken = await getToken();
    const body = (await req.json()) as {
      societyName?: string;
      locality?: string;
      city?: CityName;
      moldIssue?: boolean;
      pestIssue?: boolean;
      tankerMonths?: number;
      depositReturnedPct?: number;
      noiseLevel?: SocietyHazardRecord["noiseLevel"];
      comment?: string;
      evidenceUrls?: string[];
    };

    if (!body.societyName?.trim() || !body.locality?.trim() || !body.comment?.trim()) {
      return NextResponse.json(
        { error: "Society name, locality, and tenant notes are required." },
        { status: 400 }
      );
    }

    const mod = moderateTenantNote(body.comment);
    if (!mod.allowed) {
      return NextResponse.json(
        { error: mod.blockReason || "Submission rejected by moderation rules." },
        { status: 400 }
      );
    }

    const safeEvidence = Array.isArray(body.evidenceUrls)
      ? body.evidenceUrls
          .filter((u) => typeof u === "string" && /^https:\/\//.test(u))
          .slice(0, 3)
      : [];

    const updated = await addVaultReport({
      societyName: body.societyName,
      locality: body.locality,
      city: body.city || "Bengaluru",
      moldIssue: Boolean(body.moldIssue),
      pestIssue: Boolean(body.pestIssue),
      tankerMonths: Math.max(0, Math.min(12, Number(body.tankerMonths ?? 0))),
      depositReturnedPct: Math.max(0, Math.min(100, Number(body.depositReturnedPct ?? 90))),
      noiseLevel: body.noiseLevel || "Moderate",
      comment: mod.sanitizedText,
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
    return NextResponse.json({ error: "Failed to save report." }, { status: 500 });
  }
}
