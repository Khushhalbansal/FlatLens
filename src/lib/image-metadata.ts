export type SafeImageFormat = "jpeg" | "png" | "webp";

export function detectImageMagicBytes(bytes: Uint8Array): SafeImageFormat | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  const out: number[] = [0xff, 0xd8];
  let i = 2;
  while (i + 1 < bytes.length) {
    if (bytes[i] !== 0xff) break;
    while (i < bytes.length && bytes[i] === 0xff) i++;
    if (i >= bytes.length) break;
    const marker = bytes[i++];
    if (marker === 0xd9) {
      out.push(0xff, 0xd9);
      break;
    }
    // Start of Scan: copy compressed entropy payload verbatim
    if (marker === 0xda) {
      out.push(0xff, 0xda, ...bytes.slice(i));
      return new Uint8Array(out);
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(0xff, marker);
      continue;
    }
    if (i + 1 >= bytes.length) break;
    const segLen = (bytes[i] << 8) | bytes[i + 1];
    if (segLen < 2 || i + segLen > bytes.length) break;
    // Drop APP1..APP15 (EXIF/GPS/XMP/IPTC/ICC) and COM (0xFE); keep APP0 (JFIF) + image tables
    const isPrivacyMeta = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isPrivacyMeta) {
      out.push(0xff, marker, ...bytes.slice(i, i + segLen));
    }
    i += segLen;
  }
  return out.length > 4 ? new Uint8Array(out) : bytes;
}

function stripPngMetadata(bytes: Uint8Array): Uint8Array {
  const out: number[] = [...bytes.slice(0, 8)];
  let i = 8;
  const DROP_CHUNKS = new Set(["eXIf", "tEXt", "zTXt", "iTXt"]);
  while (i + 12 <= bytes.length) {
    const len = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
    const total = 12 + len;
    if (i + total > bytes.length) break;
    const tag = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
    if (!DROP_CHUNKS.has(tag)) {
      out.push(...bytes.slice(i, i + total));
    }
    i += total;
    if (tag === "IEND") break;
  }
  return out.length > 16 ? new Uint8Array(out) : bytes;
}

function stripWebpMetadata(bytes: Uint8Array): Uint8Array {
  const keptChunks: Uint8Array[] = [];
  let i = 12;
  let dropped = false;
  while (i + 8 <= bytes.length) {
    const tag = String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
    const size =
      (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
    const padded = size + (size & 1);
    const total = 8 + padded;
    if (i + total > bytes.length) break;
    if (tag === "EXIF" || tag === "XMP ") {
      dropped = true;
    } else {
      keptChunks.push(bytes.slice(i, i + total));
    }
    i += total;
  }
  if (!dropped || keptChunks.length === 0) return bytes;
  const bodyLen = keptChunks.reduce((s, c) => s + c.length, 0);
  const res = new Uint8Array(12 + bodyLen);
  res.set(bytes.slice(0, 12), 0);
  const riffSize = 4 + bodyLen;
  res[4] = riffSize & 0xff;
  res[5] = (riffSize >> 8) & 0xff;
  res[6] = (riffSize >> 16) & 0xff;
  res[7] = (riffSize >> 24) & 0xff;
  let off = 12;
  for (const ch of keptChunks) {
    res.set(ch, off);
    off += ch.length;
  }
  return res;
}

export function stripImageMetadata(bytes: Uint8Array, format: SafeImageFormat): Uint8Array {
  if (format === "jpeg") return stripJpegMetadata(bytes);
  if (format === "png") return stripPngMetadata(bytes);
  return stripWebpMetadata(bytes);
}
