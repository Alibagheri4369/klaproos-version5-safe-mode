import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { getDb, recordAuditLog, withTransaction } from './db.js';
import { requireAdmin, requireCsrf } from './auth.js';
import { SNAPSHOT_KEYS, getSnapshotPayload } from './cms-seed.js';
import {
  BA_CHROME_DEFAULT,
  GALLERY_CHROME_DEFAULT
} from './cms-defaults.js';
import {
  MAX_UPLOAD_BYTES,
  UPLOADS_DIR,
  isMediaUrlReferenced,
  resolveSafeMediaFile,
  storeUploadedImage
} from './media-storage.js';

const ALLOWED_LANGS = ['nl', 'en', 'fa'];
const ALLOWED_GALLERY_CATS = new Set(['living', 'kitchen', 'bedroom', 'bath', 'workspace']);

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1
  }
});

function cleanStr(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeImageUrl(url) {
  const s = cleanStr(url, 600);
  if (!s) return '';
  if (s.startsWith('/api/media/') || s.startsWith('img/') || s.startsWith('/img/')) {
    return s.includes('..') ? '' : s;
  }
  if (/^https:\/\//i.test(s)) {
    return s;
  }
  return '';
}

function sanitizeLinkUrl(url, fallback = 'consultation.html') {
  const s = cleanStr(url, 400);
  if (!s) return fallback;
  if (/^(javascript|data|vbscript):/i.test(s)) return fallback;
  if (s.startsWith('//')) return fallback;
  return s;
}

function parseJsonSafe(str, fallback) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function normalizeGalleryChrome(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const lang of ALLOWED_LANGS) {
    const def = GALLERY_CHROME_DEFAULT[lang];
    const inLang = src[lang] && typeof src[lang] === 'object' ? src[lang] : {};
    const filters = {};
    const cats = {};
    for (const key of ['all', 'living', 'kitchen', 'bedroom', 'bath', 'workspace']) {
      filters[key] = cleanStr(inLang.filters?.[key] ?? def.filters[key], 60) || def.filters[key];
    }
    for (const key of ['living', 'kitchen', 'bedroom', 'bath', 'workspace']) {
      cats[key] = cleanStr(inLang.cats?.[key] ?? def.cats[key], 60) || def.cats[key];
    }
    out[lang] = {
      eyebrow: cleanStr(inLang.eyebrow ?? def.eyebrow, 100) || def.eyebrow,
      title: cleanStr(inLang.title ?? def.title, 220) || def.title,
      filterAriaLabel: cleanStr(inLang.filterAriaLabel ?? def.filterAriaLabel, 140) || def.filterAriaLabel,
      filters,
      cats,
      ctaText: cleanStr(inLang.ctaText ?? def.ctaText, 120) || def.ctaText,
      ctaUrl: sanitizeLinkUrl(inLang.ctaUrl ?? def.ctaUrl, def.ctaUrl),
      emptyText: cleanStr(inLang.emptyText ?? def.emptyText, 200) || def.emptyText
    };
  }
  return out;
}

function normalizeGalleryI18n(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const lang of ALLOWED_LANGS) {
    const inLang = src[lang] && typeof src[lang] === 'object' ? src[lang] : {};
    out[lang] = {
      label: cleanStr(inLang.label, 140),
      tag: cleanStr(inLang.tag, 240),
      alt: cleanStr(inLang.alt, 180),
      ctaText: cleanStr(inLang.ctaText, 120),
      ctaUrl: sanitizeLinkUrl(inLang.ctaUrl || 'consultation.html', 'consultation.html')
    };
  }
  return out;
}

function normalizeBaChrome(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const lang of ALLOWED_LANGS) {
    const def = BA_CHROME_DEFAULT[lang];
    const inLang = src[lang] && typeof src[lang] === 'object' ? src[lang] : {};
    out[lang] = {
      eyebrow: cleanStr(inLang.eyebrow ?? def.eyebrow, 100) || def.eyebrow,
      title: cleanStr(inLang.title ?? def.title, 220) || def.title,
      lead: cleanStr(inLang.lead ?? def.lead, 500) || def.lead,
      beforeBadge: cleanStr(inLang.beforeBadge ?? def.beforeBadge, 40) || def.beforeBadge,
      afterBadge: cleanStr(inLang.afterBadge ?? def.afterBadge, 40) || def.afterBadge,
      hint: cleanStr(inLang.hint ?? def.hint, 140) || def.hint,
      prevLabel: cleanStr(inLang.prevLabel ?? def.prevLabel, 80) || def.prevLabel,
      nextLabel: cleanStr(inLang.nextLabel ?? def.nextLabel, 80) || def.nextLabel
    };
  }
  return out;
}

function normalizeBaI18n(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const lang of ALLOWED_LANGS) {
    const inLang = src[lang] && typeof src[lang] === 'object' ? src[lang] : {};
    out[lang] = {
      cat: cleanStr(inLang.cat ?? inLang.category, 80),
      title: cleanStr(inLang.title, 180),
      meta: cleanStr(inLang.meta, 120),
      desc: cleanStr(inLang.desc ?? inLang.description, 1200),
      altBefore: cleanStr(inLang.altBefore, 200),
      altAfter: cleanStr(inLang.altAfter, 200),
      aboveText: cleanStr(inLang.aboveText, 300),
      belowText: cleanStr(inLang.belowText, 300),
      beforeLabel: cleanStr(inLang.beforeLabel, 40),
      afterLabel: cleanStr(inLang.afterLabel, 40),
      ctaText: cleanStr(inLang.ctaText, 120),
      ctaSubtext: cleanStr(inLang.ctaSubtext, 160),
      ctaUrl: sanitizeLinkUrl(inLang.ctaUrl || '', '')
    };
  }
  return out;
}

function normalizeBaSnapshotProject(proj) {
  if (!proj || typeof proj !== 'object') return null;
  return {
    ...proj,
    i18n: normalizeBaI18n(proj.i18n)
  };
}

function mapGalleryItemRow(row) {
  return {
    id: row.id,
    category: row.category,
    imageUrl: row.image_url,
    imageMeta: parseJsonSafe(row.image_meta_json, {}),
    i18n: normalizeGalleryI18n(parseJsonSafe(row.i18n_json, {})),
    displayOrder: Number(row.display_order),
    showInAll: Boolean(row.show_in_all),
    isVisible: Boolean(row.is_visible),
    isDefault: Boolean(row.is_default),
    version: Number(row.version || 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapBaProjectRow(row) {
  return {
    id: row.id,
    projectNumber: Number(row.project_number),
    beforeImageUrl: row.before_image_url,
    afterImageUrl: row.after_image_url,
    thumbImageUrl: row.thumb_image_url || '',
    imageMeta: parseJsonSafe(row.image_meta_json, {}),
    i18n: normalizeBaI18n(parseJsonSafe(row.i18n_json, {})),
    displayOrder: Number(row.display_order),
    isVisible: Boolean(row.is_visible),
    version: Number(row.version || 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function getSectionState(db, key, normalizer, fallback) {
  const row = db.prepare('SELECT i18n_json, version, updated_at, updated_by FROM cms_sections WHERE section_key = ?').get(key);
  if (!row) {
    return {
      i18n: normalizer(fallback),
      version: 1,
      updatedAt: new Date().toISOString(),
      updatedBy: 'system'
    };
  }
  return {
    i18n: normalizer(parseJsonSafe(row.i18n_json, fallback)),
    version: Number(row.version || 1),
    updatedAt: row.updated_at,
    updatedBy: row.updated_by || null
  };
}

export function createCmsRouter() {
  const router = express.Router();

  // =========================================================================
  // PUBLIC MEDIA DELIVERY (Safe, strict filename regex, nosniff, immutable)
  // =========================================================================
  router.get('/api/media/:filename', (req, res) => {
    const resolved = resolveSafeMediaFile(req.params.filename);
    if (!resolved) {
      return res.status(404).end();
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(resolved.mimeType);
    return res.sendFile(resolved.filePath);
  });

  // =========================================================================
  // PUBLIC CMS PAYLOAD (Used by index.html, /nl/, /en/, /fa/)
  // =========================================================================
  router.get('/api/cms/public', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const db = getDb();
      const galleryChrome = getSectionState(db, 'gallery_chrome', normalizeGalleryChrome, GALLERY_CHROME_DEFAULT);
      const baChrome = getSectionState(db, 'ba_chrome', normalizeBaChrome, BA_CHROME_DEFAULT);

      const galleryItems = db.prepare(`
        SELECT * FROM gallery_items
        WHERE is_visible = 1
        ORDER BY display_order ASC, created_at ASC
      `).all().map(mapGalleryItemRow);

      const baProjects = db.prepare(`
        SELECT * FROM before_after_projects
        WHERE is_visible = 1
        ORDER BY display_order ASC, project_number ASC
      `).all().map(mapBaProjectRow);

      const langParam = typeof req.query.lang === 'string' && ALLOWED_LANGS.includes(req.query.lang)
        ? req.query.lang
        : null;

      const pickPublicI18n = (i18nMap, lang, keys) => {
        const primary = i18nMap?.[lang] || {};
        const fallbackOrder = [lang === 'nl' ? 'en' : 'nl', 'en', 'fa'];
        const out = { ...primary };
        for (const key of keys) {
          if (!out[key]) {
            for (const fb of fallbackOrder) {
              if (i18nMap?.[fb]?.[key]) {
                out[key] = i18nMap[fb][key];
                break;
              }
            }
          }
        }
        return out;
      };

      return res.json({
        success: true,
        lang: langParam,
        updatedAt: [galleryChrome.updatedAt, baChrome.updatedAt].sort().pop(),
        gallery: {
          chrome: langParam ? galleryChrome.i18n[langParam] : galleryChrome.i18n,
          items: galleryItems.map((item) => ({
            id: item.id,
            category: item.category,
            imageUrl: item.imageUrl,
            displayOrder: item.displayOrder,
            showInAll: item.showInAll,
            i18n: langParam
              ? pickPublicI18n(item.i18n, langParam, ['label', 'tag', 'alt', 'ctaText'])
              : item.i18n
          }))
        },
        beforeAfter: {
          chrome: langParam ? baChrome.i18n[langParam] : baChrome.i18n,
          projects: baProjects.map((p) => ({
            id: p.id,
            projectNumber: p.projectNumber,
            beforeImageUrl: p.beforeImageUrl,
            afterImageUrl: p.afterImageUrl,
            thumbImageUrl: p.thumbImageUrl,
            displayOrder: p.displayOrder,
            i18n: langParam
              ? pickPublicI18n(p.i18n, langParam, ['cat', 'title', 'meta', 'desc', 'altBefore', 'altAfter'])
              : p.i18n
          }))
        }
      });
    } catch (err) {
      console.error('[CMS] Public payload fetch failed:', err);
      return res.status(500).json({ success: false, error: 'Failed to load CMS content.' });
    }
  });

  // =========================================================================
  // ADMIN MEDIA UPLOAD & ASSET MANAGEMENT
  // =========================================================================
  router.post('/api/admin/media/upload', requireAdmin, requireCsrf, (req, res) => {
    uploadMiddleware.single('image')(req, res, async (multerErr) => {
      if (multerErr) {
        if (multerErr.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ success: false, error: 'Image file exceeds the 10 MB size limit.' });
        }
        return res.status(400).json({ success: false, error: multerErr.message || 'Invalid file upload.' });
      }
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ success: false, error: 'Please select an image file to upload.' });
      }
      try {
        const purpose = cleanStr(req.body?.purpose || 'cms', 40);
        const stored = await storeUploadedImage({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          purpose,
          uploadedBy: req.adminUser?.username || 'admin'
        });
        if (!stored.ok) {
          return res.status(stored.status).json({ success: false, error: stored.error });
        }
        console.info(`[CMS AUDIT] media_upload admin=${req.adminUser?.username || 'admin'} assetId=${stored.asset.id} url=${stored.asset.url}`);
        return res.status(201).json({ success: true, asset: stored.asset });
      } catch (err) {
        console.error('[CMS] Upload processing failed:', err);
        return res.status(500).json({ success: false, error: 'Failed to store uploaded image.' });
      }
    });
  });

  router.get('/api/admin/media', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const rows = db.prepare(`
      SELECT id, filename, original_name, mime_type, byte_size, width, height, public_url, purpose, created_at
      FROM media_assets
      ORDER BY created_at DESC
      LIMIT 60
    `).all();
    return res.json({ success: true, assets: rows });
  });

  router.delete('/api/admin/media/:id', requireAdmin, requireCsrf, async (req, res) => {
    const db = getDb();
    const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(req.params.id);
    if (!asset) {
      return res.status(404).json({ success: false, error: 'Media asset not found.' });
    }
    if (isMediaUrlReferenced(asset.public_url)) {
      return res.status(409).json({
        success: false,
        error: 'Cannot delete image because it is currently referenced by content or a default snapshot.'
      });
    }
    const targetPath = path.resolve(UPLOADS_DIR, asset.filename);
    if (targetPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(targetPath)) {
      await fs.promises.unlink(targetPath).catch(() => {});
    }
    db.prepare('DELETE FROM media_assets WHERE id = ?').run(asset.id);
    return res.json({ success: true, deletedId: asset.id });
  });

  // =========================================================================
  // ADMIN GALLERY MANAGEMENT ENDPOINTS
  // =========================================================================
  router.get('/api/admin/gallery', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const db = getDb();
      const chromeState = getSectionState(db, 'gallery_chrome', normalizeGalleryChrome, GALLERY_CHROME_DEFAULT);
      const items = db.prepare(`
        SELECT * FROM gallery_items
        ORDER BY display_order ASC, created_at ASC
      `).all().map(mapGalleryItemRow);

      const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.GALLERY);
      const baselineItems = snapshot?.payload?.items || [];
      const baselineById = new Map(baselineItems.map((it) => [it.id, it]));

      return res.json({
        success: true,
        chrome: chromeState.i18n,
        chromeVersion: chromeState.version,
        chromeUpdatedAt: chromeState.updatedAt,
        chromeDefaults: snapshot?.payload?.chrome || GALLERY_CHROME_DEFAULT,
        items: items.map((it) => ({
          ...it,
          hasDefaultSnapshot: baselineById.has(it.id),
          defaultSnapshot: baselineById.get(it.id) || null
        })),
        snapshotVersion: snapshot?.version || null
      });
    } catch (err) {
      console.error('[CMS] Failed to load admin gallery:', err);
      return res.status(500).json({ success: false, error: 'Failed to load gallery configuration.' });
    }
  });

  router.put('/api/admin/gallery/chrome', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const expectedVersion = body.expectedVersion !== undefined ? Number(body.expectedVersion) : null;
    const normalized = normalizeGalleryChrome(body.chrome || body);
    const now = new Date().toISOString();

    try {
      const result = withTransaction(db, () => {
        const current = db.prepare('SELECT version FROM cms_sections WHERE section_key = ?').get('gallery_chrome');
        if (expectedVersion !== null && current && Number(current.version) !== expectedVersion) {
          return { conflict: true, currentVersion: Number(current.version) };
        }
        const nextVersion = current ? Number(current.version) + 1 : 1;
        db.prepare(`
          INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
          VALUES ('gallery_chrome', ?, ?, ?, ?)
          ON CONFLICT(section_key) DO UPDATE SET
            i18n_json = excluded.i18n_json,
            version = excluded.version,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(JSON.stringify(normalized), nextVersion, now, req.adminUser?.username || 'admin');
        return { conflict: false, version: nextVersion };
      });

      if (result.conflict) {
        return res.status(409).json({
          success: false,
          error: 'Gallery header was modified by another session. Refresh to get the latest version.'
        });
      }

      console.info(`[CMS AUDIT] gallery_chrome_update admin=${req.adminUser?.username || 'admin'} version=${result.version}`);
      return res.json({
        success: true,
        chrome: normalized,
        chromeVersion: result.version,
        updatedAt: now
      });
    } catch (err) {
      console.error('[CMS] Failed to update gallery chrome:', err);
      return res.status(500).json({ success: false, error: 'Failed to save gallery header settings.' });
    }
  });

  router.post('/api/admin/gallery/chrome/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.GALLERY);
    const baselineChrome = normalizeGalleryChrome(snapshot?.payload?.chrome || GALLERY_CHROME_DEFAULT);
    const now = new Date().toISOString();

    try {
      const nextVersion = withTransaction(db, () => {
        const curSec = db.prepare('SELECT version FROM cms_sections WHERE section_key = ?').get('gallery_chrome');
        const ver = curSec ? Number(curSec.version) + 1 : 1;
        db.prepare(`
          INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
          VALUES ('gallery_chrome', ?, ?, ?, ?)
          ON CONFLICT(section_key) DO UPDATE SET
            i18n_json = excluded.i18n_json,
            version = excluded.version,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(JSON.stringify(baselineChrome), ver, now, req.adminUser?.username || 'admin');
        return ver;
      });
      console.info(`[CMS AUDIT] gallery_chrome_restore admin=${req.adminUser?.username || 'admin'} version=${nextVersion}`);
      return res.json({
        success: true,
        chrome: baselineChrome,
        chromeVersion: nextVersion,
        updatedAt: now
      });
    } catch (err) {
      console.error('[CMS] Failed to restore gallery chrome:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore gallery header defaults.' });
    }
  });

  router.post('/api/admin/gallery/items', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const category = ALLOWED_GALLERY_CATS.has(body.category) ? body.category : null;
    const imageUrl = sanitizeImageUrl(body.imageUrl);

    if (!category) {
      return res.status(400).json({ success: false, error: 'Valid category is required.' });
    }
    if (!imageUrl) {
      return res.status(400).json({ success: false, error: 'A valid gallery image URL is required.' });
    }

    const i18n = normalizeGalleryI18n(body.i18n);
    if (!i18n.nl.label && !i18n.en.label && !i18n.fa.label) {
      return res.status(400).json({ success: false, error: 'At least one language title is required.' });
    }

    const id = `custom-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const maxOrder = Number(db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM gallery_items').get()?.m || 0);
    const displayOrder = Number.isInteger(Number(body.displayOrder)) && Number(body.displayOrder) > 0
      ? Number(body.displayOrder)
      : maxOrder + 1;
    const showInAll = body.showInAll ? 1 : 0;
    const isVisible = body.isVisible === false ? 0 : 1;
    const imageMeta = body.imageMeta && typeof body.imageMeta === 'object' ? body.imageMeta : {};

    try {
      withTransaction(db, () => {
        db.prepare(`
          INSERT INTO gallery_items (
            id, category, image_url, image_meta_json, i18n_json,
            display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)
        `).run(
          id,
          category,
          imageUrl,
          JSON.stringify(imageMeta),
          JSON.stringify(i18n),
          displayOrder,
          showInAll,
          isVisible,
          now,
          now
        );
      });

      const created = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id);
      return res.status(201).json({
        success: true,
        item: { ...mapGalleryItemRow(created), hasDefaultSnapshot: false }
      });
    } catch (err) {
      console.error('[CMS] Failed to create gallery item:', err);
      return res.status(500).json({ success: false, error: 'Failed to create gallery item.' });
    }
  });

  router.put('/api/admin/gallery/items/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Gallery item not found.' });
    }

    const body = req.body || {};
    if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== Number(existing.version)) {
      return res.status(409).json({
        success: false,
        error: 'This gallery item was updated elsewhere. Refresh before saving.'
      });
    }

    const category = body.category !== undefined
      ? (ALLOWED_GALLERY_CATS.has(body.category) ? body.category : null)
      : existing.category;
    if (!category) {
      return res.status(400).json({ success: false, error: 'Invalid gallery category.' });
    }

    const imageUrl = body.imageUrl !== undefined ? sanitizeImageUrl(body.imageUrl) : existing.image_url;
    if (!imageUrl) {
      return res.status(400).json({ success: false, error: 'Invalid gallery image URL.' });
    }

    const currentI18n = normalizeGalleryI18n(parseJsonSafe(existing.i18n_json, {}));
    const mergedI18nInput = body.i18n && typeof body.i18n === 'object'
      ? {
          nl: body.i18n.nl !== undefined ? body.i18n.nl : currentI18n.nl,
          en: body.i18n.en !== undefined ? body.i18n.en : currentI18n.en,
          fa: body.i18n.fa !== undefined ? body.i18n.fa : currentI18n.fa
        }
      : currentI18n;
    const i18n = normalizeGalleryI18n(mergedI18nInput);
    const displayOrder = body.displayOrder !== undefined && Number.isFinite(Number(body.displayOrder))
      ? Math.max(1, Math.round(Number(body.displayOrder)))
      : Number(existing.display_order);
    const showInAll = body.showInAll !== undefined ? (body.showInAll ? 1 : 0) : existing.show_in_all;
    const isVisible = body.isVisible !== undefined ? (body.isVisible ? 1 : 0) : existing.is_visible;
    const imageMeta = body.imageMeta !== undefined
      ? (body.imageMeta && typeof body.imageMeta === 'object' ? body.imageMeta : {})
      : parseJsonSafe(existing.image_meta_json, {});
    const now = new Date().toISOString();
    const nextVersion = Number(existing.version || 1) + 1;

    try {
      withTransaction(db, () => {
        db.prepare(`
          UPDATE gallery_items
          SET category = ?, image_url = ?, image_meta_json = ?, i18n_json = ?,
              display_order = ?, show_in_all = ?, is_visible = ?, version = ?, updated_at = ?
          WHERE id = ?
        `).run(
          category,
          imageUrl,
          JSON.stringify(imageMeta),
          JSON.stringify(i18n),
          displayOrder,
          showInAll,
          isVisible,
          nextVersion,
          now,
          existing.id
        );
      });

      const updated = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(existing.id);
      const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.GALLERY);
      const baselineById = new Map((snapshot?.payload?.items || []).map((it) => [it.id, it]));

      console.info(`[CMS AUDIT] gallery_item_update admin=${req.adminUser?.username || 'admin'} itemId=${updated.id} version=${updated.version}`);
      return res.json({
        success: true,
        item: {
          ...mapGalleryItemRow(updated),
          hasDefaultSnapshot: baselineById.has(updated.id),
          defaultSnapshot: baselineById.get(updated.id) || null
        }
      });
    } catch (err) {
      console.error('[CMS] Failed to update gallery item:', err);
      return res.status(500).json({ success: false, error: 'Failed to save gallery item.' });
    }
  });

  router.put('/api/admin/gallery/reorder', requireAdmin, requireCsrf, (req, res) => {
    const order = req.body?.order;
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ success: false, error: 'Order array is required.' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    try {
      withTransaction(db, () => {
        const stmt = db.prepare('UPDATE gallery_items SET display_order = ?, updated_at = ? WHERE id = ?');
        order.forEach((id, idx) => {
          if (typeof id === 'string') {
            stmt.run(idx + 1, now, id);
          }
        });
      });
      return res.json({ success: true });
    } catch (err) {
      console.error('[CMS] Failed to reorder gallery items:', err);
      return res.status(500).json({ success: false, error: 'Failed to reorder gallery items.' });
    }
  });

  router.delete('/api/admin/gallery/items/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Gallery item not found.' });
    }
    if (existing.is_default) {
      return res.status(400).json({
        success: false,
        error: 'Baseline gallery items cannot be permanently deleted; hide them or restore default instead.'
      });
    }
    db.prepare('DELETE FROM gallery_items WHERE id = ?').run(existing.id);
    return res.json({ success: true, deletedId: existing.id });
  });

  router.post('/api/admin/gallery/items/:id/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.GALLERY);
    const baselineItem = snapshot?.payload?.items?.find((it) => it.id === req.params.id);
    if (!baselineItem) {
      return res.status(404).json({ success: false, error: 'No default snapshot exists for this gallery item.' });
    }

    const rawScope = req.body?.scope || 'all';
    const scope = ['all', 'image', 'text'].includes(rawScope) ? rawScope : 'all';
    const now = new Date().toISOString();

    try {
      withTransaction(db, () => {
        const existing = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(baselineItem.id);
        if (existing) {
          const nextImageUrl = scope === 'text' ? existing.image_url : baselineItem.imageUrl;
          const nextImageMeta = scope === 'text'
            ? existing.image_meta_json
            : JSON.stringify({ source: 'baseline-restored' });
          const nextI18n = scope === 'image'
            ? existing.i18n_json
            : JSON.stringify(baselineItem.i18n);
          const nextCategory = scope === 'all' ? baselineItem.category : existing.category;
          const nextOrder = scope === 'all' ? baselineItem.displayOrder : existing.display_order;
          const nextShowInAll = scope === 'all' ? (baselineItem.showInAll ? 1 : 0) : existing.show_in_all;
          const nextVisible = scope === 'all' ? (baselineItem.isVisible ? 1 : 0) : existing.is_visible;

          db.prepare(`
            UPDATE gallery_items
            SET category = ?, image_url = ?, image_meta_json = ?, i18n_json = ?,
                display_order = ?, show_in_all = ?, is_visible = ?, is_default = 1,
                version = ?, updated_at = ?
            WHERE id = ?
          `).run(
            nextCategory,
            nextImageUrl,
            nextImageMeta,
            nextI18n,
            nextOrder,
            nextShowInAll,
            nextVisible,
            Number(existing.version || 1) + 1,
            now,
            baselineItem.id
          );
        } else {
          db.prepare(`
            INSERT INTO gallery_items (
              id, category, image_url, image_meta_json, i18n_json,
              display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
          `).run(
            baselineItem.id,
            baselineItem.category,
            baselineItem.imageUrl,
            JSON.stringify({ source: 'baseline-restored' }),
            JSON.stringify(baselineItem.i18n),
            baselineItem.displayOrder,
            baselineItem.showInAll ? 1 : 0,
            baselineItem.isVisible ? 1 : 0,
            now,
            now
          );
        }
      });

      console.info(`[CMS AUDIT] gallery_item_restore admin=${req.adminUser?.username || 'admin'} itemId=${baselineItem.id} scope=${scope}`);
      const restored = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(baselineItem.id);
      return res.json({
        success: true,
        item: {
          ...mapGalleryItemRow(restored),
          hasDefaultSnapshot: true,
          defaultSnapshot: baselineItem
        }
      });
    } catch (err) {
      console.error('[CMS] Failed to restore gallery item:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore gallery item default.' });
    }
  });

  router.post('/api/admin/gallery/restore-all', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.GALLERY);
    if (!snapshot?.payload) {
      return res.status(500).json({ success: false, error: 'Gallery baseline snapshot is unavailable.' });
    }

    const { chrome, items } = snapshot.payload;
    const now = new Date().toISOString();

    try {
      withTransaction(db, () => {
        const curSec = db.prepare('SELECT version FROM cms_sections WHERE section_key = ?').get('gallery_chrome');
        db.prepare(`
          INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
          VALUES ('gallery_chrome', ?, ?, ?, ?)
          ON CONFLICT(section_key) DO UPDATE SET
            i18n_json = excluded.i18n_json,
            version = excluded.version,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(
          JSON.stringify(chrome),
          curSec ? Number(curSec.version) + 1 : 1,
          now,
          req.adminUser?.username || 'admin'
        );

        db.prepare('DELETE FROM gallery_items').run();
        const insertStmt = db.prepare(`
          INSERT INTO gallery_items (
            id, category, image_url, image_meta_json, i18n_json,
            display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
        `);
        for (const it of items) {
          insertStmt.run(
            it.id,
            it.category,
            it.imageUrl,
            JSON.stringify({ source: 'baseline-restored' }),
            JSON.stringify(it.i18n),
            it.displayOrder,
            it.showInAll ? 1 : 0,
            it.isVisible ? 1 : 0,
            now,
            now
          );
        }
      });

      return res.json({ success: true, restoredCount: items.length });
    } catch (err) {
      console.error('[CMS] Failed to restore entire gallery:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore gallery defaults.' });
    }
  });

  router.post('/api/admin/gallery/items/bulk', requireAdmin, requireCsrf, (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => typeof id === 'string').slice(0, 100) : [];
    const action = cleanStr(String(req.body?.action || ''), 24).toLowerCase();
    if (!ids.length || !['show', 'hide', 'delete'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Valid gallery item IDs and action are required.' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    let affected = 0;

    withTransaction(db, () => {
      for (const id of ids) {
        if (action === 'show') {
          affected += Number(db.prepare('UPDATE gallery_items SET is_visible = 1, version = version + 1, updated_at = ? WHERE id = ?').run(now, id).changes || 0);
        } else if (action === 'hide') {
          affected += Number(db.prepare('UPDATE gallery_items SET is_visible = 0, version = version + 1, updated_at = ? WHERE id = ?').run(now, id).changes || 0);
        } else if (action === 'delete') {
          affected += Number(db.prepare('DELETE FROM gallery_items WHERE id = ? AND is_default = 0').run(id).changes || 0);
        }
      }
    });

    recordAuditLog({
      actor: req.adminUser?.username || 'admin',
      action: `gallery_bulk_${action}`,
      entityType: 'gallery_item',
      entityId: `${affected}-items`,
      details: { action, count: affected }
    });
    return res.json({ success: true, affected });
  });

  // =========================================================================
  // ADMIN BEFORE & AFTER MANAGEMENT ENDPOINTS (Projects 01–12)
  // =========================================================================
  router.get('/api/admin/before-after', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const db = getDb();
      const chromeState = getSectionState(db, 'ba_chrome', normalizeBaChrome, BA_CHROME_DEFAULT);
      const projects = db.prepare(`
        SELECT * FROM before_after_projects
        ORDER BY display_order ASC, project_number ASC
      `).all().map(mapBaProjectRow);

      const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.BEFORE_AFTER);
      const baselineProjects = (snapshot?.payload?.projects || []).map(normalizeBaSnapshotProject).filter(Boolean);
      const baselineById = new Map(baselineProjects.map((p) => [p.id, p]));

      return res.json({
        success: true,
        chrome: chromeState.i18n,
        chromeVersion: chromeState.version,
        chromeUpdatedAt: chromeState.updatedAt,
        chromeDefaults: snapshot?.payload?.chrome || BA_CHROME_DEFAULT,
        projects: projects.map((p) => ({
          ...p,
          hasDefaultSnapshot: baselineById.has(p.id),
          defaultSnapshot: baselineById.get(p.id) || null
        })),
        snapshotVersion: snapshot?.version || null
      });
    } catch (err) {
      console.error('[CMS] Failed to load Before/After config:', err);
      return res.status(500).json({ success: false, error: 'Failed to load Before & After configuration.' });
    }
  });

  router.put('/api/admin/before-after/chrome', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const body = req.body || {};
    const expectedVersion = body.expectedVersion !== undefined ? Number(body.expectedVersion) : null;
    const normalized = normalizeBaChrome(body.chrome || body);
    const now = new Date().toISOString();

    try {
      const result = withTransaction(db, () => {
        const current = db.prepare('SELECT version FROM cms_sections WHERE section_key = ?').get('ba_chrome');
        if (expectedVersion !== null && current && Number(current.version) !== expectedVersion) {
          return { conflict: true, currentVersion: Number(current.version) };
        }
        const nextVersion = current ? Number(current.version) + 1 : 1;
        db.prepare(`
          INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
          VALUES ('ba_chrome', ?, ?, ?, ?)
          ON CONFLICT(section_key) DO UPDATE SET
            i18n_json = excluded.i18n_json,
            version = excluded.version,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(JSON.stringify(normalized), nextVersion, now, req.adminUser?.username || 'admin');
        return { conflict: false, version: nextVersion };
      });

      if (result.conflict) {
        return res.status(409).json({
          success: false,
          error: 'Before & After header was modified elsewhere. Refresh before saving.'
        });
      }

      return res.json({
        success: true,
        chrome: normalized,
        chromeVersion: result.version,
        updatedAt: now
      });
    } catch (err) {
      console.error('[CMS] Failed to update Before/After chrome:', err);
      return res.status(500).json({ success: false, error: 'Failed to save Before & After section settings.' });
    }
  });

  router.post('/api/admin/before-after/chrome/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.BEFORE_AFTER);
    const chrome = snapshot?.payload?.chrome || BA_CHROME_DEFAULT;
    const normalized = normalizeBaChrome(chrome);
    const now = new Date().toISOString();

    try {
      const version = withTransaction(db, () => {
        const current = db.prepare('SELECT version FROM cms_sections WHERE section_key = ?').get('ba_chrome');
        const nextVersion = current ? Number(current.version) + 1 : 1;
        db.prepare(`
          INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
          VALUES ('ba_chrome', ?, ?, ?, ?)
          ON CONFLICT(section_key) DO UPDATE SET
            i18n_json = excluded.i18n_json,
            version = excluded.version,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(JSON.stringify(normalized), nextVersion, now, req.adminUser?.username || 'admin');
        return nextVersion;
      });
      return res.json({
        success: true,
        chrome: normalized,
        chromeVersion: version,
        updatedAt: now
      });
    } catch (err) {
      console.error('[CMS] Failed to restore Before/After chrome:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore Before & After header defaults.' });
    }
  });

  router.put('/api/admin/before-after/projects/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM before_after_projects WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }

    const body = req.body || {};
    if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== Number(existing.version)) {
      return res.status(409).json({
        success: false,
        error: 'This project was updated elsewhere. Refresh to load the latest state.'
      });
    }

    const beforeImageUrl = body.beforeImageUrl !== undefined
      ? sanitizeImageUrl(body.beforeImageUrl)
      : existing.before_image_url;
    const afterImageUrl = body.afterImageUrl !== undefined
      ? sanitizeImageUrl(body.afterImageUrl)
      : existing.after_image_url;
    const thumbImageUrl = body.thumbImageUrl !== undefined
      ? (body.thumbImageUrl ? sanitizeImageUrl(body.thumbImageUrl) : '')
      : existing.thumb_image_url;

    if (!beforeImageUrl || !afterImageUrl) {
      return res.status(400).json({
        success: false,
        error: 'Both valid Before and After image URLs are required.'
      });
    }

    const existingI18n = normalizeBaI18n(parseJsonSafe(existing.i18n_json, {}));
    const mergedI18nInput = body.i18n && typeof body.i18n === 'object'
      ? {
          nl: body.i18n.nl !== undefined ? body.i18n.nl : existingI18n.nl,
          en: body.i18n.en !== undefined ? body.i18n.en : existingI18n.en,
          fa: body.i18n.fa !== undefined ? body.i18n.fa : existingI18n.fa
        }
      : existingI18n;
    const i18n = normalizeBaI18n(mergedI18nInput);

    const projectNumber = body.projectNumber !== undefined && Number.isFinite(Number(body.projectNumber))
      ? Math.max(1, Math.min(99, Math.round(Number(body.projectNumber))))
      : Number(existing.project_number);
    const displayOrder = body.displayOrder !== undefined && Number.isFinite(Number(body.displayOrder))
      ? Math.max(1, Math.round(Number(body.displayOrder)))
      : Number(existing.display_order);
    const isVisible = body.isVisible !== undefined ? (body.isVisible ? 1 : 0) : existing.is_visible;
    const imageMeta = body.imageMeta !== undefined
      ? (body.imageMeta && typeof body.imageMeta === 'object' ? body.imageMeta : {})
      : parseJsonSafe(existing.image_meta_json, {});
    const now = new Date().toISOString();
    const nextVersion = Number(existing.version || 1) + 1;

    try {
      withTransaction(db, () => {
        db.prepare(`
          UPDATE before_after_projects
          SET project_number = ?, before_image_url = ?, after_image_url = ?, thumb_image_url = ?,
              image_meta_json = ?, i18n_json = ?, display_order = ?, is_visible = ?,
              version = ?, updated_at = ?
          WHERE id = ?
        `).run(
          projectNumber,
          beforeImageUrl,
          afterImageUrl,
          thumbImageUrl,
          JSON.stringify(imageMeta),
          JSON.stringify(i18n),
          displayOrder,
          isVisible,
          nextVersion,
          now,
          existing.id
        );
      });

      console.info(`[CMS AUDIT] ba_project_update admin=${req.adminUser?.username || 'admin'} projectId=${existing.id} version=${nextVersion}`);
      const updated = db.prepare('SELECT * FROM before_after_projects WHERE id = ?').get(existing.id);
      const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.BEFORE_AFTER);
      const baselineProj = normalizeBaSnapshotProject(snapshot?.payload?.projects?.find((p) => p.id === updated.id));
      return res.json({
        success: true,
        project: {
          ...mapBaProjectRow(updated),
          hasDefaultSnapshot: Boolean(baselineProj),
          defaultSnapshot: baselineProj
        }
      });
    } catch (err) {
      console.error('[CMS] Failed to update Before/After project:', err);
      return res.status(500).json({ success: false, error: 'Failed to save Before & After project.' });
    }
  });

  router.put('/api/admin/before-after/reorder', requireAdmin, requireCsrf, (req, res) => {
    const order = req.body?.order;
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ success: false, error: 'Order array is required.' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    try {
      withTransaction(db, () => {
        const stmt = db.prepare('UPDATE before_after_projects SET display_order = ?, updated_at = ? WHERE id = ?');
        order.forEach((id, idx) => {
          if (typeof id === 'string') {
            stmt.run(idx + 1, now, id);
          }
        });
      });
      return res.json({ success: true });
    } catch (err) {
      console.error('[CMS] Failed to reorder Before/After projects:', err);
      return res.status(500).json({ success: false, error: 'Failed to reorder projects.' });
    }
  });

  router.post('/api/admin/before-after/projects/:id/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.BEFORE_AFTER);
    const baselineProj = snapshot?.payload?.projects?.find((p) => p.id === req.params.id);
    if (!baselineProj) {
      return res.status(404).json({ success: false, error: 'Default snapshot not found for this project.' });
    }

    const rawScope = req.body?.scope || 'all';
    const scope = ['all', 'beforeImage', 'afterImage', 'thumbImage', 'text'].includes(rawScope) ? rawScope : 'all';
    const now = new Date().toISOString();

    try {
      withTransaction(db, () => {
        const existing = db.prepare('SELECT * FROM before_after_projects WHERE id = ?').get(baselineProj.id);
        if (existing) {
          const nextNum = scope === 'all' ? baselineProj.projectNumber : existing.project_number;
          const nextBefore = (scope === 'all' || scope === 'beforeImage') ? baselineProj.beforeImageUrl : existing.before_image_url;
          const nextAfter = (scope === 'all' || scope === 'afterImage') ? baselineProj.afterImageUrl : existing.after_image_url;
          const nextThumb = (scope === 'all' || scope === 'thumbImage') ? (baselineProj.thumbImageUrl || '') : existing.thumb_image_url;
          const nextI18n = (scope === 'all' || scope === 'text') ? JSON.stringify(baselineProj.i18n) : existing.i18n_json;
          const nextOrder = scope === 'all' ? baselineProj.displayOrder : existing.display_order;
          const nextVisible = scope === 'all' ? (baselineProj.isVisible ? 1 : 0) : existing.is_visible;

          db.prepare(`
            UPDATE before_after_projects
            SET project_number = ?, before_image_url = ?, after_image_url = ?, thumb_image_url = ?,
                image_meta_json = ?, i18n_json = ?, display_order = ?, is_visible = ?,
                version = ?, updated_at = ?
            WHERE id = ?
          `).run(
            nextNum,
            nextBefore,
            nextAfter,
            nextThumb,
            scope === 'all' ? JSON.stringify({ source: 'baseline-restored' }) : existing.image_meta_json,
            nextI18n,
            nextOrder,
            nextVisible,
            Number(existing.version || 1) + 1,
            now,
            baselineProj.id
          );
        } else {
          db.prepare(`
            INSERT INTO before_after_projects (
              id, project_number, before_image_url, after_image_url, thumb_image_url,
              image_meta_json, i18n_json, display_order, is_visible, version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
          `).run(
            baselineProj.id,
            baselineProj.projectNumber,
            baselineProj.beforeImageUrl,
            baselineProj.afterImageUrl,
            baselineProj.thumbImageUrl || '',
            JSON.stringify({ source: 'baseline-restored' }),
            JSON.stringify(baselineProj.i18n),
            baselineProj.displayOrder,
            baselineProj.isVisible ? 1 : 0,
            now,
            now
          );
        }
      });

      console.info(`[CMS AUDIT] ba_project_restore admin=${req.adminUser?.username || 'admin'} projectId=${baselineProj.id} scope=${scope}`);
      const restored = db.prepare('SELECT * FROM before_after_projects WHERE id = ?').get(baselineProj.id);
      return res.json({ success: true, project: { ...mapBaProjectRow(restored), defaultSnapshot: normalizeBaSnapshotProject(baselineProj) } });
    } catch (err) {
      console.error('[CMS] Failed to restore Before/After project:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore project default.' });
    }
  });

  router.post('/api/admin/before-after/restore-all', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const snapshot = getSnapshotPayload(SNAPSHOT_KEYS.BEFORE_AFTER);
    if (!snapshot?.payload) {
      return res.status(500).json({ success: false, error: 'Before & After baseline snapshot is unavailable.' });
    }

    const { chrome, projects } = snapshot.payload;
    const now = new Date().toISOString();

    try {
      withTransaction(db, () => {
        const curSec = db.prepare('SELECT version FROM cms_sections WHERE section_key = ?').get('ba_chrome');
        db.prepare(`
          INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
          VALUES ('ba_chrome', ?, ?, ?, ?)
          ON CONFLICT(section_key) DO UPDATE SET
            i18n_json = excluded.i18n_json,
            version = excluded.version,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(
          JSON.stringify(chrome),
          curSec ? Number(curSec.version) + 1 : 1,
          now,
          req.adminUser?.username || 'admin'
        );

        db.prepare('DELETE FROM before_after_projects').run();
        const insertStmt = db.prepare(`
          INSERT INTO before_after_projects (
            id, project_number, before_image_url, after_image_url, thumb_image_url,
            image_meta_json, i18n_json, display_order, is_visible, version, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        `);
        for (const proj of projects) {
          insertStmt.run(
            proj.id,
            proj.projectNumber,
            proj.beforeImageUrl,
            proj.afterImageUrl,
            proj.thumbImageUrl || '',
            JSON.stringify({ source: 'baseline-restored' }),
            JSON.stringify(proj.i18n),
            proj.displayOrder,
            proj.isVisible ? 1 : 0,
            now,
            now
          );
        }
      });

      console.info(`[CMS AUDIT] ba_restore_all admin=${req.adminUser?.username || 'admin'} count=${projects.length}`);
      return res.json({ success: true, restoredCount: projects.length });
    } catch (err) {
      console.error('[CMS] Failed to restore all Before/After projects:', err);
      return res.status(500).json({ success: false, error: 'Failed to restore all Before & After projects.' });
    }
  });

  return router;
}
