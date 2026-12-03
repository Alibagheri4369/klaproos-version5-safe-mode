import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getDataDir, getDb, withTransaction } from './db.js';
import {
  COLLECTIONS_DEFAULTS,
  GLOBAL_SETTINGS_DEFAULTS,
  PAGES_DEFAULTS,
  PAGE_SECTIONS_DEFAULTS,
  SITE_CMS_SNAPSHOT_VERSION
} from './site-cms-defaults.js';

export const SITE_CMS_SNAPSHOT_KEY = 'site_cms_baseline';

let cachedStaticMedia = null;
let cachedStaticMediaAt = 0;

export function ensureSiteCmsSeeded() {
  const db = getDb();
  const now = new Date().toISOString();

  withTransaction(db, () => {
    const prevSnap = db.prepare('SELECT version FROM cms_default_snapshots WHERE snapshot_key = ?').get(SITE_CMS_SNAPSHOT_KEY);
    const shouldReconcileCopy = !prevSnap || prevSnap.version !== SITE_CMS_SNAPSHOT_VERSION;

    // 1. Always maintain immutable baseline snapshot for restore operations
    db.prepare(`
      INSERT INTO cms_default_snapshots (snapshot_key, version, payload_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(snapshot_key) DO UPDATE SET
        version = excluded.version,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at
      WHERE cms_default_snapshots.version != excluded.version
    `).run(
      SITE_CMS_SNAPSHOT_KEY,
      SITE_CMS_SNAPSHOT_VERSION,
      JSON.stringify({
        globals: GLOBAL_SETTINGS_DEFAULTS,
        pages: PAGES_DEFAULTS,
        sections: PAGE_SECTIONS_DEFAULTS,
        collections: COLLECTIONS_DEFAULTS
      }),
      now,
      now
    );

    // 2. Seed global settings non-destructively
    const insertGlobal = db.prepare(`
      INSERT OR IGNORE INTO cms_global_settings (
        setting_key, draft_json, published_json, has_unpublished_changes, version, updated_at, updated_by
      ) VALUES (?, ?, ?, 0, 1, ?, 'system-seed')
    `);
    for (const [settingKey, payload] of Object.entries(GLOBAL_SETTINGS_DEFAULTS)) {
      const json = JSON.stringify(payload);
      insertGlobal.run(settingKey, json, json, now);
      if (shouldReconcileCopy && settingKey === 'forms') {
        db.prepare(`
          UPDATE cms_global_settings
          SET draft_json = ?, published_json = ?, updated_at = ?
          WHERE setting_key = 'forms' AND version = 1 AND has_unpublished_changes = 0
        `).run(json, json, now);
      }
    }

    // 3. Seed pages non-destructively
    const insertPage = db.prepare(`
      INSERT OR IGNORE INTO cms_pages (
        page_key, slug, route_paths_json, seo_draft_json, seo_published_json,
        section_order_draft_json, section_order_published_json,
        has_unpublished_changes, version, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, 'system-seed')
    `);
    for (const page of Object.values(PAGES_DEFAULTS)) {
      const seoJson = JSON.stringify(page.seo);
      const orderJson = JSON.stringify(page.sectionOrder);
      insertPage.run(
        page.pageKey,
        page.slug,
        JSON.stringify(page.routePaths),
        seoJson,
        seoJson,
        orderJson,
        orderJson,
        now
      );
    }

    // 4. Seed page sections non-destructively
    const insertSection = db.prepare(`
      INSERT OR IGNORE INTO cms_page_sections (
        id, page_key, section_key, section_type, title_label, display_order,
        is_visible_draft, is_visible_published, is_core, is_deleted,
        has_unpublished_changes, draft_json, published_json, version,
        created_at, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, 0, 0, ?, ?, 1, ?, ?, 'system-seed')
    `);
    for (const sec of PAGE_SECTIONS_DEFAULTS) {
      const json = JSON.stringify(sec.content);
      insertSection.run(
        sec.id,
        sec.pageKey,
        sec.sectionKey,
        sec.sectionType,
        sec.titleLabel,
        sec.displayOrder,
        sec.isCore ? 1 : 0,
        json,
        json,
        now,
        now
      );
      if (shouldReconcileCopy && sec.sectionKey === 'consultation_main') {
        db.prepare(`
          UPDATE cms_page_sections
          SET draft_json = ?, published_json = ?, updated_at = ?
          WHERE section_key = 'consultation_main' AND version = 1 AND has_unpublished_changes = 0
        `).run(json, json, now);
      }
    }

    // 5. Seed dynamic collections non-destructively
    const insertCol = db.prepare(`
      INSERT OR IGNORE INTO cms_collections (
        id, collection_key, item_key, display_order,
        is_visible_draft, is_visible_published, is_core, is_deleted,
        has_unpublished_changes, draft_json, published_json, version,
        created_at, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, 1, 1, ?, 0, 0, ?, ?, 1, ?, ?, 'system-seed')
    `);
    for (const [colKey, items] of Object.entries(COLLECTIONS_DEFAULTS)) {
      for (const item of items) {
        const json = JSON.stringify(item.data);
        insertCol.run(
          `col-${colKey}-${item.itemKey}`,
          colKey,
          item.itemKey,
          item.displayOrder,
          item.isCore ? 1 : 0,
          json,
          json,
          now,
          now
        );
      }
    }
  });
}

export function getSiteCmsBaseline() {
  const db = getDb();
  const row = db.prepare('SELECT payload_json, version, updated_at FROM cms_default_snapshots WHERE snapshot_key = ?').get(SITE_CMS_SNAPSHOT_KEY);
  if (row) {
    try {
      return {
        version: row.version,
        updatedAt: row.updated_at,
        payload: JSON.parse(row.payload_json)
      };
    } catch (_) {}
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

export function recordCmsVersion({ entityType, entityId, action, summary, snapshot, createdBy = 'admin' }) {
  const db = getDb();
  const id = `ver-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO cms_versions (id, entity_type, entity_id, action, summary, snapshot_json, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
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

export function exportPublishedSnapshotToDisk() {
  try {
    const db = getDb();
    const dataDir = getDataDir();
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const outPath = path.resolve(dataDir, 'cms-published-snapshot.json');
    const globals = {};
    for (const row of db.prepare('SELECT setting_key, published_json FROM cms_global_settings').all()) {
      globals[row.setting_key] = JSON.parse(row.published_json);
    }
    const pages = {};
    for (const row of db.prepare('SELECT page_key, slug, route_paths_json, seo_published_json, section_order_published_json FROM cms_pages').all()) {
      pages[row.page_key] = {
        slug: row.slug,
        routePaths: JSON.parse(row.route_paths_json),
        seo: JSON.parse(row.seo_published_json),
        sectionOrder: JSON.parse(row.section_order_published_json)
      };
    }
    const sections = db.prepare(`
      SELECT id, page_key, section_key, section_type, title_label, display_order, is_visible_published, published_json
      FROM cms_page_sections WHERE is_deleted = 0 ORDER BY page_key ASC, display_order ASC
    `).all().map((r) => ({
      id: r.id,
      pageKey: r.page_key,
      sectionKey: r.section_key,
      sectionType: r.section_type,
      titleLabel: r.title_label,
      displayOrder: r.display_order,
      isVisible: Boolean(r.is_visible_published),
      content: JSON.parse(r.published_json)
    }));
    const collections = {};
    for (const row of db.prepare(`
      SELECT collection_key, item_key, display_order, is_visible_published, published_json
      FROM cms_collections WHERE is_deleted = 0 ORDER BY collection_key ASC, display_order ASC
    `).all()) {
      if (!collections[row.collection_key]) collections[row.collection_key] = [];
      collections[row.collection_key].push({
        itemKey: row.item_key,
        displayOrder: row.display_order,
        isVisible: Boolean(row.is_visible_published),
        data: JSON.parse(row.published_json)
      });
    }
    fs.writeFileSync(outPath, JSON.stringify({
      exportedAt: new Date().toISOString(),
      version: SITE_CMS_SNAPSHOT_VERSION,
      globals,
      pages,
      sections,
      collections
    }, null, 2));
  } catch (err) {
    console.warn('[SITE CMS] Snapshot export skipped:', err?.message);
  }
}

export async function scanStaticMediaDirectory(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedStaticMedia && now - cachedStaticMediaAt < 30_000) {
    return cachedStaticMedia;
  }

  const imgRoot = path.resolve(process.cwd(), 'img');
  if (!fs.existsSync(imgRoot)) return [];

  const results = [];
  const exts = new Set(['.webp', '.jpg', '.jpeg', '.png', '.avif']);

  async function walk(dir) {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const ent of entries) {
      const fullPath = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(fullPath);
      } else if (ent.isFile()) {
        const ext = path.extname(ent.name).toLowerCase();
        if (!exts.has(ext)) continue;
        const rel = path.relative(process.cwd(), fullPath).split(path.sep).join('/');
        const publicUrl = '/' + rel;
        const folder = path.dirname(rel).replace(/^img\/?/, '') || 'root';
        let width = 0;
        let height = 0;
        let byteSize = 0;
        try {
          const stat = await fs.promises.stat(fullPath);
          byteSize = stat.size;
          const meta = await sharp(fullPath, { limitInputPixels: 100_000_000 }).metadata();
          width = Number(meta.width || 0);
          height = Number(meta.height || 0);
        } catch (_) {}
        results.push({
          id: 'static:' + rel,
          source: 'static',
          filename: ent.name,
          originalName: ent.name,
          publicUrl,
          folder,
          mimeType: ext === '.webp' ? 'image/webp' : ext === '.png' ? 'image/png' : ext === '.avif' ? 'image/avif' : 'image/jpeg',
          byteSize,
          width,
          height
        });
      }
    }
  }

  await walk(imgRoot);
  results.sort((a, b) => a.publicUrl.localeCompare(b.publicUrl));
  cachedStaticMedia = results;
  cachedStaticMediaAt = now;
  return results;
}
