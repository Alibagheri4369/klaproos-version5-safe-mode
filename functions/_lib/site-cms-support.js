/* D1/Workers-side support helpers for the Site CMS (ports of parts of
   server/site-cms-seed.js and server/media-storage.js that touched node:fs / node:sqlite). */

import { all, first, run } from './db.js';
import { randomUuid } from './crypto.js';
import { parseJsonSafe } from './site-cms-sanitize.js';
import {
  GLOBAL_SETTINGS_DEFAULTS,
  PAGES_DEFAULTS,
  PAGE_SECTIONS_DEFAULTS,
  COLLECTIONS_DEFAULTS,
  SITE_CMS_SNAPSHOT_VERSION
} from './site-cms-defaults.js';

export const SITE_CMS_SNAPSHOT_KEY = 'site_cms_baseline';

export async function getSiteCmsBaseline(env) {
  const row = await first(
    env,
    'SELECT payload_json, version, updated_at FROM cms_default_snapshots WHERE snapshot_key = ?',
    SITE_CMS_SNAPSHOT_KEY
  );
  if (row) {
    const payload = parseJsonSafe(row.payload_json, null);
    if (payload) {
      return { version: row.version, updatedAt: row.updated_at, payload };
    }
  }
  return {
    version: SITE_CMS_SNAPSHOT_VERSION,
    updatedAt: new Date().toISOString(),
    payload: {
      globals: GLOBAL_SETTINGS_DEFAULTS,
      pages: PAGES_DEFAULTS,
      sections: PAGE_SECTIONS_DEFAULTS,
      collections: COLLECTIONS_DEFAULTS
    }
  };
}

export async function recordCmsVersion(env, { entityType, entityId, action, summary, snapshot, createdBy = 'admin' }) {
  const id = `ver-${randomUuid().slice(0, 12)}`;
  const now = new Date().toISOString();
  await run(
    env,
    `INSERT INTO cms_versions (id, entity_type, entity_id, action, summary, snapshot_json, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    String(entityType || 'unknown').slice(0, 40),
    String(entityId || 'unknown').slice(0, 120),
    String(action || 'update').slice(0, 40),
    String(summary || '').slice(0, 240),
    JSON.stringify(snapshot || {}),
    String(createdBy || 'admin').slice(0, 80),
    now
  );
  return { id, createdAt: now };
}

/** No filesystem on Workers — returns the published snapshot object instead of writing to disk. */
export async function buildPublishedSnapshot(env) {
  const globals = {};
  for (const row of await all(env, 'SELECT setting_key, published_json FROM cms_global_settings')) {
    globals[row.setting_key] = parseJsonSafe(row.published_json, {});
  }
  const pages = {};
  for (const row of await all(env, 'SELECT page_key, slug, route_paths_json, seo_published_json, section_order_published_json FROM cms_pages')) {
    pages[row.page_key] = {
      slug: row.slug,
      routePaths: parseJsonSafe(row.route_paths_json, {}),
      seo: parseJsonSafe(row.seo_published_json, {}),
      sectionOrder: parseJsonSafe(row.section_order_published_json, [])
    };
  }
  const sections = (await all(
    env,
    `SELECT id, page_key, section_key, section_type, title_label, display_order, is_visible_published, published_json
     FROM cms_page_sections WHERE is_deleted = 0 ORDER BY page_key ASC, display_order ASC`
  )).map((r) => ({
    id: r.id,
    pageKey: r.page_key,
    sectionKey: r.section_key,
    sectionType: r.section_type,
    titleLabel: r.title_label,
    displayOrder: r.display_order,
    isVisible: Boolean(r.is_visible_published),
    content: parseJsonSafe(r.published_json, {})
  }));
  const collections = {};
  for (const row of await all(
    env,
    `SELECT collection_key, item_key, display_order, is_visible_published, published_json
     FROM cms_collections WHERE is_deleted = 0 ORDER BY collection_key ASC, display_order ASC`
  )) {
    if (!collections[row.collection_key]) collections[row.collection_key] = [];
    collections[row.collection_key].push({
      itemKey: row.item_key,
      displayOrder: row.display_order,
      isVisible: Boolean(row.is_visible_published),
      data: parseJsonSafe(row.published_json, {})
    });
  }
  return {
    exportedAt: new Date().toISOString(),
    version: SITE_CMS_SNAPSHOT_VERSION,
    globals,
    pages,
    sections,
    collections
  };
}

/** Historically wrote the snapshot to disk; here it is a no-op that keeps the same call signature. */
export async function exportPublishedSnapshotToDisk() {
  return null;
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

export async function getMediaUsageReferences(env, publicUrl) {
  const variants = normalizeUrlVariants(publicUrl);
  if (variants.length === 0) return [];
  const refs = [];

  try {
    for (const row of await all(env, 'SELECT id, image_url FROM gallery_items')) {
      if (variants.includes(row.image_url)) refs.push({ type: 'gallery', id: row.id, label: `Gallery: ${row.id}` });
    }
  } catch { /* ignore */ }

  try {
    for (const row of await all(env, 'SELECT id, project_number, before_image_url, after_image_url, thumb_image_url FROM before_after_projects')) {
      if (variants.includes(row.before_image_url) || variants.includes(row.after_image_url) || variants.includes(row.thumb_image_url)) {
        refs.push({ type: 'before_after', id: row.id, label: `Before & After #${row.project_number}` });
      }
    }
  } catch { /* ignore */ }

  try {
    for (const row of await all(env, 'SELECT setting_key, draft_json, published_json FROM cms_global_settings')) {
      if (textContainsAnyVariant(row.draft_json, variants) || textContainsAnyVariant(row.published_json, variants)) {
        refs.push({ type: 'global', id: row.setting_key, label: `Global: ${row.setting_key}` });
      }
    }
  } catch { /* ignore */ }

  try {
    for (const row of await all(env, 'SELECT page_key, seo_draft_json, seo_published_json FROM cms_pages')) {
      if (textContainsAnyVariant(row.seo_draft_json, variants) || textContainsAnyVariant(row.seo_published_json, variants)) {
        refs.push({ type: 'page_seo', id: row.page_key, label: `SEO: ${row.page_key}` });
      }
    }
  } catch { /* ignore */ }

  try {
    for (const row of await all(env, 'SELECT id, page_key, section_key, title_label, draft_json, published_json FROM cms_page_sections WHERE is_deleted = 0')) {
      if (textContainsAnyVariant(row.draft_json, variants) || textContainsAnyVariant(row.published_json, variants)) {
        refs.push({ type: 'page_section', id: row.id, label: `${row.page_key} · ${row.title_label || row.section_key}` });
      }
    }
  } catch { /* ignore */ }

  try {
    for (const row of await all(env, 'SELECT id, collection_key, item_key, draft_json, published_json FROM cms_collections WHERE is_deleted = 0')) {
      if (textContainsAnyVariant(row.draft_json, variants) || textContainsAnyVariant(row.published_json, variants)) {
        refs.push({ type: 'collection', id: row.id, label: `${row.collection_key}: ${row.item_key}` });
      }
    }
  } catch { /* ignore */ }

  return refs;
}

export async function scanStaticMediaDirectory() {
  return [];
}
