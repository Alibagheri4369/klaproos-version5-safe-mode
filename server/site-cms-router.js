import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { getDb, recordAuditLog, withTransaction } from './db.js';
import { requireAdmin, requireCsrf } from './auth.js';
import { UPLOADS_DIR, getMediaUsageReferences } from './media-storage.js';
import { createBackup, listBackups, restoreBackup } from './backup-manager.js';
import {
  SECTION_TEMPLATES,
  SITE_CMS_SNAPSHOT_VERSION,
  SUPPORTED_WEBSITE_LANGS
} from './site-cms-defaults.js';
import {
  cleanPlain,
  computeLangCompleteness,
  mergeStructuredContent,
  normalizeFocalPoint,
  normalizeObjectFit,
  parseJsonSafe,
  sanitizeFieldValue,
  sanitizeSeoMap
} from './site-cms-sanitize.js';
import {
  exportPublishedSnapshotToDisk,
  getSiteCmsBaseline,
  recordCmsVersion,
  scanStaticMediaDirectory
} from './site-cms-seed.js';

const PAGE_COLLECTIONS_MAP = {
  home: ['process_steps', 'approach_slides'],
  about: ['journey_milestones', 'philosophy_pillars', 'services', 'faqs'],
  service: ['services', 'exclusions'],
  consultation: ['services']
};

function resolveLangWithFallback(i18nMap, lang) {
  const map = i18nMap && typeof i18nMap === 'object' ? i18nMap : {};
  const fallbackOrder = lang === 'nl' ? ['nl', 'en', 'fa'] : lang === 'en' ? ['en', 'nl', 'fa'] : ['fa', 'en', 'nl'];
  const resolved = {};
  const allKeys = new Set();
  for (const l of SUPPORTED_WEBSITE_LANGS) {
    if (map[l] && typeof map[l] === 'object') {
      Object.keys(map[l]).forEach((k) => allKeys.add(k));
    }
  }
  let usedFallback = false;
  for (const key of allKeys) {
    const primaryVal = map?.[lang]?.[key];
    if (primaryVal !== undefined && primaryVal !== '' && !(typeof primaryVal === 'string' && primaryVal.trim() === '')) {
      resolved[key] = primaryVal;
    } else {
      for (const fb of fallbackOrder) {
        const fbVal = map?.[fb]?.[key];
        if (fbVal !== undefined && fbVal !== '' && !(typeof fbVal === 'string' && fbVal.trim() === '')) {
          resolved[key] = fbVal;
          if (fb !== lang) usedFallback = true;
          break;
        }
      }
      if (resolved[key] === undefined) resolved[key] = primaryVal ?? '';
    }
  }
  return { resolved, usedFallback };
}

function buildPublicSitePayload(db, { pageKey, lang, mode = 'published' }) {
  const cleanLang = SUPPORTED_WEBSITE_LANGS.includes(lang) ? lang : 'nl';
  const isDraft = mode === 'draft';

  const globalsRaw = {};
  for (const row of db.prepare('SELECT setting_key, draft_json, published_json FROM cms_global_settings').all()) {
    const data = parseJsonSafe(isDraft ? row.draft_json : row.published_json, {});
    const out = { ...data };
    if (data.i18n) {
      out.localized = resolveLangWithFallback(data.i18n, cleanLang).resolved;
    }
    globalsRaw[row.setting_key] = out;
  }

  const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
  if (!pageRow) return null;

  const seoMap = parseJsonSafe(isDraft ? pageRow.seo_draft_json : pageRow.seo_published_json, {});
  const seo = resolveLangWithFallback(seoMap, cleanLang).resolved;
  const sectionOrder = parseJsonSafe(
    isDraft ? pageRow.section_order_draft_json : pageRow.section_order_published_json,
    []
  );

  const visCol = isDraft ? 'is_visible_draft' : 'is_visible_published';
  const secRows = db.prepare(`
    SELECT id, page_key, section_key, section_type, title_label, display_order,
           is_visible_draft, is_visible_published, is_core, draft_json, published_json
    FROM cms_page_sections
    WHERE page_key = ? AND is_deleted = 0
    ORDER BY display_order ASC, created_at ASC
  `).all(pageKey);

  const sections = [];
  const hiddenSections = [];
  for (const row of secRows) {
    const visible = Boolean(row[visCol]);
    if (!visible) {
      hiddenSections.push(row.section_key);
      continue;
    }
    const content = parseJsonSafe(isDraft ? row.draft_json : row.published_json, {});
    const loc = content.i18n ? resolveLangWithFallback(content.i18n, cleanLang) : { resolved: {}, usedFallback: false };
    sections.push({
      id: row.id,
      sectionKey: row.section_key,
      sectionType: row.section_type,
      titleLabel: row.title_label,
      displayOrder: Number(row.display_order),
      isCore: Boolean(row.is_core),
      imageUrl: content.imageUrl || loc.resolved.imageUrl || '',
      mobileImageUrl: content.mobileImageUrl || loc.resolved.mobileImageUrl || '',
      focalPoint: content.focalPoint || { x: 50, y: 50 },
      objectFit: content.objectFit || 'cover',
      styleTone: content.styleTone || 'paper',
      imageSide: content.imageSide || 'left',
      localized: loc.resolved,
      usedFallback: loc.usedFallback
    });
  }

  // Order sections cleanly according to sectionOrder
  const orderIdx = new Map(sectionOrder.map((k, i) => [k, i]));
  sections.sort((a, b) => {
    const ia = orderIdx.has(a.sectionKey) ? orderIdx.get(a.sectionKey) : 999 + a.displayOrder;
    const ib = orderIdx.has(b.sectionKey) ? orderIdx.get(b.sectionKey) : 999 + b.displayOrder;
    return ia - ib;
  });

  const collections = {};
  const neededCols = PAGE_COLLECTIONS_MAP[pageKey] || [];
  for (const colKey of neededCols) {
    const colRows = db.prepare(`
      SELECT id, item_key, display_order, is_visible_draft, is_visible_published, draft_json, published_json
      FROM cms_collections
      WHERE collection_key = ? AND is_deleted = 0
      ORDER BY display_order ASC, created_at ASC
    `).all(colKey);

    collections[colKey] = colRows
      .filter((r) => Boolean(r[visCol]))
      .map((r) => {
        const data = parseJsonSafe(isDraft ? r.draft_json : r.published_json, {});
        const loc = data.i18n ? resolveLangWithFallback(data.i18n, cleanLang) : { resolved: {} };
        return {
          id: r.id,
          itemKey: r.item_key,
          displayOrder: Number(r.display_order),
          number: data.number || data.stepNumber || data.tierNumber || '',
          canonicalServiceValue: data.canonicalServiceValue || '',
          imageUrl: data.imageUrl || '',
          focalPoint: data.focalPoint || { x: 50, y: 50 },
          objectFit: data.objectFit || 'cover',
          localized: loc.resolved
        };
      });
  }

  const mediaStyles = {};
  try {
    for (const r of db.prepare('SELECT public_url, focal_point_json, object_fit FROM media_assets').all()) {
      mediaStyles[r.public_url] = {
        focalPoint: parseJsonSafe(r.focal_point_json, { x: 50, y: 50 }),
        objectFit: r.object_fit || 'cover'
      };
    }
    for (const r of db.prepare('SELECT public_url, focal_point_json, object_fit FROM cms_media_overrides').all()) {
      mediaStyles[r.public_url] = {
        focalPoint: parseJsonSafe(r.focal_point_json, { x: 50, y: 50 }),
        objectFit: r.object_fit || 'cover'
      };
    }
  } catch (_) {}

  return {
    success: true,
    mode: isDraft ? 'draft' : 'published',
    lang: cleanLang,
    page: {
      pageKey: pageRow.page_key,
      slug: pageRow.slug,
      routePaths: parseJsonSafe(pageRow.route_paths_json, {}),
      sectionOrder,
      hiddenSections,
      seo
    },
    globals: globalsRaw,
    sections,
    collections,
    mediaStyles
  };
}

function mapAdminSectionRow(row) {
  const draft = parseJsonSafe(row.draft_json, {});
  const published = parseJsonSafe(row.published_json, {});
  return {
    id: row.id,
    pageKey: row.page_key,
    sectionKey: row.section_key,
    sectionType: row.section_type,
    titleLabel: row.title_label,
    displayOrder: Number(row.display_order),
    isVisibleDraft: Boolean(row.is_visible_draft),
    isVisiblePublished: Boolean(row.is_visible_published),
    isCore: Boolean(row.is_core),
    isDeleted: Boolean(row.is_deleted),
    hasUnpublishedChanges: Boolean(row.has_unpublished_changes),
    draft,
    published,
    langStatus: computeLangCompleteness(draft?.i18n),
    version: Number(row.version || 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by || null
  };
}

function mapAdminCollectionRow(row) {
  const draft = parseJsonSafe(row.draft_json, {});
  const published = parseJsonSafe(row.published_json, {});
  return {
    id: row.id,
    collectionKey: row.collection_key,
    itemKey: row.item_key,
    displayOrder: Number(row.display_order),
    isVisibleDraft: Boolean(row.is_visible_draft),
    isVisiblePublished: Boolean(row.is_visible_published),
    isCore: Boolean(row.is_core),
    isDeleted: Boolean(row.is_deleted),
    hasUnpublishedChanges: Boolean(row.has_unpublished_changes),
    draft,
    published,
    langStatus: computeLangCompleteness(draft?.i18n),
    version: Number(row.version || 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by || null
  };
}

function checkExpectedVersion(reqBody, currentVersion, res) {
  if (reqBody && reqBody.expectedVersion !== undefined && reqBody.expectedVersion !== null && reqBody.expectedVersion !== '') {
    const expected = Number(reqBody.expectedVersion);
    const actual = Number(currentVersion || 1);
    if (Number.isFinite(expected) && expected !== actual) {
      res.status(409).json({
        success: false,
        code: 'VERSION_CONFLICT',
        error: 'This record was updated elsewhere. Reload to inspect the latest version before saving.',
        currentVersion: actual
      });
      return true;
    }
  }
  return false;
}

export function createSiteCmsRouter() {
  const router = express.Router();

  // =========================================================================
  // PUBLIC SITE CMS PAYLOAD (Strictly Published Content Only)
  // =========================================================================
  router.get('/api/cms/site', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const pageKey = cleanPlain(String(req.query.page || 'home'), 40).toLowerCase();
      const lang = cleanPlain(String(req.query.lang || 'nl'), 10).toLowerCase();
      const db = getDb();
      const payload = buildPublicSitePayload(db, { pageKey, lang, mode: 'published' });
      if (!payload) {
        return res.status(404).json({ success: false, error: 'Page not found.' });
      }
      return res.json(payload);
    } catch (err) {
      console.error('[SITE CMS] Public fetch error:', err);
      return res.status(500).json({ success: false, error: 'Failed to load site content.' });
    }
  });

  // =========================================================================
  // ADMIN DRAFT PREVIEW ENDPOINT (Auth Required)
  // =========================================================================
  router.get('/api/admin/site-cms/preview', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const pageKey = cleanPlain(String(req.query.page || 'home'), 40).toLowerCase();
      const lang = cleanPlain(String(req.query.lang || 'nl'), 10).toLowerCase();
      const db = getDb();
      const payload = buildPublicSitePayload(db, { pageKey, lang, mode: 'draft' });
      if (!payload) {
        return res.status(404).json({ success: false, error: 'Page not found.' });
      }
      return res.json(payload);
    } catch (err) {
      console.error('[SITE CMS] Preview fetch error:', err);
      return res.status(500).json({ success: false, error: 'Failed to load preview payload.' });
    }
  });

  // =========================================================================
  // DASHBOARD OVERVIEW & KPIs
  // =========================================================================
  router.get('/api/admin/site-cms/dashboard', requireAdmin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const db = getDb();
      const pages = db.prepare('SELECT * FROM cms_pages').all();
      const sections = db.prepare('SELECT * FROM cms_page_sections WHERE is_deleted = 0').all();
      const globals = db.prepare('SELECT * FROM cms_global_settings').all();
      const collections = db.prepare('SELECT * FROM cms_collections WHERE is_deleted = 0').all();
      const uploadedMediaCount = Number(db.prepare('SELECT COUNT(*) AS cnt FROM media_assets').get()?.cnt || 0);
      const staticMedia = await scanStaticMediaDirectory();
      const recentVersions = db.prepare(`
        SELECT id, entity_type, entity_id, action, summary, created_by, created_at
        FROM cms_versions ORDER BY created_at DESC LIMIT 12
      `).all();

      const unpublishedPages = pages.filter((p) => p.has_unpublished_changes).length;
      const unpublishedSections = sections.filter((s) => s.has_unpublished_changes).length;
      const unpublishedGlobals = globals.filter((g) => g.has_unpublished_changes).length;
      const unpublishedCollections = collections.filter((c) => c.has_unpublished_changes).length;

      let totalLangSlots = 0;
      let completeLangSlots = 0;
      for (const sec of sections) {
        const draft = parseJsonSafe(sec.draft_json, {});
        if (draft?.i18n) {
          const st = computeLangCompleteness(draft.i18n);
          for (const l of SUPPORTED_WEBSITE_LANGS) {
            totalLangSlots += 1;
            if (st[l] === 'complete') completeLangSlots += 1;
          }
        }
      }

      return res.json({
        success: true,
        stats: {
          pagesCount: pages.length,
          sectionsCount: sections.length,
          globalsCount: globals.length,
          collectionsCount: collections.length,
          totalMediaCount: uploadedMediaCount + staticMedia.length,
          uploadedMediaCount,
          staticMediaCount: staticMedia.length,
          unpublishedTotal: unpublishedPages + unpublishedSections + unpublishedGlobals + unpublishedCollections,
          unpublishedBreakdown: {
            pages: unpublishedPages,
            sections: unpublishedSections,
            globals: unpublishedGlobals,
            collections: unpublishedCollections
          },
          translationCompletenessPct: totalLangSlots > 0 ? Math.round((completeLangSlots / totalLangSlots) * 100) : 100
        },
        pages: pages.map((p) => ({
          pageKey: p.page_key,
          slug: p.slug,
          hasUnpublishedChanges: Boolean(p.has_unpublished_changes),
          updatedAt: p.updated_at,
          sectionCount: sections.filter((s) => s.page_key === p.page_key).length,
          unpublishedSectionCount: sections.filter((s) => s.page_key === p.page_key && s.has_unpublished_changes).length
        })),
        recentVersions: recentVersions.map((v) => ({
          id: v.id,
          entityType: v.entity_type,
          entityId: v.entity_id,
          action: v.action,
          summary: v.summary,
          createdBy: v.created_by,
          createdAt: v.created_at
        }))
      });
    } catch (err) {
      console.error('[SITE CMS] Dashboard error:', err);
      return res.status(500).json({ success: false, error: 'Failed to load dashboard summary.' });
    }
  });

  // =========================================================================
  // PAGES, SEO, SECTION ORDERING & PUBLISHING
  // =========================================================================
  router.get('/api/admin/site-cms/pages', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const pages = db.prepare('SELECT * FROM cms_pages ORDER BY page_key ASC').all();
    const secCounts = db.prepare(`
      SELECT page_key, COUNT(*) AS total, SUM(has_unpublished_changes) AS dirty
      FROM cms_page_sections WHERE is_deleted = 0 GROUP BY page_key
    `).all();
    const byKey = new Map(secCounts.map((r) => [r.page_key, r]));

    return res.json({
      success: true,
      pages: pages.map((p) => {
        const counts = byKey.get(p.page_key) || { total: 0, dirty: 0 };
        return {
          pageKey: p.page_key,
          slug: p.slug,
          routePaths: parseJsonSafe(p.route_paths_json, {}),
          seoDraft: parseJsonSafe(p.seo_draft_json, {}),
          seoPublished: parseJsonSafe(p.seo_published_json, {}),
          sectionOrderDraft: parseJsonSafe(p.section_order_draft_json, []),
          sectionOrderPublished: parseJsonSafe(p.section_order_published_json, []),
          hasUnpublishedChanges: Boolean(p.has_unpublished_changes),
          sectionCount: Number(counts.total || 0),
          dirtySectionCount: Number(counts.dirty || 0),
          version: Number(p.version || 1),
          updatedAt: p.updated_at
        };
      }),
      templates: Object.values(SECTION_TEMPLATES).map((tpl) => ({
        sectionType: tpl.sectionType,
        titleLabel: tpl.titleLabel
      }))
    });
  });

  router.get('/api/admin/site-cms/pages/:pageKey', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) {
      return res.status(404).json({ success: false, error: 'Page not found.' });
    }

    const sectionRows = db.prepare(`
      SELECT * FROM cms_page_sections
      WHERE page_key = ?
      ORDER BY display_order ASC, created_at ASC
    `).all(pageKey);

    const activeSections = sectionRows.filter((r) => !r.is_deleted).map(mapAdminSectionRow);
    const deletedSections = sectionRows.filter((r) => Boolean(r.is_deleted)).map(mapAdminSectionRow);

    const boundCollectionKeys = PAGE_COLLECTIONS_MAP[pageKey] || [];
    const collections = {};
    for (const colKey of boundCollectionKeys) {
      const rows = db.prepare(`
        SELECT * FROM cms_collections
        WHERE collection_key = ?
        ORDER BY display_order ASC, created_at ASC
      `).all(colKey);
      collections[colKey] = {
        items: rows.filter((r) => !r.is_deleted).map(mapAdminCollectionRow),
        deletedItems: rows.filter((r) => Boolean(r.is_deleted)).map(mapAdminCollectionRow)
      };
    }

    const baseline = getSiteCmsBaseline();

    return res.json({
      success: true,
      page: {
        pageKey: pageRow.page_key,
        slug: pageRow.slug,
        routePaths: parseJsonSafe(pageRow.route_paths_json, {}),
        seoDraft: parseJsonSafe(pageRow.seo_draft_json, {}),
        seoPublished: parseJsonSafe(pageRow.seo_published_json, {}),
        sectionOrderDraft: parseJsonSafe(pageRow.section_order_draft_json, []),
        sectionOrderPublished: parseJsonSafe(pageRow.section_order_published_json, []),
        hasUnpublishedChanges: Boolean(pageRow.has_unpublished_changes),
        version: Number(pageRow.version || 1),
        updatedAt: pageRow.updated_at,
        baselineSeo: baseline?.payload?.pages?.[pageKey]?.seo || null
      },
      sections: activeSections,
      deletedSections,
      collections,
      templates: Object.values(SECTION_TEMPLATES)
    });
  });

  router.put('/api/admin/site-cms/pages/:pageKey/order', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) return res.status(404).json({ success: false, error: 'Page not found.' });
    if (checkExpectedVersion(req.body, pageRow.version, res)) return;

    const order = req.body?.order;
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ success: false, error: 'Valid section order array is required.' });
    }
    const cleanOrder = order.map((s) => cleanPlain(String(s || ''), 80)).filter(Boolean);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const publishNow = Boolean(req.body?.publishNow);

    withTransaction(db, () => {
      const nextOrderJson = JSON.stringify(cleanOrder);
      const nextPubOrderJson = publishNow ? nextOrderJson : pageRow.section_order_published_json;
      const dirty = publishNow ? 0 : (nextOrderJson !== pageRow.section_order_published_json || pageRow.seo_draft_json !== pageRow.seo_published_json ? 1 : 0);

      db.prepare(`
        UPDATE cms_pages
        SET section_order_draft_json = ?, section_order_published_json = ?,
            has_unpublished_changes = ?, version = version + 1, updated_at = ?, updated_by = ?
        WHERE page_key = ?
      `).run(nextOrderJson, nextPubOrderJson, dirty, now, adminName, pageKey);

      const updateSecStmt = db.prepare(`
        UPDATE cms_page_sections SET display_order = ?, updated_at = ?, updated_by = ?
        WHERE page_key = ? AND section_key = ?
      `);
      cleanOrder.forEach((secKey, idx) => {
        updateSecStmt.run(idx + 1, now, adminName, pageKey, secKey);
      });

      recordCmsVersion({
        entityType: 'page',
        entityId: pageKey,
        action: publishNow ? 'reorder_publish' : 'reorder_draft',
        summary: `Reordered sections on ${pageKey}`,
        snapshot: { pageKey, sectionOrder: cleanOrder, seo: parseJsonSafe(pageRow.seo_draft_json, {}) },
        createdBy: adminName
      });
    });

    if (publishNow) exportPublishedSnapshotToDisk();
    return res.json({ success: true, sectionOrder: cleanOrder });
  });

  router.post('/api/admin/site-cms/pages/:pageKey/order/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) return res.status(404).json({ success: false, error: 'Page not found.' });

    const baseline = getSiteCmsBaseline();
    const baselineOrder = baseline?.payload?.pages?.[pageKey]?.sectionOrder;
    if (!Array.isArray(baselineOrder)) {
      return res.status(404).json({ success: false, error: 'Baseline section order not found.' });
    }

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    withTransaction(db, () => {
      const orderJson = JSON.stringify(baselineOrder);
      db.prepare(`
        UPDATE cms_pages
        SET section_order_draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
        WHERE page_key = ?
      `).run(orderJson, now, adminName, pageKey);

      const stmt = db.prepare('UPDATE cms_page_sections SET display_order = ?, updated_at = ? WHERE page_key = ? AND section_key = ?');
      baselineOrder.forEach((k, idx) => stmt.run(idx + 1, now, pageKey, k));

      recordCmsVersion({
        entityType: 'page',
        entityId: pageKey,
        action: 'restore_order',
        summary: `Restored section order on ${pageKey}`,
        snapshot: { pageKey, sectionOrder: baselineOrder, seo: parseJsonSafe(pageRow.seo_draft_json, {}) },
        createdBy: adminName
      });
    });

    return res.json({ success: true, sectionOrder: baselineOrder });
  });

  router.put('/api/admin/site-cms/pages/:pageKey/seo', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) return res.status(404).json({ success: false, error: 'Page not found.' });
    if (checkExpectedVersion(req.body, pageRow.version, res)) return;

    const existingDraftSeo = parseJsonSafe(pageRow.seo_draft_json, {});
    const mergedSeo = sanitizeSeoMap(existingDraftSeo, req.body?.seo || req.body);
    const nextSeoJson = JSON.stringify(mergedSeo);
    const publishNow = req.body?.action === 'publish' || Boolean(req.body?.publishNow);
    const discardDraft = req.body?.action === 'discardDraft';
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    withTransaction(db, () => {
      if (discardDraft) {
        db.prepare(`
          UPDATE cms_pages SET seo_draft_json = seo_published_json,
            has_unpublished_changes = CASE WHEN section_order_draft_json != section_order_published_json THEN 1 ELSE 0 END,
            updated_at = ?, updated_by = ?
          WHERE page_key = ?
        `).run(now, adminName, pageKey);
      } else {
        const nextPubSeo = publishNow ? nextSeoJson : pageRow.seo_published_json;
        const dirty = publishNow ? (pageRow.section_order_draft_json !== pageRow.section_order_published_json ? 1 : 0) : 1;
        db.prepare(`
          UPDATE cms_pages SET seo_draft_json = ?, seo_published_json = ?, has_unpublished_changes = ?,
            version = version + 1, updated_at = ?, updated_by = ?
          WHERE page_key = ?
        `).run(nextSeoJson, nextPubSeo, dirty, now, adminName, pageKey);

        recordCmsVersion({
          entityType: 'page',
          entityId: pageKey,
          action: publishNow ? 'publish_seo' : 'save_seo_draft',
          summary: `${publishNow ? 'Published' : 'Saved draft'} SEO for ${pageKey}`,
          snapshot: { pageKey, seo: mergedSeo, sectionOrder: parseJsonSafe(pageRow.section_order_draft_json, []) },
          createdBy: adminName
        });
      }
    });

    if (publishNow) exportPublishedSnapshotToDisk();
    const updated = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    return res.json({
      success: true,
      seoDraft: parseJsonSafe(updated.seo_draft_json, {}),
      seoPublished: parseJsonSafe(updated.seo_published_json, {}),
      hasUnpublishedChanges: Boolean(updated.has_unpublished_changes)
    });
  });

  router.post('/api/admin/site-cms/pages/:pageKey/seo/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) return res.status(404).json({ success: false, error: 'Page not found.' });

    const baseline = getSiteCmsBaseline();
    const baseSeo = baseline?.payload?.pages?.[pageKey]?.seo;
    if (!baseSeo) return res.status(404).json({ success: false, error: 'Baseline SEO missing.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_pages SET seo_draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
        WHERE page_key = ?
      `).run(JSON.stringify(baseSeo), now, adminName, pageKey);
      recordCmsVersion({
        entityType: 'page',
        entityId: pageKey,
        action: 'restore_seo',
        summary: `Restored default SEO for ${pageKey}`,
        snapshot: { pageKey, seo: baseSeo, sectionOrder: parseJsonSafe(pageRow.section_order_draft_json, []) },
        createdBy: adminName
      });
    });
    return res.json({ success: true, seoDraft: baseSeo });
  });

  router.post('/api/admin/site-cms/pages/:pageKey/publish', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) return res.status(404).json({ success: false, error: 'Page not found.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const boundCols = PAGE_COLLECTIONS_MAP[pageKey] || [];

    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_pages
        SET seo_published_json = seo_draft_json,
            section_order_published_json = section_order_draft_json,
            has_unpublished_changes = 0,
            version = version + 1,
            updated_at = ?, updated_by = ?
        WHERE page_key = ?
      `).run(now, adminName, pageKey);

      db.prepare(`
        UPDATE cms_page_sections
        SET published_json = draft_json,
            is_visible_published = is_visible_draft,
            has_unpublished_changes = 0,
            version = version + 1,
            updated_at = ?, updated_by = ?
        WHERE page_key = ? AND is_deleted = 0
      `).run(now, adminName, pageKey);

      for (const colKey of boundCols) {
        db.prepare(`
          UPDATE cms_collections
          SET published_json = draft_json,
              is_visible_published = is_visible_draft,
              has_unpublished_changes = 0,
              version = version + 1,
              updated_at = ?, updated_by = ?
          WHERE collection_key = ? AND is_deleted = 0
        `).run(now, adminName, colKey);
      }

      const secSnapshot = db.prepare('SELECT * FROM cms_page_sections WHERE page_key = ? AND is_deleted = 0').all(pageKey);
      recordCmsVersion({
        entityType: 'page',
        entityId: pageKey,
        action: 'publish_page',
        summary: `Published all changes on page "${pageKey}"`,
        snapshot: {
          pageKey,
          seo: parseJsonSafe(pageRow.seo_draft_json, {}),
          sectionOrder: parseJsonSafe(pageRow.section_order_draft_json, []),
          sections: secSnapshot.map((s) => ({
            id: s.id,
            sectionKey: s.section_key,
            isVisibleDraft: Boolean(s.is_visible_draft),
            draft: parseJsonSafe(s.draft_json, {})
          }))
        },
        createdBy: adminName
      });
    });

    exportPublishedSnapshotToDisk();
    return res.json({ success: true, publishedAt: now });
  });

  router.post('/api/admin/site-cms/pages/:pageKey/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const baseline = getSiteCmsBaseline();
    const basePage = baseline?.payload?.pages?.[pageKey];
    if (!basePage) return res.status(404).json({ success: false, error: 'Page baseline not found.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const baseSections = (baseline?.payload?.sections || []).filter((s) => s.pageKey === pageKey);

    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_pages
        SET seo_draft_json = ?, section_order_draft_json = ?,
            has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
        WHERE page_key = ?
      `).run(JSON.stringify(basePage.seo), JSON.stringify(basePage.sectionOrder), now, adminName, pageKey);

      for (const sec of baseSections) {
        const json = JSON.stringify(sec.content);
        db.prepare(`
          UPDATE cms_page_sections
          SET draft_json = ?, is_visible_draft = 1, is_deleted = 0, display_order = ?,
              has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
          WHERE page_key = ? AND section_key = ?
        `).run(json, sec.displayOrder, now, adminName, pageKey, sec.sectionKey);
      }

      recordCmsVersion({
        entityType: 'page',
        entityId: pageKey,
        action: 'restore_page_baseline',
        summary: `Loaded baseline draft for page "${pageKey}"`,
        snapshot: { pageKey, seo: basePage.seo, sectionOrder: basePage.sectionOrder },
        createdBy: adminName
      });
    });

    return res.json({ success: true });
  });

  // =========================================================================
  // SECTIONS: CREATE, DUPLICATE, EDIT (DRAFT/PUBLISH), SOFT-DELETE, RESTORE
  // =========================================================================
  router.post('/api/admin/site-cms/pages/:pageKey/sections', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const pageKey = cleanPlain(req.params.pageKey, 40).toLowerCase();
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(pageKey);
    if (!pageRow) return res.status(404).json({ success: false, error: 'Page not found.' });

    const tplKey = cleanPlain(req.body?.templateType || 'editorial_banner', 40);
    const tpl = SECTION_TEMPLATES[tplKey];
    if (!tpl) {
      return res.status(400).json({ success: false, error: 'Invalid section template.' });
    }

    const uid = crypto.randomUUID().slice(0, 8);
    const sectionKey = `custom_${tpl.sectionType}_${uid}`;
    const id = `sec-${pageKey}-${sectionKey}`;
    const titleLabel = cleanPlain(req.body?.titleLabel || tpl.titleLabel, 120) || tpl.titleLabel;
    const content = mergeStructuredContent(tpl.defaultContent, req.body?.content || {});
    const json = JSON.stringify(content);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const maxOrder = Number(db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_page_sections WHERE page_key = ?').get(pageKey)?.m || 0);

    withTransaction(db, () => {
      db.prepare(`
        INSERT INTO cms_page_sections (
          id, page_key, section_key, section_type, title_label, display_order,
          is_visible_draft, is_visible_published, is_core, is_deleted,
          has_unpublished_changes, draft_json, published_json, version,
          created_at, updated_at, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, 1, ?, ?, ?)
      `).run(id, pageKey, sectionKey, tpl.sectionType, titleLabel, maxOrder + 1, json, json, now, now, adminName);

      const order = parseJsonSafe(pageRow.section_order_draft_json, []);
      order.push(sectionKey);
      db.prepare(`
        UPDATE cms_pages SET section_order_draft_json = ?, has_unpublished_changes = 1, updated_at = ?, updated_by = ?
        WHERE page_key = ?
      `).run(JSON.stringify(order), now, adminName, pageKey);

      recordCmsVersion({
        entityType: 'page_section',
        entityId: id,
        action: 'create_section',
        summary: `Added custom section "${titleLabel}" on ${pageKey}`,
        snapshot: { id, pageKey, sectionKey, draft: content },
        createdBy: adminName
      });
    });

    const created = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(id);
    return res.status(201).json({ success: true, section: mapAdminSectionRow(created) });
  });

  router.post('/api/admin/site-cms/sections/:id/duplicate', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const src = db.prepare('SELECT * FROM cms_page_sections WHERE id = ? AND is_deleted = 0').get(req.params.id);
    if (!src) return res.status(404).json({ success: false, error: 'Section not found.' });

    const uid = crypto.randomUUID().slice(0, 6);
    const nextSectionKey = `${src.section_key}_copy_${uid}`;
    const nextId = `sec-${src.page_key}-${nextSectionKey}`;
    const nextTitle = `${src.title_label} (Copy)`.slice(0, 120);
    const nextType = ['hero', 'manifesto', 'studio_about', 'consultation_intro', 'overview_band', 'services_list', 'exclusions_band', 'gallery_ref', 'before_after_ref', 'reviews_ref', 'process', 'approach_slider', 'about_hero', 'founder_story', 'journey_timeline', 'philosophy_pillars', 'services_carousel', 'faq_accordion', 'business_card', 'contact_band'].includes(src.section_type)
      ? 'editorial_banner'
      : src.section_type;
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const pageRow = db.prepare('SELECT * FROM cms_pages WHERE page_key = ?').get(src.page_key);
    const maxOrder = Number(db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_page_sections WHERE page_key = ?').get(src.page_key)?.m || 0);

    withTransaction(db, () => {
      db.prepare(`
        INSERT INTO cms_page_sections (
          id, page_key, section_key, section_type, title_label, display_order,
          is_visible_draft, is_visible_published, is_core, is_deleted,
          has_unpublished_changes, draft_json, published_json, version,
          created_at, updated_at, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, 1, ?, ?, ?)
      `).run(nextId, src.page_key, nextSectionKey, nextType, nextTitle, maxOrder + 1, src.draft_json, src.draft_json, now, now, adminName);

      if (pageRow) {
        const order = parseJsonSafe(pageRow.section_order_draft_json, []);
        const idx = order.indexOf(src.section_key);
        if (idx >= 0) order.splice(idx + 1, 0, nextSectionKey);
        else order.push(nextSectionKey);
        db.prepare('UPDATE cms_pages SET section_order_draft_json = ?, has_unpublished_changes = 1, updated_at = ? WHERE page_key = ?')
          .run(JSON.stringify(order), now, src.page_key);
      }

      recordCmsVersion({
        entityType: 'page_section',
        entityId: nextId,
        action: 'duplicate_section',
        summary: `Duplicated section "${src.title_label}"`,
        snapshot: { id: nextId, pageKey: src.page_key, sectionKey: nextSectionKey, draft: parseJsonSafe(src.draft_json, {}) },
        createdBy: adminName
      });
    });

    const created = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(nextId);
    return res.status(201).json({ success: true, section: mapAdminSectionRow(created) });
  });

  router.patch('/api/admin/site-cms/sections/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM cms_page_sections WHERE id = ? AND is_deleted = 0').get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Section not found.' });
    if (checkExpectedVersion(req.body, existing.version, res)) return;

    const body = req.body || {};
    const action = cleanPlain(body.action || 'saveDraft', 30);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    const existingDraft = parseJsonSafe(existing.draft_json, {});
    const nextDraftObj = body.content !== undefined ? mergeStructuredContent(existingDraft, body.content) : existingDraft;
    const nextDraftJson = JSON.stringify(nextDraftObj);
    const nextTitle = body.titleLabel !== undefined ? (cleanPlain(body.titleLabel, 120) || existing.title_label) : existing.title_label;
    const nextVisDraft = body.isVisibleDraft !== undefined ? (body.isVisibleDraft ? 1 : 0) : existing.is_visible_draft;

    withTransaction(db, () => {
      if (action === 'discardDraft') {
        db.prepare(`
          UPDATE cms_page_sections
          SET draft_json = published_json, is_visible_draft = is_visible_published,
              has_unpublished_changes = 0, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(now, adminName, existing.id);
      } else if (action === 'unpublish') {
        db.prepare(`
          UPDATE cms_page_sections
          SET is_visible_draft = 0, is_visible_published = 0,
              has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(now, adminName, existing.id);
      } else if (action === 'publish' || body.publishNow === true) {
        db.prepare(`
          UPDATE cms_page_sections
          SET title_label = ?, draft_json = ?, published_json = ?,
              is_visible_draft = ?, is_visible_published = ?,
              has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(nextTitle, nextDraftJson, nextDraftJson, nextVisDraft, nextVisDraft, now, adminName, existing.id);

        recordCmsVersion({
          entityType: 'page_section',
          entityId: existing.id,
          action: 'publish_section',
          summary: `Published "${nextTitle}" (${existing.page_key})`,
          snapshot: {
            id: existing.id,
            pageKey: existing.page_key,
            sectionKey: existing.section_key,
            isVisibleDraft: Boolean(nextVisDraft),
            draft: nextDraftObj
          },
          createdBy: adminName
        });
      } else {
        const isDirty = (nextDraftJson !== existing.published_json || nextVisDraft !== existing.is_visible_published) ? 1 : 0;
        db.prepare(`
          UPDATE cms_page_sections
          SET title_label = ?, draft_json = ?, is_visible_draft = ?,
              has_unpublished_changes = ?, version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(nextTitle, nextDraftJson, nextVisDraft, isDirty, now, adminName, existing.id);

        recordCmsVersion({
          entityType: 'page_section',
          entityId: existing.id,
          action: 'save_section_draft',
          summary: `Saved draft for "${nextTitle}" (${existing.page_key})`,
          snapshot: {
            id: existing.id,
            pageKey: existing.page_key,
            sectionKey: existing.section_key,
            isVisibleDraft: Boolean(nextVisDraft),
            draft: nextDraftObj
          },
          createdBy: adminName
        });
      }
    });

    if (action === 'publish' || action === 'unpublish' || body.publishNow === true) {
      exportPublishedSnapshotToDisk();
    }
    const updated = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(existing.id);
    return res.json({ success: true, section: mapAdminSectionRow(updated) });
  });

  router.delete('/api/admin/site-cms/sections/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Section not found.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_page_sections
        SET is_deleted = 1, is_visible_draft = 0, is_visible_published = 0,
            has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
        WHERE id = ?
      `).run(now, adminName, existing.id);

      recordCmsVersion({
        entityType: 'page_section',
        entityId: existing.id,
        action: 'soft_delete_section',
        summary: `Removed section "${existing.title_label}" from live site`,
        snapshot: {
          id: existing.id,
          pageKey: existing.page_key,
          sectionKey: existing.section_key,
          draft: parseJsonSafe(existing.draft_json, {})
        },
        createdBy: adminName
      });
    });

    exportPublishedSnapshotToDisk();
    return res.json({ success: true, deletedId: existing.id });
  });

  router.post('/api/admin/site-cms/sections/:id/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Section not found.' });

    const scope = cleanPlain(req.body?.scope || 'section', 30);
    const lang = cleanPlain(req.body?.lang || 'nl', 10);
    const fieldPath = cleanPlain(req.body?.fieldPath || '', 80);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    if (scope === 'undelete') {
      withTransaction(db, () => {
        db.prepare(`
          UPDATE cms_page_sections
          SET is_deleted = 0, is_visible_draft = 1, has_unpublished_changes = 1,
              version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(now, adminName, existing.id);
      });
      const restored = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(existing.id);
      return res.json({ success: true, section: mapAdminSectionRow(restored) });
    }

    const baseline = getSiteCmsBaseline();
    const baseSec = (baseline?.payload?.sections || []).find((s) => s.id === existing.id || (s.pageKey === existing.page_key && s.sectionKey === existing.section_key));
    if (!baseSec) {
      return res.status(404).json({ success: false, error: 'No baseline default exists for this custom section.' });
    }

    const currentDraft = parseJsonSafe(existing.draft_json, {});
    let nextDraft = JSON.parse(JSON.stringify(currentDraft));

    if (scope === 'language' && SUPPORTED_WEBSITE_LANGS.includes(lang)) {
      if (!nextDraft.i18n) nextDraft.i18n = {};
      nextDraft.i18n[lang] = JSON.parse(JSON.stringify(baseSec.content?.i18n?.[lang] || {}));
    } else if (scope === 'field' && fieldPath) {
      if (SUPPORTED_WEBSITE_LANGS.includes(lang) && baseSec.content?.i18n?.[lang]?.[fieldPath] !== undefined) {
        if (!nextDraft.i18n) nextDraft.i18n = {};
        if (!nextDraft.i18n[lang]) nextDraft.i18n[lang] = {};
        nextDraft.i18n[lang][fieldPath] = baseSec.content.i18n[lang][fieldPath];
      } else if (baseSec.content?.[fieldPath] !== undefined) {
        nextDraft[fieldPath] = baseSec.content[fieldPath];
      }
    } else {
      nextDraft = JSON.parse(JSON.stringify(baseSec.content));
    }

    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_page_sections
        SET draft_json = ?, is_deleted = 0, is_visible_draft = 1,
            has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
        WHERE id = ?
      `).run(JSON.stringify(nextDraft), now, adminName, existing.id);

      recordCmsVersion({
        entityType: 'page_section',
        entityId: existing.id,
        action: `restore_${scope}`,
        summary: `Restored ${scope} default on "${existing.title_label}"`,
        snapshot: { id: existing.id, pageKey: existing.page_key, sectionKey: existing.section_key, draft: nextDraft },
        createdBy: adminName
      });
    });

    const updated = db.prepare('SELECT * FROM cms_page_sections WHERE id = ?').get(existing.id);
    return res.json({ success: true, section: mapAdminSectionRow(updated) });
  });

  // =========================================================================
  // GLOBAL SETTINGS
  // =========================================================================
  router.get('/api/admin/site-cms/globals', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const baseline = getSiteCmsBaseline()?.payload?.globals || {};
    const rows = db.prepare('SELECT * FROM cms_global_settings ORDER BY setting_key ASC').all();
    return res.json({
      success: true,
      globals: rows.map((r) => ({
        settingKey: r.setting_key,
        draft: parseJsonSafe(r.draft_json, {}),
        published: parseJsonSafe(r.published_json, {}),
        hasUnpublishedChanges: Boolean(r.has_unpublished_changes),
        version: Number(r.version || 1),
        updatedAt: r.updated_at,
        updatedBy: r.updated_by || null,
        baseline: baseline[r.setting_key] || null
      }))
    });
  });

  router.put('/api/admin/site-cms/globals/:key', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const key = cleanPlain(req.params.key, 60);
    const existing = db.prepare('SELECT * FROM cms_global_settings WHERE setting_key = ?').get(key);
    if (!existing) return res.status(404).json({ success: false, error: 'Global setting not found.' });
    if (checkExpectedVersion(req.body, existing.version, res)) return;

    const body = req.body || {};
    const action = cleanPlain(body.action || 'saveDraft', 30);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const currentDraft = parseJsonSafe(existing.draft_json, {});
    const mergedDraft = body.data !== undefined ? mergeStructuredContent(currentDraft, body.data) : mergeStructuredContent(currentDraft, body);
    const draftJson = JSON.stringify(mergedDraft);

    withTransaction(db, () => {
      if (action === 'discardDraft') {
        db.prepare(`
          UPDATE cms_global_settings
          SET draft_json = published_json, has_unpublished_changes = 0, updated_at = ?, updated_by = ?
          WHERE setting_key = ?
        `).run(now, adminName, key);
      } else if (action === 'publish' || body.publishNow === true) {
        db.prepare(`
          UPDATE cms_global_settings
          SET draft_json = ?, published_json = ?, has_unpublished_changes = 0,
              version = version + 1, updated_at = ?, updated_by = ?
          WHERE setting_key = ?
        `).run(draftJson, draftJson, now, adminName, key);

        recordCmsVersion({
          entityType: 'global_setting',
          entityId: key,
          action: 'publish_global',
          summary: `Published global settings: ${key}`,
          snapshot: { settingKey: key, data: mergedDraft },
          createdBy: adminName
        });
      } else {
        const dirty = draftJson !== existing.published_json ? 1 : 0;
        db.prepare(`
          UPDATE cms_global_settings
          SET draft_json = ?, has_unpublished_changes = ?, version = version + 1, updated_at = ?, updated_by = ?
          WHERE setting_key = ?
        `).run(draftJson, dirty, now, adminName, key);

        recordCmsVersion({
          entityType: 'global_setting',
          entityId: key,
          action: 'save_global_draft',
          summary: `Saved draft global settings: ${key}`,
          snapshot: { settingKey: key, data: mergedDraft },
          createdBy: adminName
        });
      }
    });

    if (action === 'publish' || body.publishNow === true) exportPublishedSnapshotToDisk();
    const updated = db.prepare('SELECT * FROM cms_global_settings WHERE setting_key = ?').get(key);
    return res.json({
      success: true,
      setting: {
        settingKey: updated.setting_key,
        draft: parseJsonSafe(updated.draft_json, {}),
        published: parseJsonSafe(updated.published_json, {}),
        hasUnpublishedChanges: Boolean(updated.has_unpublished_changes),
        version: Number(updated.version || 1),
        updatedAt: updated.updated_at
      }
    });
  });

  router.post('/api/admin/site-cms/globals/:key/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const key = cleanPlain(req.params.key, 60);
    const existing = db.prepare('SELECT * FROM cms_global_settings WHERE setting_key = ?').get(key);
    if (!existing) return res.status(404).json({ success: false, error: 'Global setting not found.' });

    const baseData = getSiteCmsBaseline()?.payload?.globals?.[key];
    if (!baseData) return res.status(404).json({ success: false, error: 'No baseline for global setting.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_global_settings
        SET draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
        WHERE setting_key = ?
      `).run(JSON.stringify(baseData), now, adminName, key);

      recordCmsVersion({
        entityType: 'global_setting',
        entityId: key,
        action: 'restore_global',
        summary: `Restored baseline draft for global settings: ${key}`,
        snapshot: { settingKey: key, data: baseData },
        createdBy: adminName
      });
    });

    return res.json({ success: true, draft: baseData });
  });

  // =========================================================================
  // COLLECTIONS CRUD (SERVICES, FAQS, PROCESS STEPS, PILLARS, JOURNEY, APPROACH, EXCLUSIONS)
  // =========================================================================
  router.get('/api/admin/site-cms/collections/:collectionKey', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const rows = db.prepare(`
      SELECT * FROM cms_collections WHERE collection_key = ? ORDER BY display_order ASC, created_at ASC
    `).all(collectionKey);

    const baselineItems = getSiteCmsBaseline()?.payload?.collections?.[collectionKey] || [];
    const baseKeys = new Set(baselineItems.map((it) => it.itemKey));

    return res.json({
      success: true,
      collectionKey,
      items: rows.filter((r) => !r.is_deleted).map((r) => ({
        ...mapAdminCollectionRow(r),
        hasDefaultSnapshot: baseKeys.has(r.item_key)
      })),
      deletedItems: rows.filter((r) => Boolean(r.is_deleted)).map(mapAdminCollectionRow)
    });
  });

  router.post('/api/admin/site-cms/collections/:collectionKey/items', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const allowedCols = new Set([
      'process_steps', 'approach_slides', 'journey_milestones', 'philosophy_pillars', 'faqs', 'services', 'exclusions'
    ]);
    if (!allowedCols.has(collectionKey)) {
      return res.status(400).json({ success: false, error: 'Unsupported collection key.' });
    }

    const uid = crypto.randomUUID().slice(0, 8);
    const itemKey = `custom-${uid}`;
    const id = `col-${collectionKey}-${itemKey}`;
    const data = mergeStructuredContent({}, req.body?.data || {});
    const json = JSON.stringify(data);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const maxOrder = Number(db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_collections WHERE collection_key = ?').get(collectionKey)?.m || 0);
    const publishNow = Boolean(req.body?.publishNow);

    withTransaction(db, () => {
      db.prepare(`
        INSERT INTO cms_collections (
          id, collection_key, item_key, display_order,
          is_visible_draft, is_visible_published, is_core, is_deleted,
          has_unpublished_changes, draft_json, published_json, version,
          created_at, updated_at, updated_by
        ) VALUES (?, ?, ?, ?, 1, ?, 0, 0, ?, ?, ?, 1, ?, ?, ?)
      `).run(id, collectionKey, itemKey, maxOrder + 1, publishNow ? 1 : 0, publishNow ? 0 : 1, json, json, now, now, adminName);

      recordCmsVersion({
        entityType: 'collection_item',
        entityId: id,
        action: publishNow ? 'create_publish_item' : 'create_draft_item',
        summary: `Added item to ${collectionKey}`,
        snapshot: { id, collectionKey, itemKey, draft: data },
        createdBy: adminName
      });
    });

    if (publishNow) exportPublishedSnapshotToDisk();
    const created = db.prepare('SELECT * FROM cms_collections WHERE id = ?').get(id);
    return res.status(201).json({ success: true, item: mapAdminCollectionRow(created) });
  });

  router.put('/api/admin/site-cms/collections/:collectionKey/items/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const existing = db.prepare('SELECT * FROM cms_collections WHERE id = ? AND collection_key = ?').get(req.params.id, collectionKey);
    if (!existing) return res.status(404).json({ success: false, error: 'Collection item not found.' });
    if (checkExpectedVersion(req.body, existing.version, res)) return;

    const body = req.body || {};
    const action = cleanPlain(body.action || 'saveDraft', 30);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const existingDraft = parseJsonSafe(existing.draft_json, {});
    const mergedDraft = body.data !== undefined ? mergeStructuredContent(existingDraft, body.data) : existingDraft;
    const nextDraftJson = JSON.stringify(mergedDraft);
    const nextVisDraft = body.isVisibleDraft !== undefined ? (body.isVisibleDraft ? 1 : 0) : existing.is_visible_draft;

    withTransaction(db, () => {
      if (action === 'discardDraft') {
        db.prepare(`
          UPDATE cms_collections
          SET draft_json = published_json, is_visible_draft = is_visible_published,
              has_unpublished_changes = 0, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(now, adminName, existing.id);
      } else if (action === 'publish' || body.publishNow === true) {
        db.prepare(`
          UPDATE cms_collections
          SET draft_json = ?, published_json = ?, is_visible_draft = ?, is_visible_published = ?,
              has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(nextDraftJson, nextDraftJson, nextVisDraft, nextVisDraft, now, adminName, existing.id);

        recordCmsVersion({
          entityType: 'collection_item',
          entityId: existing.id,
          action: 'publish_item',
          summary: `Published item ${existing.item_key} in ${collectionKey}`,
          snapshot: { id: existing.id, collectionKey, itemKey: existing.item_key, isVisibleDraft: Boolean(nextVisDraft), draft: mergedDraft },
          createdBy: adminName
        });
      } else {
        const isDirty = (nextDraftJson !== existing.published_json || nextVisDraft !== existing.is_visible_published) ? 1 : 0;
        db.prepare(`
          UPDATE cms_collections
          SET draft_json = ?, is_visible_draft = ?, has_unpublished_changes = ?,
              version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(nextDraftJson, nextVisDraft, isDirty, now, adminName, existing.id);

        recordCmsVersion({
          entityType: 'collection_item',
          entityId: existing.id,
          action: 'save_item_draft',
          summary: `Saved draft item ${existing.item_key} in ${collectionKey}`,
          snapshot: { id: existing.id, collectionKey, itemKey: existing.item_key, isVisibleDraft: Boolean(nextVisDraft), draft: mergedDraft },
          createdBy: adminName
        });
      }
    });

    if (action === 'publish' || body.publishNow === true) exportPublishedSnapshotToDisk();
    const updated = db.prepare('SELECT * FROM cms_collections WHERE id = ?').get(existing.id);
    return res.json({ success: true, item: mapAdminCollectionRow(updated) });
  });

  router.post('/api/admin/site-cms/collections/:collectionKey/items/:id/duplicate', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const src = db.prepare('SELECT * FROM cms_collections WHERE id = ? AND collection_key = ? AND is_deleted = 0').get(req.params.id, collectionKey);
    if (!src) return res.status(404).json({ success: false, error: 'Collection item not found.' });

    const uid = crypto.randomUUID().slice(0, 6);
    const itemKey = `${src.item_key}-copy-${uid}`;
    const id = `col-${collectionKey}-${itemKey}`;
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    const maxOrder = Number(db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_collections WHERE collection_key = ?').get(collectionKey)?.m || 0);

    db.prepare(`
      INSERT INTO cms_collections (
        id, collection_key, item_key, display_order,
        is_visible_draft, is_visible_published, is_core, is_deleted,
        has_unpublished_changes, draft_json, published_json, version,
        created_at, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, 1, ?, ?, ?)
    `).run(id, collectionKey, itemKey, maxOrder + 1, src.draft_json, src.draft_json, now, now, adminName);

    const created = db.prepare('SELECT * FROM cms_collections WHERE id = ?').get(id);
    return res.status(201).json({ success: true, item: mapAdminCollectionRow(created) });
  });

  router.put('/api/admin/site-cms/collections/:collectionKey/reorder', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const order = req.body?.order;
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ success: false, error: 'Order array is required.' });
    }
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    withTransaction(db, () => {
      const stmt = db.prepare('UPDATE cms_collections SET display_order = ?, updated_at = ?, updated_by = ? WHERE id = ? AND collection_key = ?');
      order.forEach((id, idx) => {
        if (typeof id === 'string') stmt.run(idx + 1, now, adminName, id, collectionKey);
      });
    });
    return res.json({ success: true });
  });

  router.delete('/api/admin/site-cms/collections/:collectionKey/items/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const existing = db.prepare('SELECT * FROM cms_collections WHERE id = ? AND collection_key = ?').get(req.params.id, collectionKey);
    if (!existing) return res.status(404).json({ success: false, error: 'Collection item not found.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    withTransaction(db, () => {
      db.prepare(`
        UPDATE cms_collections
        SET is_deleted = 1, is_visible_draft = 0, is_visible_published = 0,
            has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
        WHERE id = ?
      `).run(now, adminName, existing.id);

      recordCmsVersion({
        entityType: 'collection_item',
        entityId: existing.id,
        action: 'soft_delete_item',
        summary: `Removed ${existing.item_key} from ${collectionKey}`,
        snapshot: { id: existing.id, collectionKey, itemKey: existing.item_key, draft: parseJsonSafe(existing.draft_json, {}) },
        createdBy: adminName
      });
    });

    exportPublishedSnapshotToDisk();
    return res.json({ success: true, deletedId: existing.id });
  });

  router.post('/api/admin/site-cms/collections/:collectionKey/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const collectionKey = cleanPlain(req.params.collectionKey, 60);
    const itemId = cleanPlain(req.body?.itemId || '', 100);
    const scope = cleanPlain(req.body?.scope || 'baseline', 30);
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    if (scope === 'undelete' && itemId) {
      db.prepare(`
        UPDATE cms_collections
        SET is_deleted = 0, is_visible_draft = 1, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
        WHERE id = ? AND collection_key = ?
      `).run(now, adminName, itemId, collectionKey);
      return res.json({ success: true });
    }

    const baseItems = getSiteCmsBaseline()?.payload?.collections?.[collectionKey];
    if (!Array.isArray(baseItems)) return res.status(404).json({ success: false, error: 'No baseline for collection.' });

    withTransaction(db, () => {
      const targetItems = itemId
        ? baseItems.filter((it) => `col-${collectionKey}-${it.itemKey}` === itemId)
        : baseItems;

      for (const it of targetItems) {
        const id = `col-${collectionKey}-${it.itemKey}`;
        const json = JSON.stringify(it.data);
        db.prepare(`
          INSERT INTO cms_collections (
            id, collection_key, item_key, display_order,
            is_visible_draft, is_visible_published, is_core, is_deleted,
            has_unpublished_changes, draft_json, published_json, version,
            created_at, updated_at, updated_by
          ) VALUES (?, ?, ?, ?, 1, 1, 1, 0, 1, ?, ?, 1, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            display_order = excluded.display_order,
            draft_json = excluded.draft_json,
            is_visible_draft = 1,
            is_deleted = 0,
            has_unpublished_changes = 1,
            version = cms_collections.version + 1,
            updated_at = excluded.updated_at,
            updated_by = excluded.updated_by
        `).run(id, collectionKey, it.itemKey, it.displayOrder, json, json, now, now, adminName);
      }

      recordCmsVersion({
        entityType: 'collection',
        entityId: collectionKey,
        action: 'restore_collection',
        summary: `Restored baseline defaults for ${collectionKey}`,
        snapshot: { collectionKey, count: targetItems.length },
        createdBy: adminName
      });
    });

    return res.json({ success: true });
  });

  // =========================================================================
  // CENTRALIZED MEDIA LIBRARY (UPLOADED + STATIC /img/** + FOCAL POINT + SAFE DELETE)
  // =========================================================================
  router.get('/api/admin/site-cms/media', requireAdmin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const db = getDb();
      const uploadedRows = db.prepare('SELECT * FROM media_assets ORDER BY created_at DESC').all();
      const staticItems = await scanStaticMediaDirectory(req.query.refresh === '1');
      const overrides = new Map(
        db.prepare('SELECT * FROM cms_media_overrides').all().map((r) => [r.public_url, r])
      );

      const search = cleanPlain(String(req.query.search || ''), 80).toLowerCase();
      const folder = cleanPlain(String(req.query.folder || ''), 60).toLowerCase();
      const sourceFilter = cleanPlain(String(req.query.source || ''), 20).toLowerCase();
      const unusedOnly = req.query.unused === '1';

      const combined = [];

      for (const row of uploadedRows) {
        const refs = getMediaUsageReferences(row.public_url);
        combined.push({
          id: row.id,
          source: 'uploaded',
          filename: row.filename,
          originalName: row.original_name || row.filename,
          publicUrl: row.public_url,
          folder: (row.folder || row.purpose || 'cms').toLowerCase(),
          mimeType: row.mime_type,
          byteSize: Number(row.byte_size || 0),
          width: Number(row.width || 0),
          height: Number(row.height || 0),
          altI18n: parseJsonSafe(row.alt_i18n_json, {}),
          captionI18n: parseJsonSafe(row.caption_i18n_json, {}),
          focalPoint: parseJsonSafe(row.focal_point_json, { x: 50, y: 50 }),
          objectFit: row.object_fit || 'cover',
          usageCount: refs.length,
          references: refs,
          createdAt: row.created_at
        });
      }

      for (const st of staticItems) {
        const ov = overrides.get(st.publicUrl);
        const refs = getMediaUsageReferences(st.publicUrl);
        combined.push({
          id: st.id,
          source: 'static',
          filename: st.filename,
          originalName: st.originalName,
          publicUrl: st.publicUrl,
          folder: ((ov?.folder || st.folder) || 'root').toLowerCase(),
          mimeType: st.mimeType,
          byteSize: st.byteSize,
          width: st.width,
          height: st.height,
          altI18n: ov ? parseJsonSafe(ov.alt_i18n_json, {}) : {},
          captionI18n: ov ? parseJsonSafe(ov.caption_i18n_json, {}) : {},
          focalPoint: ov ? parseJsonSafe(ov.focal_point_json, { x: 50, y: 50 }) : { x: 50, y: 50 },
          objectFit: ov?.object_fit || 'cover',
          usageCount: refs.length,
          references: refs,
          createdAt: null
        });
      }

      const foldersSet = new Set(combined.map((m) => m.folder).filter(Boolean));

      const filtered = combined.filter((item) => {
        if (sourceFilter && item.source !== sourceFilter) return false;
        if (folder && item.folder !== folder) return false;
        if (unusedOnly && item.usageCount > 0) return false;
        if (search) {
          const hay = `${item.filename} ${item.originalName} ${item.publicUrl} ${item.folder}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      return res.json({
        success: true,
        total: filtered.length,
        folders: Array.from(foldersSet).sort(),
        items: filtered
      });
    } catch (err) {
      console.error('[SITE CMS] Media list error:', err);
      return res.status(500).json({ success: false, error: 'Failed to load media library.' });
    }
  });

  router.patch('/api/admin/site-cms/media/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const id = decodeURIComponent(req.params.id || '');
    const body = req.body || {};
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    const altI18n = sanitizeFieldValue('altI18n', body.altI18n || {});
    const captionI18n = sanitizeFieldValue('captionI18n', body.captionI18n || {});
    const focalPoint = normalizeFocalPoint(body.focalPoint);
    const objectFit = normalizeObjectFit(body.objectFit);
    const folder = cleanPlain(body.folder || 'general', 40).toLowerCase() || 'general';

    if (id.startsWith('static:')) {
      const publicUrl = '/' + id.slice('static:'.length).replace(/^\/+/, '');
      const mediaKey = crypto.createHash('sha1').update(publicUrl).digest('hex').slice(0, 16);
      db.prepare(`
        INSERT INTO cms_media_overrides (
          media_key, public_url, alt_i18n_json, caption_i18n_json, focal_point_json, object_fit, folder, updated_at, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(public_url) DO UPDATE SET
          alt_i18n_json = excluded.alt_i18n_json,
          caption_i18n_json = excluded.caption_i18n_json,
          focal_point_json = excluded.focal_point_json,
          object_fit = excluded.object_fit,
          folder = excluded.folder,
          updated_at = excluded.updated_at,
          updated_by = excluded.updated_by
      `).run(mediaKey, publicUrl, JSON.stringify(altI18n), JSON.stringify(captionI18n), JSON.stringify(focalPoint), objectFit, folder, now, adminName);

      return res.json({ success: true, publicUrl, focalPoint, objectFit, altI18n, captionI18n });
    }

    const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id);
    if (!asset) return res.status(404).json({ success: false, error: 'Media asset not found.' });

    db.prepare(`
      UPDATE media_assets
      SET alt_i18n_json = ?, caption_i18n_json = ?, focal_point_json = ?, object_fit = ?, folder = ?
      WHERE id = ?
    `).run(JSON.stringify(altI18n), JSON.stringify(captionI18n), JSON.stringify(focalPoint), objectFit, folder, asset.id);

    return res.json({ success: true, id: asset.id, focalPoint, objectFit, altI18n, captionI18n });
  });

  router.delete('/api/admin/site-cms/media/:id', requireAdmin, requireCsrf, async (req, res) => {
    const db = getDb();
    const id = decodeURIComponent(req.params.id || '');
    if (id.startsWith('static:')) {
      return res.status(400).json({
        success: false,
        error: 'Built-in repository images cannot be deleted from disk.'
      });
    }

    const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id);
    if (!asset) return res.status(404).json({ success: false, error: 'Media asset not found.' });

    const refs = getMediaUsageReferences(asset.public_url);
    if (refs.length > 0) {
      return res.status(409).json({
        success: false,
        error: 'Cannot delete image because it is actively referenced in website content.',
        references: refs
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
  // VERSION HISTORY & 1-CLICK RESTORE
  // =========================================================================
  router.get('/api/admin/site-cms/history', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 60));
    const rows = db.prepare(`
      SELECT id, entity_type, entity_id, action, summary, created_by, created_at
      FROM cms_versions ORDER BY created_at DESC LIMIT ?
    `).all(limit);

    return res.json({
      success: true,
      versions: rows.map((r) => ({
        id: r.id,
        entityType: r.entity_type,
        entityId: r.entity_id,
        action: r.action,
        summary: r.summary,
        createdBy: r.created_by || 'admin',
        createdAt: r.created_at
      }))
    });
  });

  router.post('/api/admin/site-cms/history/:versionId/restore', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const ver = db.prepare('SELECT * FROM cms_versions WHERE id = ?').get(req.params.versionId);
    if (!ver) return res.status(404).json({ success: false, error: 'Version snapshot not found.' });

    const snap = parseJsonSafe(ver.snapshot_json, null);
    if (!snap) return res.status(400).json({ success: false, error: 'Corrupted version snapshot.' });

    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    withTransaction(db, () => {
      if (ver.entity_type === 'global_setting' && snap.settingKey && snap.data) {
        db.prepare(`
          UPDATE cms_global_settings
          SET draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
          WHERE setting_key = ?
        `).run(JSON.stringify(snap.data), now, adminName, snap.settingKey);
      } else if (ver.entity_type === 'page_section' && snap.id && snap.draft) {
        db.prepare(`
          UPDATE cms_page_sections
          SET draft_json = ?, is_deleted = 0,
              is_visible_draft = ?,
              has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(
          JSON.stringify(snap.draft),
          snap.isVisibleDraft === false ? 0 : 1,
          now,
          adminName,
          snap.id
        );
      } else if (ver.entity_type === 'page' && snap.pageKey) {
        if (snap.seo) {
          db.prepare(`
            UPDATE cms_pages SET seo_draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
            WHERE page_key = ?
          `).run(JSON.stringify(snap.seo), now, adminName, snap.pageKey);
        }
        if (Array.isArray(snap.sectionOrder)) {
          db.prepare(`
            UPDATE cms_pages SET section_order_draft_json = ?, has_unpublished_changes = 1, updated_at = ?
            WHERE page_key = ?
          `).run(JSON.stringify(snap.sectionOrder), now, snap.pageKey);
        }
        if (Array.isArray(snap.sections)) {
          const stmt = db.prepare(`
            UPDATE cms_page_sections
            SET draft_json = ?, is_visible_draft = ?, is_deleted = 0, has_unpublished_changes = 1, updated_at = ?
            WHERE id = ?
          `);
          for (const s of snap.sections) {
            if (s.id && s.draft) {
              stmt.run(JSON.stringify(s.draft), s.isVisibleDraft === false ? 0 : 1, now, s.id);
            }
          }
        }
      } else if (ver.entity_type === 'collection_item' && snap.id && snap.draft) {
        db.prepare(`
          UPDATE cms_collections
          SET draft_json = ?, is_deleted = 0,
              is_visible_draft = ?,
              has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
          WHERE id = ?
        `).run(
          JSON.stringify(snap.draft),
          snap.isVisibleDraft === false ? 0 : 1,
          now,
          adminName,
          snap.id
        );
      }

      recordCmsVersion({
        entityType: ver.entity_type,
        entityId: ver.entity_id,
        action: 'restore_version',
        summary: `Restored draft from version (${ver.summary || ver.action})`,
        snapshot: snap,
        createdBy: adminName
      });
    });

    return res.json({ success: true, restoredEntity: ver.entity_type, entityId: ver.entity_id });
  });

  // =========================================================================
  // EXPORT PUBLISHED JSON SNAPSHOT
  // =========================================================================
  router.get('/api/admin/site-cms/export-published', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    exportPublishedSnapshotToDisk();
    const db = getDb();
    const pages = {};
    for (const pKey of ['home', 'about', 'service', 'consultation']) {
      pages[pKey] = {};
      for (const lang of SUPPORTED_WEBSITE_LANGS) {
        pages[pKey][lang] = buildPublicSitePayload(db, { pageKey: pKey, lang, mode: 'published' });
      }
    }
    return res.json({
      success: true,
      exportedAt: new Date().toISOString(),
      version: SITE_CMS_SNAPSHOT_VERSION,
      pages
    });
  });

  // =========================================================================
  // PUBLISH ALL SITE DRAFTS ATOMICALLY
  // =========================================================================
  router.post('/api/admin/site-cms/publish-all', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';

    const counts = withTransaction(db, () => {
      const pInfo = db.prepare(`
        UPDATE cms_pages
        SET seo_published_json = seo_draft_json,
            section_order_published_json = section_order_draft_json,
            has_unpublished_changes = 0,
            version = version + 1,
            updated_at = ?, updated_by = ?
        WHERE has_unpublished_changes = 1
      `).run(now, adminName);

      const sInfo = db.prepare(`
        UPDATE cms_page_sections
        SET published_json = draft_json,
            is_visible_published = is_visible_draft,
            has_unpublished_changes = 0,
            version = version + 1,
            updated_at = ?, updated_by = ?
        WHERE has_unpublished_changes = 1 AND is_deleted = 0
      `).run(now, adminName);

      const gInfo = db.prepare(`
        UPDATE cms_global_settings
        SET published_json = draft_json,
            has_unpublished_changes = 0,
            version = version + 1,
            updated_at = ?, updated_by = ?
        WHERE has_unpublished_changes = 1
      `).run(now, adminName);

      const cInfo = db.prepare(`
        UPDATE cms_collections
        SET published_json = draft_json,
            is_visible_published = is_visible_draft,
            has_unpublished_changes = 0,
            version = version + 1,
            updated_at = ?, updated_by = ?
        WHERE has_unpublished_changes = 1 AND is_deleted = 0
      `).run(now, adminName);

      const totalUpdated = Number(pInfo.changes || 0) + Number(sInfo.changes || 0) + Number(gInfo.changes || 0) + Number(cInfo.changes || 0);
      recordCmsVersion({
        entityType: 'site',
        entityId: 'all',
        action: 'publish_all',
        summary: `Published all pending drafts (${totalUpdated} entities)`,
        snapshot: {
          pages: Number(pInfo.changes || 0),
          sections: Number(sInfo.changes || 0),
          globals: Number(gInfo.changes || 0),
          collections: Number(cInfo.changes || 0)
        },
        createdBy: adminName
      });

      return {
        pages: Number(pInfo.changes || 0),
        sections: Number(sInfo.changes || 0),
        globals: Number(gInfo.changes || 0),
        collections: Number(cInfo.changes || 0),
        totalUpdated
      };
    });

    recordAuditLog({
      actor: adminName,
      action: 'site_cms_publish_all',
      entityType: 'site',
      entityId: 'all',
      details: counts
    });

    exportPublishedSnapshotToDisk();
    return res.json({ success: true, publishedAt: now, ...counts });
  });

  // =========================================================================
  // BULK SECTION ACTIONS
  // =========================================================================
  router.post('/api/admin/site-cms/sections/bulk', requireAdmin, requireCsrf, (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => typeof id === 'string').slice(0, 60) : [];
    const action = cleanPlain(String(req.body?.action || ''), 24);
    if (!ids.length || !['publish', 'show', 'hide', 'delete'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Valid section IDs and action are required.' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    const adminName = req.adminUser?.username || 'admin';
    let affected = 0;

    withTransaction(db, () => {
      for (const id of ids) {
        if (action === 'publish') {
          affected += Number(db.prepare(`
            UPDATE cms_page_sections
            SET published_json = draft_json, is_visible_published = is_visible_draft,
                has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
            WHERE id = ? AND is_deleted = 0
          `).run(now, adminName, id).changes || 0);
        } else if (action === 'show') {
          affected += Number(db.prepare(`
            UPDATE cms_page_sections
            SET is_visible_draft = 1, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
            WHERE id = ? AND is_deleted = 0
          `).run(now, adminName, id).changes || 0);
        } else if (action === 'hide') {
          affected += Number(db.prepare(`
            UPDATE cms_page_sections
            SET is_visible_draft = 0, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
            WHERE id = ? AND is_deleted = 0
          `).run(now, adminName, id).changes || 0);
        } else if (action === 'delete') {
          affected += Number(db.prepare(`
            UPDATE cms_page_sections
            SET is_deleted = 1, is_visible_draft = 0, is_visible_published = 0,
                has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
            WHERE id = ?
          `).run(now, adminName, id).changes || 0);
        }
      }
    });

    recordAuditLog({
      actor: adminName,
      action: `sections_bulk_${action}`,
      entityType: 'page_section',
      entityId: `${affected}-items`,
      details: { action, count: affected }
    });
    if (action === 'publish' || action === 'delete') exportPublishedSnapshotToDisk();
    return res.json({ success: true, affected });
  });

  // =========================================================================
  // GLOBAL CMS SEARCH ACROSS PAGES, SECTIONS, COLLECTIONS, GALLERY, BA & REVIEWS
  // =========================================================================
  router.get('/api/admin/site-cms/search', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const q = cleanPlain(String(req.query.q || ''), 100).toLowerCase();
    if (!q || q.length < 2) {
      return res.json({ success: true, query: q, results: [] });
    }

    const db = getDb();
    const results = [];

    for (const sec of db.prepare('SELECT id, page_key, section_key, title_label, draft_json FROM cms_page_sections WHERE is_deleted = 0').all()) {
      const hay = `${sec.page_key} ${sec.section_key} ${sec.title_label} ${sec.draft_json}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ type: 'section', id: sec.id, pageKey: sec.page_key, title: sec.title_label, subtitle: `Section · ${sec.page_key}` });
      }
    }

    for (const col of db.prepare('SELECT id, collection_key, item_key, draft_json FROM cms_collections WHERE is_deleted = 0').all()) {
      const hay = `${col.collection_key} ${col.item_key} ${col.draft_json}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ type: 'collection', id: col.id, collectionKey: col.collection_key, title: `${col.collection_key}: ${col.item_key}`, subtitle: 'Collection item' });
      }
    }

    for (const gl of db.prepare('SELECT setting_key, draft_json FROM cms_global_settings').all()) {
      const hay = `${gl.setting_key} ${gl.draft_json}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ type: 'global', id: gl.setting_key, title: `Global: ${gl.setting_key}`, subtitle: 'Global setting' });
      }
    }

    for (const ga of db.prepare('SELECT id, category, i18n_json FROM gallery_items').all()) {
      const hay = `${ga.id} ${ga.category} ${ga.i18n_json}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ type: 'gallery', id: ga.id, title: `Gallery · ${ga.id}`, subtitle: ga.category });
      }
    }

    for (const ba of db.prepare('SELECT id, project_number, i18n_json FROM before_after_projects').all()) {
      const hay = `${ba.id} ${ba.project_number} ${ba.i18n_json}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ type: 'before-after', id: ba.id, title: `Before & After #${ba.project_number}`, subtitle: 'Portfolio project' });
      }
    }

    for (const rev of db.prepare('SELECT id, customer_name, customer_city, review_text, status FROM reviews').all()) {
      const hay = `${rev.customer_name} ${rev.customer_city} ${rev.review_text}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ type: 'review', id: rev.id, title: rev.customer_name, subtitle: `Review · ${rev.status}` });
      }
    }

    return res.json({ success: true, query: q, results: results.slice(0, 40) });
  });

  // =========================================================================
  // ORPHAN UPLOADED MEDIA SCAN & SAFE CLEANUP
  // =========================================================================
  router.get('/api/admin/site-cms/media/orphans', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const assets = db.prepare('SELECT * FROM media_assets ORDER BY created_at DESC').all();
    const orphans = [];
    for (const a of assets) {
      const refs = getMediaUsageReferences(a.public_url);
      if (refs.length === 0) {
        orphans.push({
          id: a.id,
          filename: a.filename,
          publicUrl: a.public_url,
          byteSize: Number(a.byte_size || 0),
          createdAt: a.created_at
        });
      }
    }
    return res.json({ success: true, count: orphans.length, orphans });
  });

  router.post('/api/admin/site-cms/media/orphans/cleanup', requireAdmin, requireCsrf, async (req, res) => {
    const db = getDb();
    const assets = db.prepare('SELECT * FROM media_assets').all();
    let deletedCount = 0;
    let reclaimedBytes = 0;

    for (const a of assets) {
      const refs = getMediaUsageReferences(a.public_url);
      if (refs.length > 0) continue;
      const targetPath = path.resolve(UPLOADS_DIR, a.filename);
      if (targetPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(targetPath)) {
        await fs.promises.unlink(targetPath).catch(() => {});
      }
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(a.id);
      deletedCount += 1;
      reclaimedBytes += Number(a.byte_size || 0);
    }

    recordAuditLog({
      actor: req.adminUser?.username || 'admin',
      action: 'media_orphans_cleanup',
      entityType: 'media',
      entityId: `${deletedCount}-assets`,
      details: { deletedCount, reclaimedBytes }
    });

    return res.json({ success: true, deletedCount, reclaimedBytes });
  });

  // =========================================================================
  // AUDIT LOGS & LEADS VIEWER
  // =========================================================================
  router.get('/api/admin/site-cms/audit-logs', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 80));
    const action = cleanPlain(String(req.query.action || ''), 60);
    const rows = action
      ? db.prepare('SELECT * FROM audit_logs WHERE action = ? ORDER BY created_at DESC LIMIT ?').all(action, limit)
      : db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?').all(limit);

    return res.json({
      success: true,
      logs: rows.map((r) => ({
        id: r.id,
        actor: r.actor,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        details: parseJsonSafe(r.details_json, {}),
        ipAddress: r.ip_address || '',
        createdAt: r.created_at
      }))
    });
  });

  router.get('/api/admin/site-cms/leads', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const consultations = db.prepare('SELECT * FROM consultation_requests ORDER BY created_at DESC LIMIT 100').all().map((r) => ({
      id: r.id,
      requestRef: r.request_ref,
      name: r.name,
      email: r.email,
      phone: r.phone,
      service: r.service,
      contactMethod: r.contact_method,
      budget: r.budget,
      timing: r.timing,
      projectDescription: r.project_description,
      notes: r.notes,
      source: r.source,
      status: r.status,
      emailSent: Boolean(r.email_sent),
      createdAt: r.created_at
    }));
    const newsletter = db.prepare('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 200').all().map((r) => ({
      id: r.id,
      email: r.email,
      language: r.language,
      status: r.status,
      createdAt: r.created_at
    }));
    return res.json({ success: true, consultations, newsletter });
  });

  // =========================================================================
  // BACKUP & RESTORE
  // =========================================================================
  router.get('/api/admin/site-cms/backups', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      return res.json({ success: true, backups: listBackups() });
    } catch (err) {
      return res.status(500).json({ success: false, error: 'Failed to list backups.' });
    }
  });

  router.post('/api/admin/site-cms/backups/create', requireAdmin, requireCsrf, (req, res) => {
    try {
      const adminName = req.adminUser?.username || 'admin';
      const label = cleanPlain(String(req.body?.label || 'manual'), 20) || 'manual';
      const manifest = createBackup({ label, createdBy: adminName });
      recordAuditLog({
        actor: adminName,
        action: 'backup_create',
        entityType: 'backup',
        entityId: manifest.name,
        details: manifest
      });
      return res.status(201).json({ success: true, backup: manifest });
    } catch (err) {
      console.error('[BACKUP] Create error:', err);
      return res.status(500).json({ success: false, error: 'Failed to create database backup.' });
    }
  });

  router.post('/api/admin/site-cms/backups/:name/restore', requireAdmin, requireCsrf, (req, res) => {
    try {
      const adminName = req.adminUser?.username || 'admin';
      const result = restoreBackup(req.params.name);
      recordAuditLog({
        actor: adminName,
        action: 'backup_restore',
        entityType: 'backup',
        entityId: result.restoredName
      });
      return res.json({ success: true, ...result });
    } catch (err) {
      const status = /not found/i.test(err?.message) ? 404 : /invalid/i.test(err?.message) ? 400 : 500;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to restore backup.' });
    }
  });

  return router;
}
