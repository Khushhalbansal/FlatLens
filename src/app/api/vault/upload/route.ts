import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { createSupabaseAuthClient } from "@/lib/supabase";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 3 * 1024 * 1024;

export async function POST(req: Request) {
  const { isAuthenticated, userId, getToken } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { error: "Sign in to attach mold/seepage photo evidence." },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, or WebP images are supported." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 3 MB or smaller." },
        { status: 400 }
      );
    }

    const token = await getToken();
    const supabase = createSupabaseAuthClient(token);
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase Storage is not configured." },
        { status: 500 }
      );
    }

    const ext =
      file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const objectPath = `${userId.slice(-10)}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error } = await supabase.storage
      .from("vault-evidence")
      .upload(objectPath, bytes, {
        contentType: file.type,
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

    return NextResponse.json({ url: pub.publicUrl });
  } catch (err) {
    console.error("Evidence upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload evidence image." },
      { status: 500 }
    );
  }
}
