import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getDb, withTransaction } from './db.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const UPLOADS_DIR = path.resolve(process.cwd(), process.env.KLAPROOS_UPLOADS_DIR || 'uploads/cms');

const ALLOWED_FORMAT_MIME = new Map([
  ['webp', { ext: '.webp', mime: 'image/webp' }],
  ['jpeg', { ext: '.jpg', mime: 'image/jpeg' }],
  ['png', { ext: '.png', mime: 'image/png' }],
  ['avif', { ext: '.avif', mime: 'image/avif' }],
  ['heif', { ext: '.avif', mime: 'image/avif' }]
]);

const SAFE_FILENAME_RE = /^[a-z0-9][a-z0-9._-]{3,120}\.(webp|jpg|jpeg|png|avif)$/i;

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function getMimeFromExt(filename) {
  const lower = String(filename || '').toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.avif')) return 'image/avif';
  return 'application/octet-stream';
}

export function resolveSafeMediaFile(filename) {
  const raw = String(filename || '').trim();
  if (!SAFE_FILENAME_RE.test(raw) || raw.includes('..') || raw.includes('/') || raw.includes('\\')) {
    return null;
  }
  ensureUploadsDir();
  const resolved = path.resolve(UPLOADS_DIR, raw);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return null;
  }
  return {
    filePath: resolved,
    mimeType: getMimeFromExt(raw)
  };
}

export async function storeUploadedImage({ buffer, originalName = '', purpose = 'cms', uploadedBy = 'admin' }) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, status: 400, error: 'Empty image buffer.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, error: 'Image file exceeds 10 MB limit.' };
  }

  let metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: 100_000_000 }).metadata();
  } catch {
    return { ok: false, status: 400, error: 'Invalid or unsupported image file.' };
  }

  const formatInfo = metadata?.format ? ALLOWED_FORMAT_MIME.get(metadata.format.toLowerCase()) : null;
  if (!formatInfo) {
    return { ok: false, status: 400, error: 'Only WebP, JPEG, PNG, and AVIF images are allowed.' };
  }

  ensureUploadsDir();

  const id = crypto.randomUUID();
  const safePurpose = String(purpose || 'cms').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24) || 'cms';
  const filename = `${safePurpose}-${Date.now()}-${id.slice(0, 8)}${formatInfo.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);

  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    return { ok: false, status: 400, error: 'Unsafe destination filename.' };
  }

  await fs.promises.writeFile(targetPath, buffer);

  const publicUrl = `/api/media/${filename}`;
  const cleanOriginal = String(originalName || filename).replace(/[\u0000-\u001f]/g, '').slice(0, 180);
  const now = new Date().toISOString();
  const width = Number(metadata.width || 0);
  const height = Number(metadata.height || 0);

  const db = getDb();
  withTransaction(db, () => {
    db.prepare(`
      INSERT INTO media_assets (
        id, filename, original_name, mime_type, byte_size, width, height,
        public_url, purpose, uploaded_by, folder, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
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
  });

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

function normalizeUrlVariants(url) {
  const raw = String(url || '').trim();
  if (!raw) return [];
  const variants = new Set([raw]);
  if (raw.startsWith('/')) {
    variants.add(raw.slice(1));
  } else if (!/^https?:\/\//i.test(raw)) {
    variants.add('/' + raw);
  }
  return Array.from(variants);
}

function textContainsAnyVariant(haystack, variants) {
  if (!haystack || typeof haystack !== 'string') return false;
  return variants.some((v) => haystack.includes(v));
}

export function getMediaUsageReferences(publicUrl) {
  const variants = normalizeUrlVariants(publicUrl);
  if (variants.length === 0) return [];

  const db = getDb();
  const refs = [];

  try {
    const galleryRows = db.prepare('SELECT id, image_url FROM gallery_items').all();
    for (const row of galleryRows) {
      if (variants.includes(row.image_url)) {
        refs.push({ type: 'gallery', id: row.id, label: `Gallery: ${row.id}` });
      }
    }
  } catch (_) {}

  try {
    const baRows = db.prepare('SELECT id, project_number, before_image_url, after_image_url, thumb_image_url FROM before_after_projects').all();
    for (const row of baRows) {
      if (
        variants.includes(row.before_image_url) ||
        variants.includes(row.after_image_url) ||
        variants.includes(row.thumb_image_url)
      ) {
        refs.push({ type: 'before_after', id: row.id, label: `Before & After #${row.project_number}` });
      }
    }
  } catch (_) {}

  try {
    const globalRows = db.prepare('SELECT setting_key, draft_json, published_json FROM cms_global_settings').all();
    for (const row of globalRows) {
      if (textContainsAnyVariant(row.draft_json, variants) || textContainsAnyVariant(row.published_json, variants)) {
        refs.push({ type: 'global', id: row.setting_key, label: `Global: ${row.setting_key}` });
      }
    }
  } catch (_) {}

  try {
    const pageRows = db.prepare('SELECT page_key, seo_draft_json, seo_published_json FROM cms_pages').all();
    for (const row of pageRows) {
      if (textContainsAnyVariant(row.seo_draft_json, variants) || textContainsAnyVariant(row.seo_published_json, variants)) {
        refs.push({ type: 'page_seo', id: row.page_key, label: `SEO: ${row.page_key}` });
      }
    }
  } catch (_) {}

  try {
    const secRows = db.prepare('SELECT id, page_key, section_key, title_label, draft_json, published_json FROM cms_page_sections WHERE is_deleted = 0').all();
    for (const row of secRows) {
      if (textContainsAnyVariant(row.draft_json, variants) || textContainsAnyVariant(row.published_json, variants)) {
        refs.push({ type: 'page_section', id: row.id, label: `${row.page_key} · ${row.title_label || row.section_key}` });
      }
    }
  } catch (_) {}

  try {
    const colRows = db.prepare('SELECT id, collection_key, item_key, draft_json, published_json FROM cms_collections WHERE is_deleted = 0').all();
    for (const row of colRows) {
      if (textContainsAnyVariant(row.draft_json, variants) || textContainsAnyVariant(row.published_json, variants)) {
        refs.push({ type: 'collection', id: row.id, label: `${row.collection_key}: ${row.item_key}` });
      }
    }
  } catch (_) {}

  return refs;
}

export function isMediaUrlReferenced(publicUrl) {
  return getMediaUsageReferences(publicUrl).length > 0;
}
