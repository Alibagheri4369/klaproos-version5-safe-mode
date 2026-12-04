/* Media storage for Pages Functions — KV-backed port of server/media-storage.js.
   Replaces sharp + node:fs with:
     - image format detection from magic bytes
     - image dimensions parsed from container headers (PNG / JPEG / WebP)
     - object storage via the Workers KV binding env.MEDIA_KV (edge-cached, binary-safe)
*/

import { run } from './db.js';
import { randomUuid } from './crypto.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_FORMAT_MIME = new Map([
  ['webp', { ext: '.webp', mime: 'image/webp' }],
  ['jpeg', { ext: '.jpg', mime: 'image/jpeg' }],
  ['png', { ext: '.png', mime: 'image/png' }],
  ['avif', { ext: '.avif', mime: 'image/avif' }]
]);

const SAFE_FILENAME_RE = /^[a-z0-9][a-z0-9._-]{3,120}\.(webp|jpg|jpeg|png|avif)$/i;

const EXT_TO_MIME = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  avif: 'image/avif'
};

function getMimeFromExt(filename) {
  const lower = String(filename || '').toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot + 1) : '';
  return EXT_TO_MIME[ext] || 'application/octet-stream';
}

/** Detect image format from magic bytes. Returns 'png'|'jpeg'|'webp'|'avif' or null. */
function detectImageFormat(bytes) {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  // WebP: "RIFF"....(4 bytes size)...."WEBP"
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'webp';
  }
  // AVIF: ISO BMFF with "ftyp" brand at offset 4
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === 'avif' || brand === 'avis') return 'avif';
  }
  return null;
}

/** Parse intrinsic dimensions from image headers. Returns { width, height } (0 when unknown). */
function readImageDimensions(bytes, format) {
  try {
    if (format === 'png') {
      if (bytes.length < 24) return { width: 0, height: 0 };
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return { width: dv.getUint32(16), height: dv.getUint32(20) };
    }
    if (format === 'jpeg') {
      let off = 2;
      while (off + 9 < bytes.length) {
        if (bytes[off] !== 0xff) {
          off += 1;
          continue;
        }
        const marker = bytes[off + 1];
        // SOF0..SOF15 except DHT (C4), JPG (C8), DAC (CC)
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          const height = (bytes[off + 5] << 8) | bytes[off + 6];
          const width = (bytes[off + 7] << 8) | bytes[off + 8];
          return { width, height };
        }
        const segLen = (bytes[off + 2] << 8) | bytes[off + 3];
        if (segLen < 2) break;
        off += 2 + segLen;
      }
      return { width: 0, height: 0 };
    }
    if (format === 'webp') {
      const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
      if (chunk === 'VP8 ') {
        const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
        const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
        return { width, height };
      }
      if (chunk === 'VP8L') {
        const b = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8X') {
        const width = (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)) + 1;
        const height = (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) + 1;
        return { width, height };
      }
      return { width: 0, height: 0 };
    }
    return { width: 0, height: 0 };
  } catch {
    return { width: 0, height: 0 };
  }
}

/**
 * Validate a media filename and return its KV key + mime type.
 * Returns null when the filename is unsafe or malformed.
 */
export function resolveSafeMediaFile(filename) {
  const raw = String(filename || '').trim();
  if (!SAFE_FILENAME_RE.test(raw) || raw.includes('..') || raw.includes('/') || raw.includes('\\')) {
    return null;
  }
  return { key: raw, mimeType: getMimeFromExt(raw) };
}

/**
 * Store an uploaded image in KV and record it in D1 media_assets.
 * @param {{buffer: Uint8Array, originalName?: string, purpose?: string, uploadedBy?: string}} input
 */
export async function storeUploadedImage(env, { buffer, originalName = '', purpose = 'cms', uploadedBy = 'admin' } = {}) {
  if (!buffer || buffer.length === 0) {
    return { ok: false, status: 400, error: 'Empty image buffer.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, error: 'Image file exceeds 10 MB limit.' };
  }

  const format = detectImageFormat(buffer);
  if (!format) {
    return { ok: false, status: 400, error: 'Only WebP, JPEG, PNG, and AVIF images are allowed.' };
  }
  const formatInfo = ALLOWED_FORMAT_MIME.get(format);
  if (!formatInfo) {
    return { ok: false, status: 400, error: 'Only WebP, JPEG, PNG, and AVIF images are allowed.' };
  }

  const { width, height } = readImageDimensions(buffer, format);

  const id = randomUuid();
  const safePurpose = String(purpose || 'cms').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24) || 'cms';
  const filename = `${safePurpose}-${Date.now()}-${id.slice(0, 8)}${formatInfo.ext}`;
  const publicUrl = `/api/media/${filename}`;
  const cleanOriginal = String(originalName || filename).replace(/[\u0000-\u001f]/g, '').slice(0, 180);
  const now = new Date().toISOString();

  await env.MEDIA_KV.put(filename, buffer, {
    metadata: {
      contentType: formatInfo.mime,
      cacheControl: 'public, max-age=31536000, immutable',
      originalName: cleanOriginal,
      uploadedBy: String(uploadedBy || 'admin').slice(0, 80)
    }
  });

  await run(
    env,
    `INSERT INTO media_assets (
       id, filename, original_name, mime_type, byte_size, width, height,
       public_url, purpose, uploaded_by, folder, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    filename,
    cleanOriginal,
    formatInfo.mime,
    buffer.length,
    width,
    height,
    publicUrl,
    safePurpose,
    String(uploadedBy || 'admin').slice(0, 80),
    safePurpose,
    now
  );

  return {
    ok: true,
    asset: {
      id,
      filename,
      originalName: cleanOriginal,
      mimeType: formatInfo.mime,
      byteSize: buffer.length,
      width,
      height,
      url: publicUrl,
      publicUrl,
      purpose: safePurpose,
      createdAt: now
    }
  };
}
