import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { detectImageMagicBytes, stripImageMetadata } from "@/lib/image-metadata";
import { checkRateLimit } from "@/lib/rate-limit";
import { createSupabaseAuthClient } from "@/lib/supabase";

const MAX_BYTES = 3 * 1024 * 1024;
const MIME_BY_FORMAT = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

export async function POST(req: Request) {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { error: "Sign in to attach mold/seepage photo evidence." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`upload:${userId}`, 15, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many photo uploads. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 3 MB." },
        { status: 400 }
      );
    }

    const rawBytes = new Uint8Array(await file.arrayBuffer());
    const detectedFormat = detectImageMagicBytes(rawBytes);
    if (!detectedFormat) {
      return NextResponse.json(
        { error: "Invalid image content. Only real JPEG, PNG, or WebP files are accepted." },
        { status: 400 }
      );
    }

    // Strip EXIF, GPS location, and camera metadata before publishing
    const cleanBytes = stripImageMetadata(rawBytes, detectedFormat);

    const token = await getToken();
    const supabase = createSupabaseAuthClient(token);
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase Storage session is not configured." },
        { status: 503 }
      );
    }

    const ext = detectedFormat === "jpeg" ? "jpg" : detectedFormat;
    const objectPath = `evidence/${randomUUID()}.${ext}`;

    const { error } = await supabase.storage
      .from("vault-evidence")
      .upload(objectPath, cleanBytes, {
        contentType: MIME_BY_FORMAT[detectedFormat],
        upsert: false,
      });

    if (error) {
      return NextResponse.json(
        { error: `Storage upload failed: ${error.message}` },
        { status: 500 }
      );
    }

    const { data: pub } = supabase.storage
      .from("vault-evidence")
      .getPublicUrl(objectPath);

    return NextResponse.json({ url: pub.publicUrl, metadataStripped: true });
  } catch (err) {
    console.error("Evidence upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload evidence image." },
      { status: 500 }
    );
  }
}
