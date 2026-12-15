export interface PhotoForensicReport {
  id: string;
  fileName: string;
  width: number;
  height: number;
  fileSizeKb: number;
  dHash: string;
  duplicateOfFile: string | null;
  flags: Array<{
    severity: "high" | "medium" | "ok";
    label: string;
    detail: string;
  }>;
  previewUrl: string;
}

function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) dist++;
  }
  return dist;
}

export async function analyzeListingPhoto(
  file: File,
  existingHashes: Array<{ fileName: string; dHash: string }>
): Promise<PhotoForensicReport> {
  const previewUrl = URL.createObjectURL(file);
  const img = new Image();
  img.src = previewUrl;

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not decode image"));
  });

  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const fileSizeKb = Math.round(file.size / 1024);

  // Compute 9x8 grayscale perceptual dHash (64 bits)
  const canvas = document.createElement("canvas");
  canvas.width = 9;
  canvas.height = 8;
  const ctx = canvas.getContext("2d");
  let dHash = "0".repeat(64);

  if (ctx) {
    ctx.drawImage(img, 0, 0, 9, 8);
    const data = ctx.getImageData(0, 0, 9, 8).data;
    const bits: string[] = [];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const idxL = (y * 9 + x) * 4;
        const idxR = (y * 9 + x + 1) * 4;
        const lumL = 0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2];
        const lumR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
        bits.push(lumL > lumR ? "1" : "0");
      }
    }
    dHash = bits.join("");
  }

  let duplicateOfFile: string | null = null;
  for (const prev of existingHashes) {
    if (hammingDistance(dHash, prev.dHash) <= 6) {
      duplicateOfFile = prev.fileName;
      break;
    }
  }

  const flags: PhotoForensicReport["flags"] = [];
  const aspect = width / Math.max(1, height);

  if (duplicateOfFile) {
    flags.push({
      severity: "high",
      label: "Recycled / Duplicate Photo Match",
      detail: `Perceptual dHash matches "${duplicateOfFile}" (Hamming <= 6). Brokers often reuse old unit photos.`,
    });
  }

  if (width < 720 || height < 480 || fileSizeKb < 45) {
    flags.push({
      severity: "medium",
      label: "Heavy WhatsApp / Portal Compression",
      detail: `${width}×${height}px (${fileSizeKb} KB). Low-res forward hides wall dampness, cracks, and peeling paint.`,
    });
  }

  if (aspect < 0.62 || aspect > 2.05) {
    flags.push({
      severity: "medium",
      label: aspect < 0.62 ? "Mobile Screenshot Aspect Ratio" : "Ultra-Wide Panorama Distortion",
      detail:
        aspect < 0.62
          ? `Tall ${width}×${height} aspect suggests a cropped phone screenshot rather than an original camera shot.`
          : "Ultra-wide framing exaggerates room depth by 25–40% vs. actual RERA carpet area.",
    });
  }

  if (/whatsapp|screenshot|img[-_]\d{4}/i.test(file.name)) {
    flags.push({
      severity: "medium",
      label: "Generic Forwarded Filename",
      detail: `Filename "${file.name}" suggests a forwarded or screenshot asset—request a live video walkthrough with today's date.`,
    });
  }

  if (flags.length === 0) {
    flags.push({
      severity: "ok",
      label: "Clean Resolution & Framing",
      detail: `${width}×${height}px (${fileSizeKb} KB), standard aspect ratio, unique perceptual hash.`,
    });
  }

  return {
    id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileName: file.name,
    width,
    height,
    fileSizeKb,
    dHash,
    duplicateOfFile,
    flags,
    previewUrl,
  };
}
