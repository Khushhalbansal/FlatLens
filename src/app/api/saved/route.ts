import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { AuditReport } from "@/lib/types";
import { deleteSavedAudit, readSavedAudits, saveUserAudit } from "@/lib/vault-store";

export async function GET() {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json({ saved: [] });
  }
  const clerkToken = await getToken();
  const saved = await readSavedAudits(userId, clerkToken);
  return NextResponse.json({ saved });
}

export async function POST(req: Request) {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { error: "Sign in to save audits to your FlatLens shortlist." },
      { status: 401 }
    );
  }
  try {
    const body = (await req.json()) as { report?: AuditReport };
    if (!body.report) {
      return NextResponse.json({ error: "Missing audit report." }, { status: 400 });
    }
    const clerkToken = await getToken();
    const entry = await saveUserAudit(userId, body.report, clerkToken);
    return NextResponse.json({ entry });
  } catch (err) {
    console.error("Saved POST error:", err);
    return NextResponse.json({ error: "Failed to save audit." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  const clerkToken = await getToken();
  await deleteSavedAudit(userId, id, clerkToken);
  return NextResponse.json({ ok: true });
}
