import { NextResponse } from "next/server";
import { scanLeaseAgreement } from "@/lib/lease-scanner";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { text?: string };
    const text = (body.text || "").trim();
    if (text.length < 20) {
      return NextResponse.json(
        { error: "Paste at least a few sentences of your rental agreement or broker message." },
        { status: 400 }
      );
    }
    const analysis = scanLeaseAgreement(text);
    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("Lease scan error:", err);
    return NextResponse.json({ error: "Lease scan failed." }, { status: 500 });
  }
}
