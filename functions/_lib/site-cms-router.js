/* Cloudflare Pages Functions port of server/site-cms-router.js.
   Express router -> Web-standard handler using D1 (env.DB).

   Usage from the central dispatcher:
     import { handleSiteCms } from '../_lib/site-cms-router.js';
     const res = await handleSiteCms(ctx);   // returns Response, or null when the path is not a Site CMS route
*/

import { json, noStore } from './http.js';
import { requireAdmin, requireCsrf } from './auth.js';
import { first, all, run, recordAuditLog } from './db.js';
import { randomUuid, bufToHex } from './crypto.js';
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
  getMediaUsageReferences,
  scanStaticMediaDirectory
} from './site-cms-support.js';

const PAGE_COLLECTIONS_MAP = {
  home: ['process_steps', 'approach_slides'],
  about: ['journey_milestones', 'philosophy_pillars', 'services', 'faqs'],
  service: ['services', 'exclusions'],
  consultation: ['services']
};

const ALLOWED_COLLECTION_KEYS = new Set([
  'process_steps', 'approach_slides', 'journey_milestones', 'philosophy_pillars', 'faqs', 'services', 'exclusions'
]);

const RESERVED_SECTION_TYPES = new Set([
  'hero', 'manifesto', 'studio_about', 'consultation_intro', 'overview_band', 'services_list',
  'exclusions_band', 'gallery_ref', 'before_after_ref', 'reviews_ref', 'process', 'approach_slider',
  'about_hero', 'founder_story', 'journey_timeline', 'philosophy_pillars', 'services_carousel',
  'faq_accordion', 'business_card', 'contact_band'
]);

const ok = (data, status = 200) => json({ success: true, ...data }, { status });
const fail = (message, status = 400, extra = {}) => json({ success: false, error: message, ...extra }, { status });
const changesOf = (res) => Number(res?.meta?.changes ?? 0);

async function sha1Hex(str) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(String(str ?? '')));
  return bufToHex(digest);
}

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

async function buildPublicSitePayload(env, { pageKey, lang, mode = 'published' }) {
  const cleanLang = SUPPORTED_WEBSITE_LANGS.includes(lang) ? lang : 'nl';
  const isDraft = mode === 'draft';

  const globalsRaw = {};
  for (const row of await all(env, 'SELECT setting_key, draft_json, published_json FROM cms_global_settings')) {
    const data = parseJsonSafe(isDraft ? row.draft_json : row.published_json, {});
    const out = { ...data };
    if (data.i18n) {
      out.localized = resolveLangWithFallback(data.i18n, cleanLang).resolved;
    }
    globalsRaw[row.setting_key] = out;
  }

  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return null;

  const seoMap = parseJsonSafe(isDraft ? pageRow.seo_draft_json : pageRow.seo_published_json, {});
  const seo = resolveLangWithFallback(seoMap, cleanLang).resolved;
  const sectionOrder = parseJsonSafe(
    isDraft ? pageRow.section_order_draft_json : pageRow.section_order_published_json,
    []
  );

  const visCol = isDraft ? 'is_visible_draft' : 'is_visible_published';
  const secRows = await all(
    env,
    `SELECT id, page_key, section_key, section_type, title_label, display_order,
            is_visible_draft, is_visible_published, is_core, draft_json, published_json
     FROM cms_page_sections
     WHERE page_key = ? AND is_deleted = 0
     ORDER BY display_order ASC, created_at ASC`,
    pageKey
  );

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

  const orderIdx = new Map(sectionOrder.map((k, i) => [k, i]));
  sections.sort((a, b) => {
    const ia = orderIdx.has(a.sectionKey) ? orderIdx.get(a.sectionKey) : 999 + a.displayOrder;
    const ib = orderIdx.has(b.sectionKey) ? orderIdx.get(b.sectionKey) : 999 + b.displayOrder;
    return ia - ib;
  });

  const collections = {};
  const neededCols = PAGE_COLLECTIONS_MAP[pageKey] || [];
  for (const colKey of neededCols) {
    const colRows = await all(
      env,
      `SELECT id, item_key, display_order, is_visible_draft, is_visible_published, draft_json, published_json
       FROM cms_collections
       WHERE collection_key = ? AND is_deleted = 0
       ORDER BY display_order ASC, created_at ASC`,
      colKey
    );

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
    for (const r of await all(env, 'SELECT public_url, focal_point_json, object_fit FROM media_assets')) {
      mediaStyles[r.public_url] = {
        focalPoint: parseJsonSafe(r.focal_point_json, { x: 50, y: 50 }),
        objectFit: r.object_fit || 'cover'
      };
    }
    for (const r of await all(env, 'SELECT public_url, focal_point_json, object_fit FROM cms_media_overrides')) {
      mediaStyles[r.public_url] = {
        focalPoint: parseJsonSafe(r.focal_point_json, { x: 50, y: 50 }),
        objectFit: r.object_fit || 'cover'
      };
    }
  } catch (_) { /* ignore */ }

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

function conflict(ctx, currentVersion) {
  const body = ctx.body;
  if (body && body.expectedVersion !== undefined && body.expectedVersion !== null && body.expectedVersion !== '') {
    const expected = Number(body.expectedVersion);
    const actual = Number(currentVersion || 1);
    if (Number.isFinite(expected) && expected !== actual) {
      return json({
        success: false,
        code: 'VERSION_CONFLICT',
        error: 'This record was updated elsewhere. Reload to inspect the latest version before saving.',
        currentVersion: actual
      }, { status: 409 });
    }
  }
  return null;
}

const decodeParam = (v) => {
  try { return decodeURIComponent(v); } catch { return v; }
};

// ═══════════════════════════════════════════════════════════════════════════
// HANDLERS
// ═══════════════════════════════════════════════════════════════════════════

async function handlePublicSite(ctx) {
  const pageKey = cleanPlain(String(ctx.url.searchParams.get('page') || 'home'), 40).toLowerCase();
  const lang = cleanPlain(String(ctx.url.searchParams.get('lang') || 'nl'), 10).toLowerCase();
  const payload = await buildPublicSitePayload(ctx.env, { pageKey, lang, mode: 'published' });
  if (!payload) return fail('Page not found.', 404);
  return noStore(json(payload));
}

async function handlePreview(ctx) {
  const pageKey = cleanPlain(String(ctx.url.searchParams.get('page') || 'home'), 40).toLowerCase();
  const lang = cleanPlain(String(ctx.url.searchParams.get('lang') || 'nl'), 10).toLowerCase();
  const payload = await buildPublicSitePayload(ctx.env, { pageKey, lang, mode: 'draft' });
  if (!payload) return fail('Page not found.', 404);
  return noStore(json(payload));
}

async function handleDashboard(ctx) {
  const env = ctx.env;
  const pages = await all(env, 'SELECT * FROM cms_pages');
  const sections = await all(env, 'SELECT * FROM cms_page_sections WHERE is_deleted = 0');
  const globals = await all(env, 'SELECT * FROM cms_global_settings');
  const collections = await all(env, 'SELECT * FROM cms_collections WHERE is_deleted = 0');
  const uploadedMediaCount = Number((await first(env, 'SELECT COUNT(*) AS cnt FROM media_assets'))?.cnt || 0);
  const staticMedia = await scanStaticMediaDirectory();
  const recentVersions = await all(
    env,
    `SELECT id, entity_type, entity_id, action, summary, created_by, created_at
     FROM cms_versions ORDER BY created_at DESC LIMIT 12`
  );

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

  return noStore(ok({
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
  }));
}

async function handleListPages(ctx) {
  const env = ctx.env;
  const pages = await all(env, 'SELECT * FROM cms_pages ORDER BY page_key ASC');
  const secCounts = await all(
    env,
    `SELECT page_key, COUNT(*) AS total, SUM(has_unpublished_changes) AS dirty
     FROM cms_page_sections WHERE is_deleted = 0 GROUP BY page_key`
  );
  const byKey = new Map(secCounts.map((r) => [r.page_key, r]));

  return noStore(ok({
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
  }));
}

async function handleGetPage(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);

  const sectionRows = await all(
    env,
    'SELECT * FROM cms_page_sections WHERE page_key = ? ORDER BY display_order ASC, created_at ASC',
    pageKey
  );

  const activeSections = sectionRows.filter((r) => !r.is_deleted).map(mapAdminSectionRow);
  const deletedSections = sectionRows.filter((r) => Boolean(r.is_deleted)).map(mapAdminSectionRow);

  const boundCollectionKeys = PAGE_COLLECTIONS_MAP[pageKey] || [];
  const collections = {};
  for (const colKey of boundCollectionKeys) {
    const rows = await all(
      env,
      'SELECT * FROM cms_collections WHERE collection_key = ? ORDER BY display_order ASC, created_at ASC',
      colKey
    );
    collections[colKey] = {
      items: rows.filter((r) => !r.is_deleted).map(mapAdminCollectionRow),
      deletedItems: rows.filter((r) => Boolean(r.is_deleted)).map(mapAdminCollectionRow)
    };
  }

  const baseline = await getSiteCmsBaseline(env);

  return noStore(ok({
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
  }));
}

async function handlePageOrder(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);
  const conflictRes = conflict(ctx, pageRow.version);
  if (conflictRes) return conflictRes;

  const order = ctx.body?.order;
  if (!Array.isArray(order) || order.length === 0) {
    return fail('Valid section order array is required.', 400);
  }
  const cleanOrder = order.map((s) => cleanPlain(String(s || ''), 80)).filter(Boolean);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const publishNow = Boolean(ctx.body?.publishNow);

  const nextOrderJson = JSON.stringify(cleanOrder);
  const nextPubOrderJson = publishNow ? nextOrderJson : pageRow.section_order_published_json;
  const dirty = publishNow ? 0 : (nextOrderJson !== pageRow.section_order_published_json || pageRow.seo_draft_json !== pageRow.seo_published_json ? 1 : 0);

  await run(
    env,
    `UPDATE cms_pages
     SET section_order_draft_json = ?, section_order_published_json = ?,
         has_unpublished_changes = ?, version = version + 1, updated_at = ?, updated_by = ?
     WHERE page_key = ?`,
    nextOrderJson, nextPubOrderJson, dirty, now, adminName, pageKey
  );

  for (let idx = 0; idx < cleanOrder.length; idx += 1) {
    await run(
      env,
      'UPDATE cms_page_sections SET display_order = ?, updated_at = ?, updated_by = ? WHERE page_key = ? AND section_key = ?',
      idx + 1, now, adminName, pageKey, cleanOrder[idx]
    );
  }

  await recordCmsVersion(env, {
    entityType: 'page',
    entityId: pageKey,
    action: publishNow ? 'reorder_publish' : 'reorder_draft',
    summary: `Reordered sections on ${pageKey}`,
    snapshot: { pageKey, sectionOrder: cleanOrder, seo: parseJsonSafe(pageRow.seo_draft_json, {}) },
    createdBy: adminName
  });

  if (publishNow) await exportPublishedSnapshotToDisk();
  return ok({ sectionOrder: cleanOrder });
}

async function handlePageOrderRestore(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);

  const baseline = await getSiteCmsBaseline(env);
  const baselineOrder = baseline?.payload?.pages?.[pageKey]?.sectionOrder;
  if (!Array.isArray(baselineOrder)) {
    return fail('Baseline section order not found.', 404);
  }

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const orderJson = JSON.stringify(baselineOrder);

  await run(
    env,
    `UPDATE cms_pages
     SET section_order_draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
     WHERE page_key = ?`,
    orderJson, now, adminName, pageKey
  );

  for (let idx = 0; idx < baselineOrder.length; idx += 1) {
    await run(
      env,
      'UPDATE cms_page_sections SET display_order = ?, updated_at = ? WHERE page_key = ? AND section_key = ?',
      idx + 1, now, pageKey, baselineOrder[idx]
    );
  }

  await recordCmsVersion(env, {
    entityType: 'page',
    entityId: pageKey,
    action: 'restore_order',
    summary: `Restored section order on ${pageKey}`,
    snapshot: { pageKey, sectionOrder: baselineOrder, seo: parseJsonSafe(pageRow.seo_draft_json, {}) },
    createdBy: adminName
  });

  return ok({ sectionOrder: baselineOrder });
}

async function handlePageSeo(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);
  const conflictRes = conflict(ctx, pageRow.version);
  if (conflictRes) return conflictRes;

  const existingDraftSeo = parseJsonSafe(pageRow.seo_draft_json, {});
  const mergedSeo = sanitizeSeoMap(existingDraftSeo, ctx.body?.seo || ctx.body);
  const nextSeoJson = JSON.stringify(mergedSeo);
  const publishNow = ctx.body?.action === 'publish' || Boolean(ctx.body?.publishNow);
  const discardDraft = ctx.body?.action === 'discardDraft';
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  if (discardDraft) {
    await run(
      env,
      `UPDATE cms_pages SET seo_draft_json = seo_published_json,
         has_unpublished_changes = CASE WHEN section_order_draft_json != section_order_published_json THEN 1 ELSE 0 END,
         updated_at = ?, updated_by = ?
       WHERE page_key = ?`,
      now, adminName, pageKey
    );
  } else {
    const nextPubSeo = publishNow ? nextSeoJson : pageRow.seo_published_json;
    const dirty = publishNow ? (pageRow.section_order_draft_json !== pageRow.section_order_published_json ? 1 : 0) : 1;
    await run(
      env,
      `UPDATE cms_pages SET seo_draft_json = ?, seo_published_json = ?, has_unpublished_changes = ?,
         version = version + 1, updated_at = ?, updated_by = ?
       WHERE page_key = ?`,
      nextSeoJson, nextPubSeo, dirty, now, adminName, pageKey
    );

    await recordCmsVersion(env, {
      entityType: 'page',
      entityId: pageKey,
      action: publishNow ? 'publish_seo' : 'save_seo_draft',
      summary: `${publishNow ? 'Published' : 'Saved draft'} SEO for ${pageKey}`,
      snapshot: { pageKey, seo: mergedSeo, sectionOrder: parseJsonSafe(pageRow.section_order_draft_json, []) },
      createdBy: adminName
    });
  }

  if (publishNow) await exportPublishedSnapshotToDisk();
  const updated = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  return ok({
    seoDraft: parseJsonSafe(updated.seo_draft_json, {}),
    seoPublished: parseJsonSafe(updated.seo_published_json, {}),
    hasUnpublishedChanges: Boolean(updated.has_unpublished_changes)
  });
}

async function handlePageSeoRestore(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);

  const baseline = await getSiteCmsBaseline(env);
  const baseSeo = baseline?.payload?.pages?.[pageKey]?.seo;
  if (!baseSeo) return fail('Baseline SEO missing.', 404);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  await run(
    env,
    `UPDATE cms_pages SET seo_draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
     WHERE page_key = ?`,
    JSON.stringify(baseSeo), now, adminName, pageKey
  );
  await recordCmsVersion(env, {
    entityType: 'page',
    entityId: pageKey,
    action: 'restore_seo',
    summary: `Restored default SEO for ${pageKey}`,
    snapshot: { pageKey, seo: baseSeo, sectionOrder: parseJsonSafe(pageRow.section_order_draft_json, []) },
    createdBy: adminName
  });
  return ok({ seoDraft: baseSeo });
}

async function handlePagePublish(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const boundCols = PAGE_COLLECTIONS_MAP[pageKey] || [];

  await run(
    env,
    `UPDATE cms_pages
     SET seo_published_json = seo_draft_json,
         section_order_published_json = section_order_draft_json,
         has_unpublished_changes = 0,
         version = version + 1,
         updated_at = ?, updated_by = ?
     WHERE page_key = ?`,
    now, adminName, pageKey
  );

  await run(
    env,
    `UPDATE cms_page_sections
     SET published_json = draft_json,
         is_visible_published = is_visible_draft,
         has_unpublished_changes = 0,
         version = version + 1,
         updated_at = ?, updated_by = ?
     WHERE page_key = ? AND is_deleted = 0`,
    now, adminName, pageKey
  );

  for (const colKey of boundCols) {
    await run(
      env,
      `UPDATE cms_collections
       SET published_json = draft_json,
           is_visible_published = is_visible_draft,
           has_unpublished_changes = 0,
           version = version + 1,
           updated_at = ?, updated_by = ?
       WHERE collection_key = ? AND is_deleted = 0`,
      now, adminName, colKey
    );
  }

  const secSnapshot = await all(env, 'SELECT * FROM cms_page_sections WHERE page_key = ? AND is_deleted = 0', pageKey);
  await recordCmsVersion(env, {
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

  await exportPublishedSnapshotToDisk();
  return ok({ publishedAt: now });
}

async function handlePageRestoreBaseline(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const baseline = await getSiteCmsBaseline(env);
  const basePage = baseline?.payload?.pages?.[pageKey];
  if (!basePage) return fail('Page baseline not found.', 404);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const baseSections = (baseline?.payload?.sections || []).filter((s) => s.pageKey === pageKey);

  await run(
    env,
    `UPDATE cms_pages
     SET seo_draft_json = ?, section_order_draft_json = ?,
         has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
     WHERE page_key = ?`,
    JSON.stringify(basePage.seo), JSON.stringify(basePage.sectionOrder), now, adminName, pageKey
  );

  for (const sec of baseSections) {
    await run(
      env,
      `UPDATE cms_page_sections
       SET draft_json = ?, is_visible_draft = 1, is_deleted = 0, display_order = ?,
           has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
       WHERE page_key = ? AND section_key = ?`,
      JSON.stringify(sec.content), sec.displayOrder, now, adminName, pageKey, sec.sectionKey
    );
  }

  await recordCmsVersion(env, {
    entityType: 'page',
    entityId: pageKey,
    action: 'restore_page_baseline',
    summary: `Loaded baseline draft for page "${pageKey}"`,
    snapshot: { pageKey, seo: basePage.seo, sectionOrder: basePage.sectionOrder },
    createdBy: adminName
  });

  return ok({});
}

async function handleCreateSection(ctx, match) {
  const env = ctx.env;
  const pageKey = cleanPlain(decodeParam(match[1]), 40).toLowerCase();
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', pageKey);
  if (!pageRow) return fail('Page not found.', 404);

  const tplKey = cleanPlain(ctx.body?.templateType || 'editorial_banner', 40);
  const tpl = SECTION_TEMPLATES[tplKey];
  if (!tpl) return fail('Invalid section template.', 400);

  const uid = randomUuid().slice(0, 8);
  const sectionKey = `custom_${tpl.sectionType}_${uid}`;
  const id = `sec-${pageKey}-${sectionKey}`;
  const titleLabel = cleanPlain(ctx.body?.titleLabel || tpl.titleLabel, 120) || tpl.titleLabel;
  const content = mergeStructuredContent(tpl.defaultContent, ctx.body?.content || {});
  const json2 = JSON.stringify(content);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const maxOrder = Number((await first(env, 'SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_page_sections WHERE page_key = ?', pageKey))?.m || 0);

  await run(
    env,
    `INSERT INTO cms_page_sections (
       id, page_key, section_key, section_type, title_label, display_order,
       is_visible_draft, is_visible_published, is_core, is_deleted,
       has_unpublished_changes, draft_json, published_json, version,
       created_at, updated_at, updated_by
     ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, 1, ?, ?, ?)`,
    id, pageKey, sectionKey, tpl.sectionType, titleLabel, maxOrder + 1, json2, json2, now, now, adminName
  );

  const order = parseJsonSafe(pageRow.section_order_draft_json, []);
  order.push(sectionKey);
  await run(
    env,
    'UPDATE cms_pages SET section_order_draft_json = ?, has_unpublished_changes = 1, updated_at = ?, updated_by = ? WHERE page_key = ?',
    JSON.stringify(order), now, adminName, pageKey
  );

  await recordCmsVersion(env, {
    entityType: 'page_section',
    entityId: id,
    action: 'create_section',
    summary: `Added custom section "${titleLabel}" on ${pageKey}`,
    snapshot: { id, pageKey, sectionKey, draft: content },
    createdBy: adminName
  });

  const created = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', id);
  return json({ success: true, section: mapAdminSectionRow(created) }, { status: 201 });
}

async function handleDuplicateSection(ctx, match) {
  const env = ctx.env;
  const src = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ? AND is_deleted = 0', decodeParam(match[1]));
  if (!src) return fail('Section not found.', 404);

  const uid = randomUuid().slice(0, 6);
  const nextSectionKey = `${src.section_key}_copy_${uid}`;
  const nextId = `sec-${src.page_key}-${nextSectionKey}`;
  const nextTitle = `${src.title_label} (Copy)`.slice(0, 120);
  const nextType = RESERVED_SECTION_TYPES.has(src.section_type) ? 'editorial_banner' : src.section_type;
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const pageRow = await first(env, 'SELECT * FROM cms_pages WHERE page_key = ?', src.page_key);
  const maxOrder = Number((await first(env, 'SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_page_sections WHERE page_key = ?', src.page_key))?.m || 0);

  await run(
    env,
    `INSERT INTO cms_page_sections (
       id, page_key, section_key, section_type, title_label, display_order,
       is_visible_draft, is_visible_published, is_core, is_deleted,
       has_unpublished_changes, draft_json, published_json, version,
       created_at, updated_at, updated_by
     ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, 1, ?, ?, ?)`,
    nextId, src.page_key, nextSectionKey, nextType, nextTitle, maxOrder + 1, src.draft_json, src.draft_json, now, now, adminName
  );

  if (pageRow) {
    const order = parseJsonSafe(pageRow.section_order_draft_json, []);
    const idx = order.indexOf(src.section_key);
    if (idx >= 0) order.splice(idx + 1, 0, nextSectionKey);
    else order.push(nextSectionKey);
    await run(
      env,
      'UPDATE cms_pages SET section_order_draft_json = ?, has_unpublished_changes = 1, updated_at = ? WHERE page_key = ?',
      JSON.stringify(order), now, src.page_key
    );
  }

  await recordCmsVersion(env, {
    entityType: 'page_section',
    entityId: nextId,
    action: 'duplicate_section',
    summary: `Duplicated section "${src.title_label}"`,
    snapshot: { id: nextId, pageKey: src.page_key, sectionKey: nextSectionKey, draft: parseJsonSafe(src.draft_json, {}) },
    createdBy: adminName
  });

  const created = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', nextId);
  return json({ success: true, section: mapAdminSectionRow(created) }, { status: 201 });
}

async function handlePatchSection(ctx, match) {
  const env = ctx.env;
  const existing = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ? AND is_deleted = 0', decodeParam(match[1]));
  if (!existing) return fail('Section not found.', 404);
  const conflictRes = conflict(ctx, existing.version);
  if (conflictRes) return conflictRes;

  const body = ctx.body || {};
  const action = cleanPlain(body.action || 'saveDraft', 30);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  const existingDraft = parseJsonSafe(existing.draft_json, {});
  const nextDraftObj = body.content !== undefined ? mergeStructuredContent(existingDraft, body.content) : existingDraft;
  const nextDraftJson = JSON.stringify(nextDraftObj);
  const nextTitle = body.titleLabel !== undefined ? (cleanPlain(body.titleLabel, 120) || existing.title_label) : existing.title_label;
  const nextVisDraft = body.isVisibleDraft !== undefined ? (body.isVisibleDraft ? 1 : 0) : existing.is_visible_draft;

  if (action === 'discardDraft') {
    await run(
      env,
      `UPDATE cms_page_sections
       SET draft_json = published_json, is_visible_draft = is_visible_published,
           has_unpublished_changes = 0, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      now, adminName, existing.id
    );
  } else if (action === 'unpublish') {
    await run(
      env,
      `UPDATE cms_page_sections
       SET is_visible_draft = 0, is_visible_published = 0,
           has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      now, adminName, existing.id
    );
  } else if (action === 'publish' || body.publishNow === true) {
    await run(
      env,
      `UPDATE cms_page_sections
       SET title_label = ?, draft_json = ?, published_json = ?,
           is_visible_draft = ?, is_visible_published = ?,
           has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      nextTitle, nextDraftJson, nextDraftJson, nextVisDraft, nextVisDraft, now, adminName, existing.id
    );

    await recordCmsVersion(env, {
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
    await run(
      env,
      `UPDATE cms_page_sections
       SET title_label = ?, draft_json = ?, is_visible_draft = ?,
           has_unpublished_changes = ?, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      nextTitle, nextDraftJson, nextVisDraft, isDirty, now, adminName, existing.id
    );

    await recordCmsVersion(env, {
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

  if (action === 'publish' || action === 'unpublish' || body.publishNow === true) {
    await exportPublishedSnapshotToDisk();
  }
  const updated = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', existing.id);
  return ok({ section: mapAdminSectionRow(updated) });
}

async function handleDeleteSection(ctx, match) {
  const env = ctx.env;
  const existing = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', decodeParam(match[1]));
  if (!existing) return fail('Section not found.', 404);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  await run(
    env,
    `UPDATE cms_page_sections
     SET is_deleted = 1, is_visible_draft = 0, is_visible_published = 0,
         has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
     WHERE id = ?`,
    now, adminName, existing.id
  );

  await recordCmsVersion(env, {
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

  await exportPublishedSnapshotToDisk();
  return ok({ deletedId: existing.id });
}

async function handleRestoreSection(ctx, match) {
  const env = ctx.env;
  const existing = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', decodeParam(match[1]));
  if (!existing) return fail('Section not found.', 404);

  const scope = cleanPlain(ctx.body?.scope || 'section', 30);
  const lang = cleanPlain(ctx.body?.lang || 'nl', 10);
  const fieldPath = cleanPlain(ctx.body?.fieldPath || '', 80);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  if (scope === 'undelete') {
    await run(
      env,
      `UPDATE cms_page_sections
       SET is_deleted = 0, is_visible_draft = 1, has_unpublished_changes = 1,
           version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      now, adminName, existing.id
    );
    const restored = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', existing.id);
    return ok({ section: mapAdminSectionRow(restored) });
  }

  const baseline = await getSiteCmsBaseline(env);
  const baseSec = (baseline?.payload?.sections || []).find(
    (s) => s.id === existing.id || (s.pageKey === existing.page_key && s.sectionKey === existing.section_key)
  );
  if (!baseSec) {
    return fail('No baseline default exists for this custom section.', 404);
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

  await run(
    env,
    `UPDATE cms_page_sections
     SET draft_json = ?, is_deleted = 0, is_visible_draft = 1,
         has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
     WHERE id = ?`,
    JSON.stringify(nextDraft), now, adminName, existing.id
  );

  await recordCmsVersion(env, {
    entityType: 'page_section',
    entityId: existing.id,
    action: `restore_${scope}`,
    summary: `Restored ${scope} default on "${existing.title_label}"`,
    snapshot: { id: existing.id, pageKey: existing.page_key, sectionKey: existing.section_key, draft: nextDraft },
    createdBy: adminName
  });

  const updated = await first(env, 'SELECT * FROM cms_page_sections WHERE id = ?', existing.id);
  return ok({ section: mapAdminSectionRow(updated) });
}

async function handleListGlobals(ctx) {
  const env = ctx.env;
  const baseline = (await getSiteCmsBaseline(env))?.payload?.globals || {};
  const rows = await all(env, 'SELECT * FROM cms_global_settings ORDER BY setting_key ASC');
  return noStore(ok({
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
  }));
}

async function handleUpdateGlobal(ctx, match) {
  const env = ctx.env;
  const key = cleanPlain(decodeParam(match[1]), 60);
  const existing = await first(env, 'SELECT * FROM cms_global_settings WHERE setting_key = ?', key);
  if (!existing) return fail('Global setting not found.', 404);
  const conflictRes = conflict(ctx, existing.version);
  if (conflictRes) return conflictRes;

  const body = ctx.body || {};
  const action = cleanPlain(body.action || 'saveDraft', 30);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const currentDraft = parseJsonSafe(existing.draft_json, {});
  const mergedDraft = body.data !== undefined ? mergeStructuredContent(currentDraft, body.data) : mergeStructuredContent(currentDraft, body);
  const draftJson = JSON.stringify(mergedDraft);

  if (action === 'discardDraft') {
    await run(
      env,
      `UPDATE cms_global_settings
       SET draft_json = published_json, has_unpublished_changes = 0, updated_at = ?, updated_by = ?
       WHERE setting_key = ?`,
      now, adminName, key
    );
  } else if (action === 'publish' || body.publishNow === true) {
    await run(
      env,
      `UPDATE cms_global_settings
       SET draft_json = ?, published_json = ?, has_unpublished_changes = 0,
           version = version + 1, updated_at = ?, updated_by = ?
       WHERE setting_key = ?`,
      draftJson, draftJson, now, adminName, key
    );

    await recordCmsVersion(env, {
      entityType: 'global_setting',
      entityId: key,
      action: 'publish_global',
      summary: `Published global settings: ${key}`,
      snapshot: { settingKey: key, data: mergedDraft },
      createdBy: adminName
    });
  } else {
    const dirty = draftJson !== existing.published_json ? 1 : 0;
    await run(
      env,
      `UPDATE cms_global_settings
       SET draft_json = ?, has_unpublished_changes = ?, version = version + 1, updated_at = ?, updated_by = ?
       WHERE setting_key = ?`,
      draftJson, dirty, now, adminName, key
    );

    await recordCmsVersion(env, {
      entityType: 'global_setting',
      entityId: key,
      action: 'save_global_draft',
      summary: `Saved draft global settings: ${key}`,
      snapshot: { settingKey: key, data: mergedDraft },
      createdBy: adminName
    });
  }

  if (action === 'publish' || body.publishNow === true) await exportPublishedSnapshotToDisk();
  const updated = await first(env, 'SELECT * FROM cms_global_settings WHERE setting_key = ?', key);
  return ok({
    setting: {
      settingKey: updated.setting_key,
      draft: parseJsonSafe(updated.draft_json, {}),
      published: parseJsonSafe(updated.published_json, {}),
      hasUnpublishedChanges: Boolean(updated.has_unpublished_changes),
      version: Number(updated.version || 1),
      updatedAt: updated.updated_at
    }
  });
}

async function handleRestoreGlobal(ctx, match) {
  const env = ctx.env;
  const key = cleanPlain(decodeParam(match[1]), 60);
  const existing = await first(env, 'SELECT * FROM cms_global_settings WHERE setting_key = ?', key);
  if (!existing) return fail('Global setting not found.', 404);

  const baseData = (await getSiteCmsBaseline(env))?.payload?.globals?.[key];
  if (!baseData) return fail('No baseline for global setting.', 404);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  await run(
    env,
    `UPDATE cms_global_settings
     SET draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
     WHERE setting_key = ?`,
    JSON.stringify(baseData), now, adminName, key
  );

  await recordCmsVersion(env, {
    entityType: 'global_setting',
    entityId: key,
    action: 'restore_global',
    summary: `Restored baseline draft for global settings: ${key}`,
    snapshot: { settingKey: key, data: baseData },
    createdBy: adminName
  });

  return ok({ draft: baseData });
}

async function handleGetCollection(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  const rows = await all(
    env,
    'SELECT * FROM cms_collections WHERE collection_key = ? ORDER BY display_order ASC, created_at ASC',
    collectionKey
  );

  const baselineItems = (await getSiteCmsBaseline(env))?.payload?.collections?.[collectionKey] || [];
  const baseKeys = new Set(baselineItems.map((it) => it.itemKey));

  return noStore(ok({
    collectionKey,
    items: rows.filter((r) => !r.is_deleted).map((r) => ({
      ...mapAdminCollectionRow(r),
      hasDefaultSnapshot: baseKeys.has(r.item_key)
    })),
    deletedItems: rows.filter((r) => Boolean(r.is_deleted)).map(mapAdminCollectionRow)
  }));
}

async function handleCreateCollectionItem(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  if (!ALLOWED_COLLECTION_KEYS.has(collectionKey)) {
    return fail('Unsupported collection key.', 400);
  }

  const uid = randomUuid().slice(0, 8);
  const itemKey = `custom-${uid}`;
  const id = `col-${collectionKey}-${itemKey}`;
  const data = mergeStructuredContent({}, ctx.body?.data || {});
  const json2 = JSON.stringify(data);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const maxOrder = Number((await first(env, 'SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_collections WHERE collection_key = ?', collectionKey))?.m || 0);
  const publishNow = Boolean(ctx.body?.publishNow);

  await run(
    env,
    `INSERT INTO cms_collections (
       id, collection_key, item_key, display_order,
       is_visible_draft, is_visible_published, is_core, is_deleted,
       has_unpublished_changes, draft_json, published_json, version,
       created_at, updated_at, updated_by
     ) VALUES (?, ?, ?, ?, 1, ?, 0, 0, ?, ?, ?, 1, ?, ?, ?)`,
    id, collectionKey, itemKey, maxOrder + 1, publishNow ? 1 : 0, publishNow ? 0 : 1, json2, json2, now, now, adminName
  );

  await recordCmsVersion(env, {
    entityType: 'collection_item',
    entityId: id,
    action: publishNow ? 'create_publish_item' : 'create_draft_item',
    summary: `Added item to ${collectionKey}`,
    snapshot: { id, collectionKey, itemKey, draft: data },
    createdBy: adminName
  });

  if (publishNow) await exportPublishedSnapshotToDisk();
  const created = await first(env, 'SELECT * FROM cms_collections WHERE id = ?', id);
  return json({ success: true, item: mapAdminCollectionRow(created) }, { status: 201 });
}

async function handleUpdateCollectionItem(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  const existing = await first(env, 'SELECT * FROM cms_collections WHERE id = ? AND collection_key = ?', decodeParam(match[2]), collectionKey);
  if (!existing) return fail('Collection item not found.', 404);
  const conflictRes = conflict(ctx, existing.version);
  if (conflictRes) return conflictRes;

  const body = ctx.body || {};
  const action = cleanPlain(body.action || 'saveDraft', 30);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const existingDraft = parseJsonSafe(existing.draft_json, {});
  const mergedDraft = body.data !== undefined ? mergeStructuredContent(existingDraft, body.data) : existingDraft;
  const nextDraftJson = JSON.stringify(mergedDraft);
  const nextVisDraft = body.isVisibleDraft !== undefined ? (body.isVisibleDraft ? 1 : 0) : existing.is_visible_draft;

  if (action === 'discardDraft') {
    await run(
      env,
      `UPDATE cms_collections
       SET draft_json = published_json, is_visible_draft = is_visible_published,
           has_unpublished_changes = 0, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      now, adminName, existing.id
    );
  } else if (action === 'publish' || body.publishNow === true) {
    await run(
      env,
      `UPDATE cms_collections
       SET draft_json = ?, published_json = ?, is_visible_draft = ?, is_visible_published = ?,
           has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      nextDraftJson, nextDraftJson, nextVisDraft, nextVisDraft, now, adminName, existing.id
    );

    await recordCmsVersion(env, {
      entityType: 'collection_item',
      entityId: existing.id,
      action: 'publish_item',
      summary: `Published item ${existing.item_key} in ${collectionKey}`,
      snapshot: { id: existing.id, collectionKey, itemKey: existing.item_key, isVisibleDraft: Boolean(nextVisDraft), draft: mergedDraft },
      createdBy: adminName
    });
  } else {
    const isDirty = (nextDraftJson !== existing.published_json || nextVisDraft !== existing.is_visible_published) ? 1 : 0;
    await run(
      env,
      `UPDATE cms_collections
       SET draft_json = ?, is_visible_draft = ?, has_unpublished_changes = ?,
           version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      nextDraftJson, nextVisDraft, isDirty, now, adminName, existing.id
    );

    await recordCmsVersion(env, {
      entityType: 'collection_item',
      entityId: existing.id,
      action: 'save_item_draft',
      summary: `Saved draft item ${existing.item_key} in ${collectionKey}`,
      snapshot: { id: existing.id, collectionKey, itemKey: existing.item_key, isVisibleDraft: Boolean(nextVisDraft), draft: mergedDraft },
      createdBy: adminName
    });
  }

  if (action === 'publish' || body.publishNow === true) await exportPublishedSnapshotToDisk();
  const updated = await first(env, 'SELECT * FROM cms_collections WHERE id = ?', existing.id);
  return ok({ item: mapAdminCollectionRow(updated) });
}

async function handleDuplicateCollectionItem(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  const src = await first(env, 'SELECT * FROM cms_collections WHERE id = ? AND collection_key = ? AND is_deleted = 0', decodeParam(match[2]), collectionKey);
  if (!src) return fail('Collection item not found.', 404);

  const uid = randomUuid().slice(0, 6);
  const itemKey = `${src.item_key}-copy-${uid}`;
  const id = `col-${collectionKey}-${itemKey}`;
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  const maxOrder = Number((await first(env, 'SELECT COALESCE(MAX(display_order), 0) AS m FROM cms_collections WHERE collection_key = ?', collectionKey))?.m || 0);

  await run(
    env,
    `INSERT INTO cms_collections (
       id, collection_key, item_key, display_order,
       is_visible_draft, is_visible_published, is_core, is_deleted,
       has_unpublished_changes, draft_json, published_json, version,
       created_at, updated_at, updated_by
     ) VALUES (?, ?, ?, ?, 1, 0, 0, 0, 1, ?, ?, 1, ?, ?, ?)`,
    id, collectionKey, itemKey, maxOrder + 1, src.draft_json, src.draft_json, now, now, adminName
  );

  const created = await first(env, 'SELECT * FROM cms_collections WHERE id = ?', id);
  return json({ success: true, item: mapAdminCollectionRow(created) }, { status: 201 });
}

async function handleReorderCollection(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  const order = ctx.body?.order;
  if (!Array.isArray(order) || order.length === 0) {
    return fail('Order array is required.', 400);
  }
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  for (let idx = 0; idx < order.length; idx += 1) {
    const id = order[idx];
    if (typeof id === 'string') {
      await run(
        env,
        'UPDATE cms_collections SET display_order = ?, updated_at = ?, updated_by = ? WHERE id = ? AND collection_key = ?',
        idx + 1, now, adminName, id, collectionKey
      );
    }
  }
  return ok({});
}

async function handleDeleteCollectionItem(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  const existing = await first(env, 'SELECT * FROM cms_collections WHERE id = ? AND collection_key = ?', decodeParam(match[2]), collectionKey);
  if (!existing) return fail('Collection item not found.', 404);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  await run(
    env,
    `UPDATE cms_collections
     SET is_deleted = 1, is_visible_draft = 0, is_visible_published = 0,
         has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
     WHERE id = ?`,
    now, adminName, existing.id
  );

  await recordCmsVersion(env, {
    entityType: 'collection_item',
    entityId: existing.id,
    action: 'soft_delete_item',
    summary: `Removed ${existing.item_key} from ${collectionKey}`,
    snapshot: { id: existing.id, collectionKey, itemKey: existing.item_key, draft: parseJsonSafe(existing.draft_json, {}) },
    createdBy: adminName
  });

  await exportPublishedSnapshotToDisk();
  return ok({ deletedId: existing.id });
}

async function handleRestoreCollection(ctx, match) {
  const env = ctx.env;
  const collectionKey = cleanPlain(decodeParam(match[1]), 60);
  const itemId = cleanPlain(ctx.body?.itemId || '', 100);
  const scope = cleanPlain(ctx.body?.scope || 'baseline', 30);
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  if (scope === 'undelete' && itemId) {
    await run(
      env,
      `UPDATE cms_collections
       SET is_deleted = 0, is_visible_draft = 1, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ? AND collection_key = ?`,
      now, adminName, itemId, collectionKey
    );
    return ok({});
  }

  const baseItems = (await getSiteCmsBaseline(env))?.payload?.collections?.[collectionKey];
  if (!Array.isArray(baseItems)) return fail('No baseline for collection.', 404);

  const targetItems = itemId
    ? baseItems.filter((it) => `col-${collectionKey}-${it.itemKey}` === itemId)
    : baseItems;

  for (const it of targetItems) {
    const id = `col-${collectionKey}-${it.itemKey}`;
    const json2 = JSON.stringify(it.data);
    await run(
      env,
      `INSERT INTO cms_collections (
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
         updated_by = excluded.updated_by`,
      id, collectionKey, it.itemKey, it.displayOrder, json2, json2, now, now, adminName
    );
  }

  await recordCmsVersion(env, {
    entityType: 'collection',
    entityId: collectionKey,
    action: 'restore_collection',
    summary: `Restored baseline defaults for ${collectionKey}`,
    snapshot: { collectionKey, count: targetItems.length },
    createdBy: adminName
  });

  return ok({});
}

async function handleMediaList(ctx) {
  const env = ctx.env;
  const uploadedRows = await all(env, 'SELECT * FROM media_assets ORDER BY created_at DESC');
  const staticItems = await scanStaticMediaDirectory(ctx.url.searchParams.get('refresh') === '1');
  const overrides = new Map((await all(env, 'SELECT * FROM cms_media_overrides')).map((r) => [r.public_url, r]));

  const search = cleanPlain(String(ctx.url.searchParams.get('search') || ''), 80).toLowerCase();
  const folder = cleanPlain(String(ctx.url.searchParams.get('folder') || ''), 60).toLowerCase();
  const sourceFilter = cleanPlain(String(ctx.url.searchParams.get('source') || ''), 20).toLowerCase();
  const unusedOnly = ctx.url.searchParams.get('unused') === '1';

  const combined = [];

  for (const row of uploadedRows) {
    const refs = await getMediaUsageReferences(env, row.public_url);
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
    const refs = await getMediaUsageReferences(env, st.publicUrl);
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

  return noStore(ok({
    total: filtered.length,
    folders: Array.from(foldersSet).sort(),
    items: filtered
  }));
}

async function handleUpdateMedia(ctx, match) {
  const env = ctx.env;
  const id = decodeParam(match[1] || '');
  const body = ctx.body || {};
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  const altI18n = sanitizeFieldValue('altI18n', body.altI18n || {});
  const captionI18n = sanitizeFieldValue('captionI18n', body.captionI18n || {});
  const focalPoint = normalizeFocalPoint(body.focalPoint);
  const objectFit = normalizeObjectFit(body.objectFit);
  const folder = cleanPlain(body.folder || 'general', 40).toLowerCase() || 'general';

  if (id.startsWith('static:')) {
    const publicUrl = '/' + id.slice('static:'.length).replace(/^\/+/, '');
    const mediaKey = (await sha1Hex(publicUrl)).slice(0, 16);
    await run(
      env,
      `INSERT INTO cms_media_overrides (
         media_key, public_url, alt_i18n_json, caption_i18n_json, focal_point_json, object_fit, folder, updated_at, updated_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(public_url) DO UPDATE SET
         alt_i18n_json = excluded.alt_i18n_json,
         caption_i18n_json = excluded.caption_i18n_json,
         focal_point_json = excluded.focal_point_json,
         object_fit = excluded.object_fit,
         folder = excluded.folder,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`,
      mediaKey, publicUrl, JSON.stringify(altI18n), JSON.stringify(captionI18n), JSON.stringify(focalPoint), objectFit, folder, now, adminName
    );

    return ok({ publicUrl, focalPoint, objectFit, altI18n, captionI18n });
  }

  const asset = await first(env, 'SELECT * FROM media_assets WHERE id = ?', id);
  if (!asset) return fail('Media asset not found.', 404);

  await run(
    env,
    `UPDATE media_assets
     SET alt_i18n_json = ?, caption_i18n_json = ?, focal_point_json = ?, object_fit = ?, folder = ?
     WHERE id = ?`,
    JSON.stringify(altI18n), JSON.stringify(captionI18n), JSON.stringify(focalPoint), objectFit, folder, asset.id
  );

  return ok({ id: asset.id, focalPoint, objectFit, altI18n, captionI18n });
}

async function handleDeleteMedia(ctx, match) {
  const env = ctx.env;
  const id = decodeParam(match[1] || '');
  if (id.startsWith('static:')) {
    return fail('Built-in repository images cannot be deleted from disk.', 400);
  }

  const asset = await first(env, 'SELECT * FROM media_assets WHERE id = ?', id);
  if (!asset) return fail('Media asset not found.', 404);

  const refs = await getMediaUsageReferences(env, asset.public_url);
  if (refs.length > 0) {
    return fail('Cannot delete image because it is actively referenced in website content.', 409, { references: refs });
  }

  await run(env, 'DELETE FROM media_assets WHERE id = ?', asset.id);
  return ok({ deletedId: asset.id });
}

async function handleHistory(ctx) {
  const env = ctx.env;
  const limit = Math.min(100, Math.max(10, Number(ctx.url.searchParams.get('limit')) || 60));
  const rows = await all(
    env,
    `SELECT id, entity_type, entity_id, action, summary, created_by, created_at
     FROM cms_versions ORDER BY created_at DESC LIMIT ?`,
    limit
  );

  return noStore(ok({
    versions: rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      action: r.action,
      summary: r.summary,
      createdBy: r.created_by || 'admin',
      createdAt: r.created_at
    }))
  }));
}

async function handleRestoreVersion(ctx, match) {
  const env = ctx.env;
  const ver = await first(env, 'SELECT * FROM cms_versions WHERE id = ?', decodeParam(match[1]));
  if (!ver) return fail('Version snapshot not found.', 404);

  const snap = parseJsonSafe(ver.snapshot_json, null);
  if (!snap) return fail('Corrupted version snapshot.', 400);

  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  if (ver.entity_type === 'global_setting' && snap.settingKey && snap.data) {
    await run(
      env,
      `UPDATE cms_global_settings
       SET draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
       WHERE setting_key = ?`,
      JSON.stringify(snap.data), now, adminName, snap.settingKey
    );
  } else if (ver.entity_type === 'page_section' && snap.id && snap.draft) {
    await run(
      env,
      `UPDATE cms_page_sections
       SET draft_json = ?, is_deleted = 0,
           is_visible_draft = ?,
           has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      JSON.stringify(snap.draft), snap.isVisibleDraft === false ? 0 : 1, now, adminName, snap.id
    );
  } else if (ver.entity_type === 'page' && snap.pageKey) {
    if (snap.seo) {
      await run(
        env,
        `UPDATE cms_pages SET seo_draft_json = ?, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
         WHERE page_key = ?`,
        JSON.stringify(snap.seo), now, adminName, snap.pageKey
      );
    }
    if (Array.isArray(snap.sectionOrder)) {
      await run(
        env,
        `UPDATE cms_pages SET section_order_draft_json = ?, has_unpublished_changes = 1, updated_at = ?
         WHERE page_key = ?`,
        JSON.stringify(snap.sectionOrder), now, snap.pageKey
      );
    }
    if (Array.isArray(snap.sections)) {
      for (const s of snap.sections) {
        if (s.id && s.draft) {
          await run(
            env,
            `UPDATE cms_page_sections
             SET draft_json = ?, is_visible_draft = ?, is_deleted = 0, has_unpublished_changes = 1, updated_at = ?
             WHERE id = ?`,
            JSON.stringify(s.draft), s.isVisibleDraft === false ? 0 : 1, now, s.id
          );
        }
      }
    }
  } else if (ver.entity_type === 'collection_item' && snap.id && snap.draft) {
    await run(
      env,
      `UPDATE cms_collections
       SET draft_json = ?, is_deleted = 0,
           is_visible_draft = ?,
           has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
       WHERE id = ?`,
      JSON.stringify(snap.draft), snap.isVisibleDraft === false ? 0 : 1, now, adminName, snap.id
    );
  }

  await recordCmsVersion(env, {
    entityType: ver.entity_type,
    entityId: ver.entity_id,
    action: 'restore_version',
    summary: `Restored draft from version (${ver.summary || ver.action})`,
    snapshot: snap,
    createdBy: adminName
  });

  return ok({ restoredEntity: ver.entity_type, entityId: ver.entity_id });
}

async function handleExportPublished(ctx) {
  const env = ctx.env;
  await exportPublishedSnapshotToDisk();
  const pages = {};
  for (const pKey of ['home', 'about', 'service', 'consultation']) {
    pages[pKey] = {};
    for (const lang of SUPPORTED_WEBSITE_LANGS) {
      pages[pKey][lang] = await buildPublicSitePayload(env, { pageKey: pKey, lang, mode: 'published' });
    }
  }
  return noStore(ok({
    exportedAt: new Date().toISOString(),
    version: SITE_CMS_SNAPSHOT_VERSION,
    pages
  }));
}

async function handlePublishAll(ctx) {
  const env = ctx.env;
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';

  const pInfo = await run(
    env,
    `UPDATE cms_pages
     SET seo_published_json = seo_draft_json,
         section_order_published_json = section_order_draft_json,
         has_unpublished_changes = 0,
         version = version + 1,
         updated_at = ?, updated_by = ?
     WHERE has_unpublished_changes = 1`,
    now, adminName
  );

  const sInfo = await run(
    env,
    `UPDATE cms_page_sections
     SET published_json = draft_json,
         is_visible_published = is_visible_draft,
         has_unpublished_changes = 0,
         version = version + 1,
         updated_at = ?, updated_by = ?
     WHERE has_unpublished_changes = 1 AND is_deleted = 0`,
    now, adminName
  );

  const gInfo = await run(
    env,
    `UPDATE cms_global_settings
     SET published_json = draft_json,
         has_unpublished_changes = 0,
         version = version + 1,
         updated_at = ?, updated_by = ?
     WHERE has_unpublished_changes = 1`,
    now, adminName
  );

  const cInfo = await run(
    env,
    `UPDATE cms_collections
     SET published_json = draft_json,
         is_visible_published = is_visible_draft,
         has_unpublished_changes = 0,
         version = version + 1,
         updated_at = ?, updated_by = ?
     WHERE has_unpublished_changes = 1 AND is_deleted = 0`,
    now, adminName
  );

  const counts = {
    pages: changesOf(pInfo),
    sections: changesOf(sInfo),
    globals: changesOf(gInfo),
    collections: changesOf(cInfo)
  };
  const totalUpdated = counts.pages + counts.sections + counts.globals + counts.collections;

  await recordCmsVersion(env, {
    entityType: 'site',
    entityId: 'all',
    action: 'publish_all',
    summary: `Published all pending drafts (${totalUpdated} entities)`,
    snapshot: counts,
    createdBy: adminName
  });

  await recordAuditLog(env, {
    actor: adminName,
    action: 'site_cms_publish_all',
    entityType: 'site',
    entityId: 'all',
    details: counts
  });

  await exportPublishedSnapshotToDisk();
  return ok({ publishedAt: now, ...counts, totalUpdated });
}

async function handleBulkSections(ctx) {
  const env = ctx.env;
  const ids = Array.isArray(ctx.body?.ids) ? ctx.body.ids.filter((id) => typeof id === 'string').slice(0, 60) : [];
  const action = cleanPlain(String(ctx.body?.action || ''), 24);
  if (!ids.length || !['publish', 'show', 'hide', 'delete'].includes(action)) {
    return fail('Valid section IDs and action are required.', 400);
  }
  const now = new Date().toISOString();
  const adminName = ctx.adminUser?.username || 'admin';
  let affected = 0;

  for (const id of ids) {
    let res = null;
    if (action === 'publish') {
      res = await run(
        env,
        `UPDATE cms_page_sections
         SET published_json = draft_json, is_visible_published = is_visible_draft,
             has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
         WHERE id = ? AND is_deleted = 0`,
        now, adminName, id
      );
    } else if (action === 'show') {
      res = await run(
        env,
        `UPDATE cms_page_sections
         SET is_visible_draft = 1, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
         WHERE id = ? AND is_deleted = 0`,
        now, adminName, id
      );
    } else if (action === 'hide') {
      res = await run(
        env,
        `UPDATE cms_page_sections
         SET is_visible_draft = 0, has_unpublished_changes = 1, version = version + 1, updated_at = ?, updated_by = ?
         WHERE id = ? AND is_deleted = 0`,
        now, adminName, id
      );
    } else if (action === 'delete') {
      res = await run(
        env,
        `UPDATE cms_page_sections
         SET is_deleted = 1, is_visible_draft = 0, is_visible_published = 0,
             has_unpublished_changes = 0, version = version + 1, updated_at = ?, updated_by = ?
         WHERE id = ?`,
        now, adminName, id
      );
    }
    affected += changesOf(res);
  }

  await recordAuditLog(env, {
    actor: adminName,
    action: `sections_bulk_${action}`,
    entityType: 'page_section',
    entityId: `${affected}-items`,
    details: { action, count: affected }
  });
  if (action === 'publish' || action === 'delete') await exportPublishedSnapshotToDisk();
  return ok({ affected });
}

async function handleSearch(ctx) {
  const env = ctx.env;
  const q = cleanPlain(String(ctx.url.searchParams.get('q') || ''), 100).toLowerCase();
  if (!q || q.length < 2) {
    return noStore(ok({ query: q, results: [] }));
  }

  const results = [];

  for (const sec of await all(env, 'SELECT id, page_key, section_key, title_label, draft_json FROM cms_page_sections WHERE is_deleted = 0')) {
    const hay = `${sec.page_key} ${sec.section_key} ${sec.title_label} ${sec.draft_json}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({ type: 'section', id: sec.id, pageKey: sec.page_key, title: sec.title_label, subtitle: `Section · ${sec.page_key}` });
    }
  }

  for (const col of await all(env, 'SELECT id, collection_key, item_key, draft_json FROM cms_collections WHERE is_deleted = 0')) {
    const hay = `${col.collection_key} ${col.item_key} ${col.draft_json}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({ type: 'collection', id: col.id, collectionKey: col.collection_key, title: `${col.collection_key}: ${col.item_key}`, subtitle: 'Collection item' });
    }
  }

  for (const gl of await all(env, 'SELECT setting_key, draft_json FROM cms_global_settings')) {
    const hay = `${gl.setting_key} ${gl.draft_json}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({ type: 'global', id: gl.setting_key, title: `Global: ${gl.setting_key}`, subtitle: 'Global setting' });
    }
  }

  for (const ga of await all(env, 'SELECT id, category, i18n_json FROM gallery_items')) {
    const hay = `${ga.id} ${ga.category} ${ga.i18n_json}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({ type: 'gallery', id: ga.id, title: `Gallery · ${ga.id}`, subtitle: ga.category });
    }
  }

  for (const ba of await all(env, 'SELECT id, project_number, i18n_json FROM before_after_projects')) {
    const hay = `${ba.id} ${ba.project_number} ${ba.i18n_json}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({ type: 'before-after', id: ba.id, title: `Before & After #${ba.project_number}`, subtitle: 'Portfolio project' });
    }
  }

  for (const rev of await all(env, 'SELECT id, customer_name, customer_city, review_text, status FROM reviews')) {
    const hay = `${rev.customer_name} ${rev.customer_city} ${rev.review_text}`.toLowerCase();
    if (hay.includes(q)) {
      results.push({ type: 'review', id: rev.id, title: rev.customer_name, subtitle: `Review · ${rev.status}` });
    }
  }

  return noStore(ok({ query: q, results: results.slice(0, 40) }));
}

async function handleMediaOrphans(ctx) {
  const env = ctx.env;
  const assets = await all(env, 'SELECT * FROM media_assets ORDER BY created_at DESC');
  const orphans = [];
  for (const a of assets) {
    const refs = await getMediaUsageReferences(env, a.public_url);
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
  return noStore(ok({ count: orphans.length, orphans }));
}

async function handleMediaOrphansCleanup(ctx) {
  const env = ctx.env;
  const assets = await all(env, 'SELECT * FROM media_assets');
  let deletedCount = 0;
  let reclaimedBytes = 0;

  for (const a of assets) {
    const refs = await getMediaUsageReferences(env, a.public_url);
    if (refs.length > 0) continue;
    await run(env, 'DELETE FROM media_assets WHERE id = ?', a.id);
    deletedCount += 1;
    reclaimedBytes += Number(a.byte_size || 0);
  }

  await recordAuditLog(env, {
    actor: ctx.adminUser?.username || 'admin',
    action: 'media_orphans_cleanup',
    entityType: 'media',
    entityId: `${deletedCount}-assets`,
    details: { deletedCount, reclaimedBytes }
  });

  return ok({ deletedCount, reclaimedBytes });
}

async function handleAuditLogs(ctx) {
  const env = ctx.env;
  const limit = Math.min(200, Math.max(10, Number(ctx.url.searchParams.get('limit')) || 80));
  const action = cleanPlain(String(ctx.url.searchParams.get('action') || ''), 60);
  const rows = action
    ? await all(env, 'SELECT * FROM audit_logs WHERE action = ? ORDER BY created_at DESC LIMIT ?', action, limit)
    : await all(env, 'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?', limit);

  return noStore(ok({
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
  }));
}

async function handleLeads(ctx) {
  const env = ctx.env;
  const consultations = (await all(env, 'SELECT * FROM consultation_requests ORDER BY created_at DESC LIMIT 100')).map((r) => ({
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
  const newsletter = (await all(env, 'SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 200')).map((r) => ({
    id: r.id,
    email: r.email,
    language: r.language,
    status: r.status,
    createdAt: r.created_at
  }));
  return noStore(ok({ consultations, newsletter }));
}

async function handleListBackups() {
  return noStore(ok({ backups: [] }));
}

async function handleCreateBackup() {
  return fail('Serverless backups are not enabled. Export the D1 database with `wrangler d1 export` instead.', 501);
}

async function handleRestoreBackup() {
  return fail('Backup restore is not available in the serverless environment.', 501);
}

// ═══════════════════════════════════════════════════════════════════════════
// ROUTE TABLE
// ═══════════════════════════════════════════════════════════════════════════

const ROUTES = [
  // Public
  { method: 'GET', re: /^\/api\/cms\/site$/, admin: false, handler: handlePublicSite },

  // Preview / dashboard / pages
  { method: 'GET', re: /^\/api\/admin\/site-cms\/preview$/, admin: true, handler: handlePreview },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/dashboard$/, admin: true, handler: handleDashboard },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/pages$/, admin: true, handler: handleListPages },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)$/, admin: true, handler: handleGetPage },
  { method: 'PUT', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/order$/, admin: true, csrf: true, handler: handlePageOrder },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/order\/restore$/, admin: true, csrf: true, handler: handlePageOrderRestore },
  { method: 'PUT', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/seo$/, admin: true, csrf: true, handler: handlePageSeo },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/seo\/restore$/, admin: true, csrf: true, handler: handlePageSeoRestore },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/publish$/, admin: true, csrf: true, handler: handlePagePublish },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handlePageRestoreBaseline },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/pages\/([^/]+)\/sections$/, admin: true, csrf: true, handler: handleCreateSection },

  // Sections
  { method: 'POST', re: /^\/api\/admin\/site-cms\/sections\/bulk$/, admin: true, csrf: true, handler: handleBulkSections },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/sections\/([^/]+)\/duplicate$/, admin: true, csrf: true, handler: handleDuplicateSection },
  { method: 'PATCH', re: /^\/api\/admin\/site-cms\/sections\/([^/]+)$/, admin: true, csrf: true, handler: handlePatchSection },
  { method: 'DELETE', re: /^\/api\/admin\/site-cms\/sections\/([^/]+)$/, admin: true, csrf: true, handler: handleDeleteSection },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/sections\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleRestoreSection },

  // Globals
  { method: 'GET', re: /^\/api\/admin\/site-cms\/globals$/, admin: true, handler: handleListGlobals },
  { method: 'PUT', re: /^\/api\/admin\/site-cms\/globals\/([^/]+)$/, admin: true, csrf: true, handler: handleUpdateGlobal },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/globals\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleRestoreGlobal },

  // Collections
  { method: 'GET', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)$/, admin: true, handler: handleGetCollection },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)\/items$/, admin: true, csrf: true, handler: handleCreateCollectionItem },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)\/items\/([^/]+)\/duplicate$/, admin: true, csrf: true, handler: handleDuplicateCollectionItem },
  { method: 'PUT', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)\/items\/([^/]+)$/, admin: true, csrf: true, handler: handleUpdateCollectionItem },
  { method: 'PUT', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)\/reorder$/, admin: true, csrf: true, handler: handleReorderCollection },
  { method: 'DELETE', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)\/items\/([^/]+)$/, admin: true, csrf: true, handler: handleDeleteCollectionItem },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/collections\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleRestoreCollection },

  // Media
  { method: 'GET', re: /^\/api\/admin\/site-cms\/media$/, admin: true, handler: handleMediaList },
  { method: 'PATCH', re: /^\/api\/admin\/site-cms\/media\/([^/]+)$/, admin: true, csrf: true, handler: handleUpdateMedia },
  { method: 'DELETE', re: /^\/api\/admin\/site-cms\/media\/([^/]+)$/, admin: true, csrf: true, handler: handleDeleteMedia },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/media\/orphans$/, admin: true, handler: handleMediaOrphans },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/media\/orphans\/cleanup$/, admin: true, csrf: true, handler: handleMediaOrphansCleanup },

  // History / export / publish-all / search
  { method: 'GET', re: /^\/api\/admin\/site-cms\/history$/, admin: true, handler: handleHistory },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/history\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleRestoreVersion },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/export-published$/, admin: true, handler: handleExportPublished },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/publish-all$/, admin: true, csrf: true, handler: handlePublishAll },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/search$/, admin: true, handler: handleSearch },

  // Audit & leads
  { method: 'GET', re: /^\/api\/admin\/site-cms\/audit-logs$/, admin: true, handler: handleAuditLogs },
  { method: 'GET', re: /^\/api\/admin\/site-cms\/leads$/, admin: true, handler: handleLeads },

  // Backups (stubbed for serverless)
  { method: 'GET', re: /^\/api\/admin\/site-cms\/backups$/, admin: true, handler: handleListBackups },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/backups\/create$/, admin: true, csrf: true, handler: handleCreateBackup },
  { method: 'POST', re: /^\/api\/admin\/site-cms\/backups\/([^/]+)\/restore$/, admin: true, csrf: true, handler: handleRestoreBackup }
];

/**
 * Handle any Site CMS route. Returns a Response, or null if the path/method is not a Site CMS route.
 */
export async function handleSiteCms(ctx) {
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
