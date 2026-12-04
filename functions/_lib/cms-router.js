/* Cloudflare Pages Functions port of server/cms-router.js.
   Express router -> Web-standard handler using D1 (env.DB) + KV (env.MEDIA_KV).

   Usage from the central dispatcher:
     import { handleCms } from '../_lib/cms-router.js';
     const res = await handleCms(ctx);   // returns Response, or null when the path is not a CMS media/gallery/BA route
*/

import { json, noStore, getClientIp } from './http.js';
import { requireAdmin, requireCsrf } from './auth.js';
import { first, all, run, recordAuditLog, parseJsonSafe } from './db.js';
import { randomUuid } from './crypto.js';
import { SNAPSHOT_KEYS, getSnapshotPayload } from './cms-seed.js';
import { BA_CHROME_DEFAULT, GALLERY_CHROME_DEFAULT } from './cms-defaults.js';
import { getMediaUsageReferences } from './site-cms-support.js';
import { MAX_UPLOAD_BYTES, resolveSafeMediaFile, storeUploadedImage } from './media-storage.js';

const ALLOWED_LANGS = ['nl', 'en', 'fa'];
const ALLOWED_GALLERY_CATS = new Set(['living', 'kitchen', 'bedroom', 'bath', 'workspace']);

const ok = (data, status = 200) => json({ success: true, ...data }, { status });
const fail = (message, status = 400, extra = {}) => json({ success: false, error: message, ...extra }, { status });
const changesOf = (res) => Number(res?.meta?.changes ?? 0);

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

async function getSectionState(env, key, normalizer, fallback) {
  const row = await first(env, 'SELECT i18n_json, version, updated_at, updated_by FROM cms_sections WHERE section_key = ?', key);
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

async function upsertSection(env, key, i18nObject, now, updatedBy) {
  const current = await first(env, 'SELECT version FROM cms_sections WHERE section_key = ?', key);
  const nextVersion = current ? Number(current.version) + 1 : 1;
  await run(
    env,
    `INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(section_key) DO UPDATE SET
       i18n_json = excluded.i18n_json,
       version = excluded.version,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
    key,
    JSON.stringify(i18nObject),
    nextVersion,
    now,
    updatedBy
  );
  return nextVersion;
}

function sectionUpsertStatement(env, key, i18nObject, version, now, updatedBy) {
  return env.DB.prepare(
    `INSERT INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(section_key) DO UPDATE SET
       i18n_json = excluded.i18n_json,
       version = excluded.version,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`
  ).bind(key, JSON.stringify(i18nObject), version, now, updatedBy);
}

// =========================================================================
// PUBLIC MEDIA DELIVERY
// =========================================================================
async function handlePublicMedia(ctx, match) {
  const resolved = resolveSafeMediaFile(decodeURIComponent(match[1]));
  if (!resolved) return new Response(null, { status: 404 });

  const { value, metadata } = await ctx.env.MEDIA_KV.getWithMetadata(resolved.key, 'arrayBuffer');
  if (!value) return new Response(null, { status: 404 });

  return new Response(value, {
    status: 200,
    headers: {
      'Content-Type': (metadata && metadata.contentType) || resolved.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

// =========================================================================
// PUBLIC CMS PAYLOAD (gallery + before/after)
// =========================================================================
async function handlePublicCms(ctx) {
  const env = ctx.env;
  try {
    const galleryChrome = await getSectionState(env, 'gallery_chrome', normalizeGalleryChrome, GALLERY_CHROME_DEFAULT);
    const baChrome = await getSectionState(env, 'ba_chrome', normalizeBaChrome, BA_CHROME_DEFAULT);

    const galleryItems = (await all(
      env,
      `SELECT * FROM gallery_items WHERE is_visible = 1 ORDER BY display_order ASC, created_at ASC`
    )).map(mapGalleryItemRow);

    const baProjects = (await all(
      env,
      `SELECT * FROM before_after_projects WHERE is_visible = 1 ORDER BY display_order ASC, project_number ASC`
    )).map(mapBaProjectRow);

    const langParam = ALLOWED_LANGS.includes(ctx.url.searchParams.get('lang'))
      ? ctx.url.searchParams.get('lang')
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

    return noStore(ok({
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
    }));
  } catch {
    return fail('Failed to load CMS content.', 500);
  }
}

// =========================================================================
// ADMIN MEDIA UPLOAD & ASSET MANAGEMENT
// =========================================================================
async function handleMediaUpload(ctx) {
  let form;
  try {
    form = await ctx.request.formData();
  } catch {
    return fail('Invalid file upload.', 400);
  }

  const file = form.get('image');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return fail('Please select an image file to upload.', 400);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return fail('Image file exceeds the 10 MB size limit.', 413);
  }

  try {
    const buffer = new Uint8Array(await file.arrayBuffer());
    const purpose = cleanStr(String(form.get('purpose') || 'cms'), 40);
    const stored = await storeUploadedImage(ctx.env, {
      buffer,
      originalName: file.name || '',
      purpose,
      uploadedBy: ctx.adminUser?.username || 'admin'
    });
    if (!stored.ok) {
      return fail(stored.error, stored.status);
    }
    return ok({ asset: stored.asset }, 201);
  } catch {
    return fail('Failed to store uploaded image.', 500);
  }
}

async function handleMediaList(ctx) {
  const rows = await all(
    ctx.env,
    `SELECT id, filename, original_name, mime_type, byte_size, width, height, public_url, purpose, created_at
     FROM media_assets
     ORDER BY created_at DESC
     LIMIT 60`
  );
  return noStore(ok({ assets: rows }));
}

async function handleMediaDelete(ctx, match) {
  const env = ctx.env;
  const asset = await first(env, 'SELECT * FROM media_assets WHERE id = ?', match[1]);
  if (!asset) return fail('Media asset not found.', 404);

  const refs = await getMediaUsageReferences(env, asset.public_url);
  if (refs.length > 0) {
    return fail('Cannot delete image because it is currently referenced by content or a default snapshot.', 409);
  }

  await env.MEDIA_KV.delete(asset.filename).catch(() => {});
  await run(env, 'DELETE FROM media_assets WHERE id = ?', asset.id);
  return ok({ deletedId: asset.id });
}

// =========================================================================
// ADMIN GALLERY
// =========================================================================
async function handleAdminGallery(ctx) {
  const env = ctx.env;
  try {
    const chromeState = await getSectionState(env, 'gallery_chrome', normalizeGalleryChrome, GALLERY_CHROME_DEFAULT);
    const items = (await all(
      env,
      `SELECT * FROM gallery_items ORDER BY display_order ASC, created_at ASC`
    )).map(mapGalleryItemRow);

    const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.GALLERY);
    const baselineItems = snapshot?.payload?.items || [];
    const baselineById = new Map(baselineItems.map((it) => [it.id, it]));

    return noStore(ok({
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
    }));
  } catch {
    return fail('Failed to load gallery configuration.', 500);
  }
}

async function handleGalleryChromeUpdate(ctx) {
  const env = ctx.env;
  const body = ctx.body || {};
  const expectedVersion = body.expectedVersion !== undefined ? Number(body.expectedVersion) : null;
  const normalized = normalizeGalleryChrome(body.chrome || body);
  const now = new Date().toISOString();

  const current = await first(env, 'SELECT version FROM cms_sections WHERE section_key = ?', 'gallery_chrome');
  if (expectedVersion !== null && current && Number(current.version) !== expectedVersion) {
    return fail('Gallery header was modified by another session. Refresh to get the latest version.', 409);
  }

  const nextVersion = await upsertSection(env, 'gallery_chrome', normalized, now, ctx.adminUser?.username || 'admin');
  return ok({ chrome: normalized, chromeVersion: nextVersion, updatedAt: now });
}

async function handleGalleryChromeRestore(ctx) {
  const env = ctx.env;
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.GALLERY);
  const baselineChrome = normalizeGalleryChrome(snapshot?.payload?.chrome || GALLERY_CHROME_DEFAULT);
  const now = new Date().toISOString();
  const nextVersion = await upsertSection(env, 'gallery_chrome', baselineChrome, now, ctx.adminUser?.username || 'admin');
  return ok({ chrome: baselineChrome, chromeVersion: nextVersion, updatedAt: now });
}

async function handleGalleryItemCreate(ctx) {
  const env = ctx.env;
  const body = ctx.body || {};
  const category = ALLOWED_GALLERY_CATS.has(body.category) ? body.category : null;
  const imageUrl = sanitizeImageUrl(body.imageUrl);

  if (!category) return fail('Valid category is required.', 400);
  if (!imageUrl) return fail('A valid gallery image URL is required.', 400);

  const i18n = normalizeGalleryI18n(body.i18n);
  if (!i18n.nl.label && !i18n.en.label && !i18n.fa.label) {
    return fail('At least one language title is required.', 400);
  }

  const id = `custom-${randomUuid().slice(0, 8)}`;
  const now = new Date().toISOString();
  const maxRow = await first(env, 'SELECT COALESCE(MAX(display_order), 0) AS m FROM gallery_items');
  const maxOrder = Number(maxRow?.m || 0);
  const displayOrder = Number.isInteger(Number(body.displayOrder)) && Number(body.displayOrder) > 0
    ? Number(body.displayOrder)
    : maxOrder + 1;
  const showInAll = body.showInAll ? 1 : 0;
  const isVisible = body.isVisible === false ? 0 : 1;
  const imageMeta = body.imageMeta && typeof body.imageMeta === 'object' ? body.imageMeta : {};

  await run(
    env,
    `INSERT INTO gallery_items (
       id, category, image_url, image_meta_json, i18n_json,
       display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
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

  const created = await first(env, 'SELECT * FROM gallery_items WHERE id = ?', id);
  return ok({ item: { ...mapGalleryItemRow(created), hasDefaultSnapshot: false } }, 201);
}

async function handleGalleryItemUpdate(ctx, match) {
  const env = ctx.env;
  const existing = await first(env, 'SELECT * FROM gallery_items WHERE id = ?', match[1]);
  if (!existing) return fail('Gallery item not found.', 404);

  const body = ctx.body || {};
  if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== Number(existing.version)) {
    return fail('This gallery item was updated elsewhere. Refresh before saving.', 409);
  }

  const category = body.category !== undefined
    ? (ALLOWED_GALLERY_CATS.has(body.category) ? body.category : null)
    : existing.category;
  if (!category) return fail('Invalid gallery category.', 400);

  const imageUrl = body.imageUrl !== undefined ? sanitizeImageUrl(body.imageUrl) : existing.image_url;
  if (!imageUrl) return fail('Invalid gallery image URL.', 400);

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

  await run(
    env,
    `UPDATE gallery_items
     SET category = ?, image_url = ?, image_meta_json = ?, i18n_json = ?,
         display_order = ?, show_in_all = ?, is_visible = ?, version = ?, updated_at = ?
     WHERE id = ?`,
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

  const updated = await first(env, 'SELECT * FROM gallery_items WHERE id = ?', existing.id);
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.GALLERY);
  const baselineById = new Map((snapshot?.payload?.items || []).map((it) => [it.id, it]));

  return ok({
    item: {
      ...mapGalleryItemRow(updated),
      hasDefaultSnapshot: baselineById.has(updated.id),
      defaultSnapshot: baselineById.get(updated.id) || null
    }
  });
}

async function handleGalleryReorder(ctx) {
  const order = ctx.body?.order;
  if (!Array.isArray(order) || order.length === 0) {
    return fail('Order array is required.', 400);
  }
  const env = ctx.env;
  const now = new Date().toISOString();
  const statements = [];
  order.forEach((id, idx) => {
    if (typeof id === 'string') {
      statements.push(
        env.DB.prepare('UPDATE gallery_items SET display_order = ?, updated_at = ? WHERE id = ?').bind(idx + 1, now, id)
      );
    }
  });
  if (statements.length) await env.DB.batch(statements);
  return ok({});
}

async function handleGalleryItemDelete(ctx, match) {
  const env = ctx.env;
  const existing = await first(env, 'SELECT * FROM gallery_items WHERE id = ?', match[1]);
  if (!existing) return fail('Gallery item not found.', 404);
  if (existing.is_default) {
    return fail('Baseline gallery items cannot be permanently deleted; hide them or restore default instead.', 400);
  }
  await run(env, 'DELETE FROM gallery_items WHERE id = ?', existing.id);
  return ok({ deletedId: existing.id });
}

async function handleGalleryItemRestore(ctx, match) {
  const env = ctx.env;
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.GALLERY);
  const baselineItem = snapshot?.payload?.items?.find((it) => it.id === match[1]);
  if (!baselineItem) {
    return fail('No default snapshot exists for this gallery item.', 404);
  }

  const rawScope = ctx.body?.scope || 'all';
  const scope = ['all', 'image', 'text'].includes(rawScope) ? rawScope : 'all';
  const now = new Date().toISOString();

  const existing = await first(env, 'SELECT * FROM gallery_items WHERE id = ?', baselineItem.id);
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

    await run(
      env,
      `UPDATE gallery_items
       SET category = ?, image_url = ?, image_meta_json = ?, i18n_json = ?,
           display_order = ?, show_in_all = ?, is_visible = ?, is_default = 1,
           version = ?, updated_at = ?
       WHERE id = ?`,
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
    await run(
      env,
      `INSERT INTO gallery_items (
         id, category, image_url, image_meta_json, i18n_json,
         display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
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

  const restored = await first(env, 'SELECT * FROM gallery_items WHERE id = ?', baselineItem.id);
  return ok({
    item: { ...mapGalleryItemRow(restored), hasDefaultSnapshot: true, defaultSnapshot: baselineItem }
  });
}

async function handleGalleryRestoreAll(ctx) {
  const env = ctx.env;
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.GALLERY);
  if (!snapshot?.payload) {
    return fail('Gallery baseline snapshot is unavailable.', 500);
  }

  const { chrome, items } = snapshot.payload;
  const now = new Date().toISOString();
  const curSec = await first(env, 'SELECT version FROM cms_sections WHERE section_key = ?', 'gallery_chrome');
  const nextVersion = curSec ? Number(curSec.version) + 1 : 1;

  const statements = [
    sectionUpsertStatement(env, 'gallery_chrome', chrome, nextVersion, now, ctx.adminUser?.username || 'admin'),
    env.DB.prepare('DELETE FROM gallery_items')
  ];
  for (const it of items) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO gallery_items (
           id, category, image_url, image_meta_json, i18n_json,
           display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
      ).bind(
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
      )
    );
  }

  await env.DB.batch(statements);
  return ok({ restoredCount: items.length });
}

async function handleGalleryBulk(ctx) {
  const ids = Array.isArray(ctx.body?.ids)
    ? ctx.body.ids.filter((id) => typeof id === 'string').slice(0, 100)
    : [];
  const action = cleanStr(String(ctx.body?.action || ''), 24).toLowerCase();
  if (!ids.length || !['show', 'hide', 'delete'].includes(action)) {
    return fail('Valid gallery item IDs and action are required.', 400);
  }
  const env = ctx.env;
  const now = new Date().toISOString();
  let affected = 0;

  for (const id of ids) {
    if (action === 'show') {
      affected += changesOf(await run(env, 'UPDATE gallery_items SET is_visible = 1, version = version + 1, updated_at = ? WHERE id = ?', now, id));
    } else if (action === 'hide') {
      affected += changesOf(await run(env, 'UPDATE gallery_items SET is_visible = 0, version = version + 1, updated_at = ? WHERE id = ?', now, id));
    } else if (action === 'delete') {
      affected += changesOf(await run(env, 'DELETE FROM gallery_items WHERE id = ? AND is_default = 0', id));
    }
  }

  await recordAuditLog(env, {
    actor: ctx.adminUser?.username || 'admin',
    action: `gallery_bulk_${action}`,
    entityType: 'gallery_item',
    entityId: `${affected}-items`,
    details: { action, count: affected },
    ipAddress: getClientIp(ctx.request)
  });
  return ok({ affected });
}

// =========================================================================
// ADMIN BEFORE & AFTER
// =========================================================================
async function handleAdminBeforeAfter(ctx) {
  const env = ctx.env;
  try {
    const chromeState = await getSectionState(env, 'ba_chrome', normalizeBaChrome, BA_CHROME_DEFAULT);
    const projects = (await all(
      env,
      `SELECT * FROM before_after_projects ORDER BY display_order ASC, project_number ASC`
    )).map(mapBaProjectRow);

    const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.BEFORE_AFTER);
    const baselineProjects = (snapshot?.payload?.projects || []).map(normalizeBaSnapshotProject).filter(Boolean);
    const baselineById = new Map(baselineProjects.map((p) => [p.id, p]));

    return noStore(ok({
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
    }));
  } catch {
    return fail('Failed to load Before & After configuration.', 500);
  }
}

async function handleBaChromeUpdate(ctx) {
  const env = ctx.env;
  const body = ctx.body || {};
  const expectedVersion = body.expectedVersion !== undefined ? Number(body.expectedVersion) : null;
  const normalized = normalizeBaChrome(body.chrome || body);
  const now = new Date().toISOString();

  const current = await first(env, 'SELECT version FROM cms_sections WHERE section_key = ?', 'ba_chrome');
  if (expectedVersion !== null && current && Number(current.version) !== expectedVersion) {
    return fail('Before & After header was modified elsewhere. Refresh before saving.', 409);
  }

  const nextVersion = await upsertSection(env, 'ba_chrome', normalized, now, ctx.adminUser?.username || 'admin');
  return ok({ chrome: normalized, chromeVersion: nextVersion, updatedAt: now });
}

async function handleBaChromeRestore(ctx) {
  const env = ctx.env;
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.BEFORE_AFTER);
  const normalized = normalizeBaChrome(snapshot?.payload?.chrome || BA_CHROME_DEFAULT);
  const now = new Date().toISOString();
  const version = await upsertSection(env, 'ba_chrome', normalized, now, ctx.adminUser?.username || 'admin');
  return ok({ chrome: normalized, chromeVersion: version, updatedAt: now });
}

async function handleBaProjectUpdate(ctx, match) {
  const env = ctx.env;
  const existing = await first(env, 'SELECT * FROM before_after_projects WHERE id = ?', match[1]);
  if (!existing) return fail('Project not found.', 404);

  const body = ctx.body || {};
  if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== Number(existing.version)) {
    return fail('This project was updated elsewhere. Refresh to load the latest state.', 409);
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
    return fail('Both valid Before and After image URLs are required.', 400);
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

  await run(
    env,
    `UPDATE before_after_projects
     SET project_number = ?, before_image_url = ?, after_image_url = ?, thumb_image_url = ?,
         image_meta_json = ?, i18n_json = ?, display_order = ?, is_visible = ?,
         version = ?, updated_at = ?
     WHERE id = ?`,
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

  const updated = await first(env, 'SELECT * FROM before_after_projects WHERE id = ?', existing.id);
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.BEFORE_AFTER);
  const baselineProj = normalizeBaSnapshotProject(snapshot?.payload?.projects?.find((p) => p.id === updated.id));
  return ok({
    project: {
      ...mapBaProjectRow(updated),
      hasDefaultSnapshot: Boolean(baselineProj),
      defaultSnapshot: baselineProj
    }
  });
}

async function handleBaReorder(ctx) {
  const order = ctx.body?.order;
  if (!Array.isArray(order) || order.length === 0) {
    return fail('Order array is required.', 400);
  }
  const env = ctx.env;
  const now = new Date().toISOString();
  const statements = [];
  order.forEach((id, idx) => {
    if (typeof id === 'string') {
      statements.push(
        env.DB.prepare('UPDATE before_after_projects SET display_order = ?, updated_at = ? WHERE id = ?').bind(idx + 1, now, id)
      );
    }
  });
  if (statements.length) await env.DB.batch(statements);
  return ok({});
}

async function handleBaProjectRestore(ctx, match) {
  const env = ctx.env;
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.BEFORE_AFTER);
  const baselineProj = snapshot?.payload?.projects?.find((p) => p.id === match[1]);
  if (!baselineProj) {
    return fail('Default snapshot not found for this project.', 404);
  }

  const rawScope = ctx.body?.scope || 'all';
  const scope = ['all', 'beforeImage', 'afterImage', 'thumbImage', 'text'].includes(rawScope) ? rawScope : 'all';
  const now = new Date().toISOString();

  const existing = await first(env, 'SELECT * FROM before_after_projects WHERE id = ?', baselineProj.id);
  if (existing) {
    const nextNum = scope === 'all' ? baselineProj.projectNumber : existing.project_number;
    const nextBefore = (scope === 'all' || scope === 'beforeImage') ? baselineProj.beforeImageUrl : existing.before_image_url;
    const nextAfter = (scope === 'all' || scope === 'afterImage') ? baselineProj.afterImageUrl : existing.after_image_url;
    const nextThumb = (scope === 'all' || scope === 'thumbImage') ? (baselineProj.thumbImageUrl || '') : existing.thumb_image_url;
    const nextI18n = (scope === 'all' || scope === 'text') ? JSON.stringify(baselineProj.i18n) : existing.i18n_json;
    const nextOrder = scope === 'all' ? baselineProj.displayOrder : existing.display_order;
    const nextVisible = scope === 'all' ? (baselineProj.isVisible ? 1 : 0) : existing.is_visible;

    await run(
      env,
      `UPDATE before_after_projects
       SET project_number = ?, before_image_url = ?, after_image_url = ?, thumb_image_url = ?,
           image_meta_json = ?, i18n_json = ?, display_order = ?, is_visible = ?,
           version = ?, updated_at = ?
       WHERE id = ?`,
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
    await run(
      env,
      `INSERT INTO before_after_projects (
         id, project_number, before_image_url, after_image_url, thumb_image_url,
         image_meta_json, i18n_json, display_order, is_visible, version, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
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

  const restored = await first(env, 'SELECT * FROM before_after_projects WHERE id = ?', baselineProj.id);
  return ok({
    project: { ...mapBaProjectRow(restored), defaultSnapshot: normalizeBaSnapshotProject(baselineProj) }
  });
}

async function handleBaRestoreAll(ctx) {
  const env = ctx.env;
  const snapshot = await getSnapshotPayload(env, SNAPSHOT_KEYS.BEFORE_AFTER);
  if (!snapshot?.payload) {
    return fail('Before & After baseline snapshot is unavailable.', 500);
  }

  const { chrome, projects } = snapshot.payload;
  const now = new Date().toISOString();
  const curSec = await first(env, 'SELECT version FROM cms_sections WHERE section_key = ?', 'ba_chrome');
  const nextVersion = curSec ? Number(curSec.version) + 1 : 1;

  const statements = [
    sectionUpsertStatement(env, 'ba_chrome', chrome, nextVersion, now, ctx.adminUser?.username || 'admin'),
    env.DB.prepare('DELETE FROM before_after_projects')
  ];
  for (const proj of projects) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO before_after_projects (
           id, project_number, before_image_url, after_image_url, thumb_image_url,
           image_meta_json, i18n_json, display_order, is_visible, version, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).bind(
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
      )
    );
  }

  await env.DB.batch(statements);
  return ok({ restoredCount: projects.length });
}

// ═══════════════════════════════════════════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════════════════════════════════════════

const ROUTES = [
  // Public
  { method: 'GET', re: /^\/api\/media\/([^/]+)$/, admin: false, handler: handlePublicMedia },
  { method: 'GET', re: /^\/api\/cms\/public$/, admin: false, handler: handlePublicCms },

  // Admin media
  { method: 'POST', re: /^\/api\/admin\/media\/upload$/, admin: true, csrf: true, handler: handleMediaUpload },
  { method: 'GET', re: /^\/api\/admin\/media$/, admin: true, handler: handleMediaList },
  { method: 'DELETE', re: /^\/api\/admin\/media\/([^/]+)$/, admin: true, csrf: true, handler: handleMediaDelete },

  // Admin gallery
  { method: 'GET', re: /^\/api\/admin\/gallery$/, admin: true, handler: handleAdminGallery },
  { method: 'PUT', re: /^\/api\/admin\/gallery\/chrome$/, admin: true, csrf: true, handler: handleGalleryChromeUpdate },
  { method: 'POST', re: /^\/api\/admin\/gallery\/chrome\/restore$/, admin: true, csrf: true, handler: handleGalleryChromeRestore },
  { method: 'POST', re: /^\/api\/admin\/gallery\/items$/, admin: true, csrf: true, handler: handleGalleryItemCreate },
  { method: 'POST', re: /^\/api\/admin\/gallery\/items\/bulk$/, admin: true, csrf: true, handler: handleGalleryBulk },
  { method: 'POST', re: /^\/api\/admin\/gallery\/items\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleGalleryItemRestore },
  { method: 'PUT', re: /^\/api\/admin\/gallery\/items\/([^/]+)$/, admin: true, csrf: true, handler: handleGalleryItemUpdate },
  { method: 'DELETE', re: /^\/api\/admin\/gallery\/items\/([^/]+)$/, admin: true, csrf: true, handler: handleGalleryItemDelete },
  { method: 'PUT', re: /^\/api\/admin\/gallery\/reorder$/, admin: true, csrf: true, handler: handleGalleryReorder },
  { method: 'POST', re: /^\/api\/admin\/gallery\/restore-all$/, admin: true, csrf: true, handler: handleGalleryRestoreAll },

  // Admin before/after
  { method: 'GET', re: /^\/api\/admin\/before-after$/, admin: true, handler: handleAdminBeforeAfter },
  { method: 'PUT', re: /^\/api\/admin\/before-after\/chrome$/, admin: true, csrf: true, handler: handleBaChromeUpdate },
  { method: 'POST', re: /^\/api\/admin\/before-after\/chrome\/restore$/, admin: true, csrf: true, handler: handleBaChromeRestore },
  { method: 'POST', re: /^\/api\/admin\/before-after\/projects\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleBaProjectRestore },
  { method: 'PUT', re: /^\/api\/admin\/before-after\/projects\/([^/]+)$/, admin: true, csrf: true, handler: handleBaProjectUpdate },
  { method: 'PUT', re: /^\/api\/admin\/before-after\/reorder$/, admin: true, csrf: true, handler: handleBaReorder },
  { method: 'POST', re: /^\/api\/admin\/before-after\/restore-all$/, admin: true, csrf: true, handler: handleBaRestoreAll }
];

/** Handle all CMS media / gallery / before-after endpoints. Returns Response, or null when unmatched. */
export async function handleCms(ctx) {
  for (const route of ROUTES) {
    if (route.method !== ctx.method) continue;
    const match = route.re.exec(ctx.path);
    if (!match) continue;

    if (route.admin) {
      const auth = await requireAdmin(ctx);
      if (auth instanceof Response) return auth;
      if (route.csrf) {
        const csrfErr = await requireCsrf(ctx);
        if (csrfErr) return csrfErr;
      }
    }

    try {
      return await route.handler(ctx, match);
    } catch (err) {
      return json({
        success: false,
        error: 'Internal CMS error.',
        detail: String(err?.message || err)
      }, { status: 500 });
    }
  }
  return null;
}
