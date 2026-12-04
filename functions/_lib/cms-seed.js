/* D1-backed baseline snapshot helpers for Gallery & Before/After
   (Workers port of server/cms-seed.js — only the read-side lookups). */

import { first } from './db.js';
import { parseJsonSafe } from './site-cms-sanitize.js';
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

export async function getSnapshotPayload(env, snapshotKey) {
  const row = await first(
    env,
    'SELECT payload_json, version, updated_at FROM cms_default_snapshots WHERE snapshot_key = ?',
    snapshotKey
  );
  if (row) {
    const payload = parseJsonSafe(row.payload_json, null);
    if (payload) {
      return { version: row.version, updatedAt: row.updated_at, payload };
    }
  }

  if (snapshotKey === SNAPSHOT_KEYS.GALLERY) {
    return {
      version: SNAPSHOT_VERSION,
      updatedAt: new Date().toISOString(),
      payload: { chrome: GALLERY_CHROME_DEFAULT, items: GALLERY_ITEMS_DEFAULT }
    };
  }

  if (snapshotKey === SNAPSHOT_KEYS.BEFORE_AFTER) {
    return {
      version: SNAPSHOT_VERSION,
      updatedAt: new Date().toISOString(),
      payload: { chrome: BA_CHROME_DEFAULT, projects: BA_PROJECTS_DEFAULT }
    };
  }

  return null;
}
