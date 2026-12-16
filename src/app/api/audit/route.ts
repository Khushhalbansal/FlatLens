import { NextResponse } from "next/server";
import { runPropertyTruthAudit } from "@/lib/audit-engine";
import type { AuditInput } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<AuditInput>;
    if (!body.listingInput || !body.listingInput.trim()) {
      return NextResponse.json(
        { error: "Please provide a listing URL, society name, or locality." },
        { status: 400 }
      );
    }

    const city = body.city || "Bengaluru";
    const report = await runPropertyTruthAudit({
      listingInput: body.listingInput.trim(),
      workplace: (body.workplace || "").trim(),
      city,
      advertisedRent: body.advertisedRent,
      maintenance: body.maintenance,
      maintenanceIncluded: body.maintenanceIncluded,
      deposit: body.deposit,
      brokerageMonths: body.brokerageMonths,
      claimedMetroMinutes: body.claimedMetroMinutes,
      listingText: body.listingText,
      overrideLat: typeof body.overrideLat === "number" ? body.overrideLat : undefined,
      overrideLng: typeof body.overrideLng === "number" ? body.overrideLng : undefined,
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
