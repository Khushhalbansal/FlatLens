import { NextResponse } from "next/server";
import { detectImageMagicBytes } from "@/lib/image-metadata";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

// Safe image proxy limited strictly to public Indian real-estate listing CDNs for client dHash forensics
const ALLOWED_IMAGE_HOST_RE =
  /(?:^|\.)(?:nobroker\.in|99acres\.com|staticmb\.com|magicbricks\.com|housingcdn\.com|n7net\.in|squareyards\.com|cloudfront\.net|amazonaws\.com)$/i;

const MAX_BYTES = 2 * 1024 * 1024;
const MIME_BY_FORMAT = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

export async function GET(req: Request) {
  const rl = checkRateLimit(`photo-proxy:${getClientIp(req)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const rawUrl = new URL(req.url).searchParams.get("url") || "";
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid image URL." }, { status: 400 });
  }

  if (parsed.protocol !== "https:" || !ALLOWED_IMAGE_HOST_RE.test(parsed.hostname)) {
    return NextResponse.json({ error: "Image host not allowlisted." }, { status: 400 });
  }

  try {
    const res = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(4000),
      redirect: "follow",
      headers: { "User-Agent": "FlatLens-PhotoForensics/1.0" },
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Image fetch failed." }, { status: 502 });
    }
    const finalHost = new URL(res.url).hostname;
    if (!ALLOWED_IMAGE_HOST_RE.test(finalHost)) {
      return NextResponse.json({ error: "Redirect target not allowlisted." }, { status: 400 });
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_BYTES) {
      return NextResponse.json({ error: "Image size out of bounds." }, { status: 413 });
    }
    const fmt = detectImageMagicBytes(buf);
    if (!fmt) {
      return NextResponse.json({ error: "Not a valid JPEG/PNG/WebP image." }, { status: 415 });
    }
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": MIME_BY_FORMAT[fmt],
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to fetch listing photo." }, { status: 502 });
  }
}
