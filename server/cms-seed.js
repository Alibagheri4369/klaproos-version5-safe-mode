import { getDb, withTransaction } from './db.js';
import {
  BA_CHROME_DEFAULT,
  BA_PROJECTS_DEFAULT,
  GALLERY_CHROME_DEFAULT,
  GALLERY_ITEMS_DEFAULT
} from './cms-defaults.js';

export const SNAPSHOT_KEYS = {
  GALLERY: 'gallery_baseline',
  BEFORE_AFTER: 'before_after_baseline'
};

const SNAPSHOT_VERSION = '2026-gallery-ba-v2';

export function getSnapshotPayload(snapshotKey) {
  const db = getDb();
  const row = db.prepare('SELECT payload_json, version, updated_at FROM cms_default_snapshots WHERE snapshot_key = ?').get(snapshotKey);
  if (row) {
    try {
      return {
        version: row.version,
        updatedAt: row.updated_at,
        payload: JSON.parse(row.payload_json)
      };
    } catch (_) {}
  }

  if (snapshotKey === SNAPSHOT_KEYS.GALLERY) {
    return {
      version: SNAPSHOT_VERSION,
      updatedAt: new Date().toISOString(),
      payload: {
        chrome: GALLERY_CHROME_DEFAULT,
        items: GALLERY_ITEMS_DEFAULT
      }
    };
  }

  if (snapshotKey === SNAPSHOT_KEYS.BEFORE_AFTER) {
    return {
      version: SNAPSHOT_VERSION,
      updatedAt: new Date().toISOString(),
      payload: {
        chrome: BA_CHROME_DEFAULT,
        projects: BA_PROJECTS_DEFAULT
      }
    };
  }

  return null;
}

export function ensureCmsSeeded() {
  const db = getDb();
  const now = new Date().toISOString();

  withTransaction(db, () => {
    const upsertSnap = db.prepare(`
      INSERT INTO cms_default_snapshots (snapshot_key, version, payload_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(snapshot_key) DO UPDATE SET
        version = excluded.version,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at
      WHERE cms_default_snapshots.version != excluded.version
    `);

    upsertSnap.run(
      SNAPSHOT_KEYS.GALLERY,
      SNAPSHOT_VERSION,
      JSON.stringify({ chrome: GALLERY_CHROME_DEFAULT, items: GALLERY_ITEMS_DEFAULT }),
      now,
      now
    );

    const prevBaSnap = db.prepare('SELECT version FROM cms_default_snapshots WHERE snapshot_key = ?').get(SNAPSHOT_KEYS.BEFORE_AFTER);
    const shouldReconcileBaSwap = !prevBaSnap || prevBaSnap.version !== SNAPSHOT_VERSION;

    upsertSnap.run(
      SNAPSHOT_KEYS.BEFORE_AFTER,
      SNAPSHOT_VERSION,
      JSON.stringify({ chrome: BA_CHROME_DEFAULT, projects: BA_PROJECTS_DEFAULT }),
      now,
      now
    );

    const insertSection = db.prepare(`
      INSERT OR IGNORE INTO cms_sections (section_key, i18n_json, version, updated_at, updated_by)
      VALUES (?, ?, 1, ?, 'system-seed')
    `);
    insertSection.run('gallery_chrome', JSON.stringify(GALLERY_CHROME_DEFAULT), now);
    insertSection.run('ba_chrome', JSON.stringify(BA_CHROME_DEFAULT), now);

    const insertGalleryItem = db.prepare(`
      INSERT OR IGNORE INTO gallery_items (
        id, category, image_url, image_meta_json, i18n_json,
        display_order, show_in_all, is_visible, is_default, version, created_at, updated_at
      ) VALUES (?, ?, ?, '{}', ?, ?, ?, ?, 1, 1, ?, ?)
    `);
    for (const item of GALLERY_ITEMS_DEFAULT) {
      insertGalleryItem.run(
        item.id,
        item.category,
        item.imageUrl,
        JSON.stringify(item.i18n),
        item.displayOrder,
        item.showInAll ? 1 : 0,
        item.isVisible ? 1 : 0,
        now,
        now
      );
    }

    const insertBaProject = db.prepare(`
      INSERT OR IGNORE INTO before_after_projects (
        id, project_number, before_image_url, after_image_url, thumb_image_url,
        image_meta_json, i18n_json, display_order, is_visible, version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, '{}', ?, ?, ?, 1, ?, ?)
    `);
    const updateBaselineBaSwap = db.prepare(`
      UPDATE before_after_projects
      SET before_image_url = ?, after_image_url = ?, i18n_json = ?, updated_at = ?
      WHERE id = ? AND version = 1
    `);
    for (const proj of BA_PROJECTS_DEFAULT) {
      insertBaProject.run(
        proj.id,
        proj.projectNumber,
        proj.beforeImageUrl,
        proj.afterImageUrl,
        proj.thumbImageUrl || '',
        JSON.stringify(proj.i18n),
        proj.displayOrder,
        proj.isVisible ? 1 : 0,
        now,
        now
      );
      if (shouldReconcileBaSwap && (proj.id === 'ba-proj-4' || proj.id === 'ba-proj-5' || proj.id === 'ba-proj-7')) {
        updateBaselineBaSwap.run(
          proj.beforeImageUrl,
          proj.afterImageUrl,
          JSON.stringify(proj.i18n),
          now,
          proj.id
        );
      }
    }
  });
}
