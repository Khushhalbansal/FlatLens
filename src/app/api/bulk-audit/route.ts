import { NextResponse } from "next/server";
import { runBulkTruthAudit, runPropertyTruthAudit } from "@/lib/audit-engine";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { AuditInput, AuditReport, CityName } from "@/lib/types";
import { parseBulkLines } from "@/lib/url-parser";

export const maxDuration = 60;

const VALID_CITIES = new Set<CityName>([
  "Bengaluru",
  "Mumbai",
  "Delhi NCR",
  "Hyderabad",
  "Pune",
]);

interface BulkRequestBody {
  rawText?: unknown;
  items?: unknown[];
  city?: CityName;
  workplace?: unknown;
}

export async function POST(req: Request) {
  const rl = checkRateLimit(`bulk:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many bulk comparisons. Please wait a minute and retry." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: BulkRequestBody;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    body = parsed as BulkRequestBody;
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body." }, { status: 400 });
  }

  if (body.city !== undefined && !VALID_CITIES.has(body.city)) {
    return NextResponse.json(
      { error: "Unsupported city. Supported: Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune." },
      { status: 400 }
    );
  }

  const city: CityName = body.city || "Bengaluru";
  const workplace = typeof body.workplace === "string" ? body.workplace.slice(0, 300).trim() : "";

  let inputs: AuditInput[] = [];
  if (Array.isArray(body.items)) {
    if (body.items.length === 0) {
      return NextResponse.json(
        { error: "Provide at least 1 listing to bulk-audit." },
        { status: 400 }
      );
    }
    for (const item of body.items.slice(0, 12)) {
      if (!item || typeof item !== "object" || typeof (item as AuditInput).listingInput !== "string") {
        return NextResponse.json(
          { error: "Every item in `items` must include a non-empty string `listingInput`." },
          { status: 400 }
        );
      }
      const typed = item as AuditInput;
      if (!typed.listingInput.trim() || typed.listingInput.length > 4000) {
        return NextResponse.json(
          { error: "Each listingInput must be 1–4,000 characters." },
          { status: 400 }
        );
      }
      inputs.push({
        ...typed,
        listingInput: typed.listingInput.trim(),
        city: typed.city && VALID_CITIES.has(typed.city) ? typed.city : city,
        workplace: typeof typed.workplace === "string" ? typed.workplace.trim() : workplace,
      });
    }
  } else if (typeof body.rawText === "string" && body.rawText.trim()) {
    if (body.rawText.length > 25_000) {
      return NextResponse.json(
        { error: "Bulk text is too large (max 25,000 characters)." },
        { status: 400 }
      );
    }
    inputs = parseBulkLines(body.rawText, city, workplace);
  }

  if (inputs.length === 0) {
    return NextResponse.json(
      { error: "Provide at least 1 listing URL, WhatsApp line, or CSV row to bulk-audit." },
      { status: 400 }
    );
  }

  const streamMode = new URL(req.url).searchParams.get("stream") === "1";

  if (!streamMode) {
    try {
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

  // Streaming NDJSON mode: yields each audited flat live so UI never hits a batch timeout
  const limited = inputs.slice(0, 12);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const writeEvent = (obj: unknown) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
      };

      const reports: AuditReport[] = [];
      for (let i = 0; i < limited.length; i += 2) {
        const chunk = limited.slice(i, i + 2);
        const settled = await Promise.allSettled(
          chunk.map(async (item, offset) => {
            const report = await runPropertyTruthAudit(item);
            return { index: i + offset, report };
          })
        );
        for (let k = 0; k < settled.length; k++) {
          const res = settled[k];
          if (res.status === "fulfilled") {
            reports.push(res.value.report);
            writeEvent({
              type: "report",
              index: res.value.index,
              total: limited.length,
              report: res.value.report,
            });
          } else {
            writeEvent({
              type: "row_error",
              index: i + k,
              listingInput: chunk[k].listingInput.slice(0, 120),
              error: "Audit failed for this row.",
            });
          }
        }
      }

      let winnerId: string | null = null;
      let worstTrapId: string | null = null;
      if (reports.length > 0) {
        const sorted = [...reports].sort((a, b) => {
          const diff = b.truthScore - a.truthScore;
          if (Math.abs(diff) >= 6) return diff;
          return a.monthlyCost.totalTrueMonthly - b.monthlyCost.totalTrueMonthly;
        });
        winnerId = sorted[0].id;
        worstTrapId = sorted[sorted.length - 1].id;
      }

      writeEvent({
        type: "done",
        result: {
          workplace: limited[0]?.workplace || "City Hub",
          city: limited[0]?.city || "Bengaluru",
          auditedAt: new Date().toISOString(),
          winnerId,
          worstTrapId,
          reports,
        },
      });
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
