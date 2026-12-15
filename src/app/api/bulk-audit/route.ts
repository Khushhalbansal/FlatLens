import { NextResponse } from "next/server";
import { runBulkTruthAudit } from "@/lib/audit-engine";
import type { AuditInput, CityName } from "@/lib/types";
import { parseBulkLines } from "@/lib/url-parser";

interface BulkRequestBody {
  rawText?: string;
  items?: AuditInput[];
  city?: CityName;
  workplace?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as BulkRequestBody;
    const city: CityName = body.city || "Bengaluru";
    const workplace = (body.workplace || "Bagmane Tech Park, CV Raman Nagar").trim();

    let inputs: AuditInput[] = [];
    if (Array.isArray(body.items) && body.items.length > 0) {
      inputs = body.items.map((item) => ({
        ...item,
        city: item.city || city,
        workplace: item.workplace || workplace,
      }));
    } else if (body.rawText && body.rawText.trim()) {
      inputs = parseBulkLines(body.rawText, city, workplace);
    }

    if (inputs.length === 0) {
      return NextResponse.json(
        { error: "Provide at least 1 listing URL, WhatsApp line, or CSV row to bulk-audit." },
        { status: 400 }
      );
    }

    const result = await runBulkTruthAudit(inputs);
    return NextResponse.json({ result });
  } catch (err) {
    console.error("Bulk audit error:", err);
    return NextResponse.json(
      { error: "Unable to complete bulk shortlist audit." },
      { status: 500 }
    );
  }
}
