import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { flagVaultReport } from "@/lib/vault-store";

export async function POST(req: Request) {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { error: "Sign in to flag or dispute a society note." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as { reportId?: string; reason?: string };
    const reportId = (body.reportId || "").trim();
    const reason = (body.reason || "").trim();

    if (!reportId || reason.length < 4) {
      return NextResponse.json(
        { error: "Provide a valid report ID and short reason (4+ characters)." },
        { status: 400 }
      );
    }

    const token = await getToken();
    const res = await flagVaultReport({
      reportId,
      reason,
      userId,
      clerkToken: token,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Flag error:", err);
    return NextResponse.json({ error: "Unable to submit flag." }, { status: 500 });
  }
}
