import { NextResponse } from "next/server";
import { scanLeaseAgreement } from "@/lib/lease-scanner";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const rl = checkRateLimit(`lease:${getClientIp(req)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many lease scan requests. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: { text?: unknown; monthlyRent?: unknown };
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    body = parsed as { text?: unknown; monthlyRent?: unknown };
  } catch {
    return NextResponse.json({ error: "Malformed JSON request body." }, { status: 400 });
  }

  if (typeof body.text !== "string") {
    return NextResponse.json(
      { error: "Field `text` must be a string containing lease clauses." },
      { status: 400 }
    );
  }

  const text = body.text.trim();
  if (text.length < 20) {
    return NextResponse.json(
      { error: "Paste at least a few sentences of your rental agreement or broker message." },
      { status: 400 }
    );
  }
  if (text.length > 40_000) {
    return NextResponse.json(
      { error: "Lease text exceeds 40,000 characters." },
      { status: 400 }
    );
  }

  try {
    const monthlyRent =
      typeof body.monthlyRent === "number" && Number.isFinite(body.monthlyRent) && body.monthlyRent >= 3000
        ? body.monthlyRent
        : undefined;
    const analysis = scanLeaseAgreement(text, monthlyRent);
    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("Lease scan error:", err);
    return NextResponse.json({ error: "Lease scan failed." }, { status: 500 });
  }
}
