import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function resolveDataDir() {
  return path.resolve(process.cwd(), process.env.DATA_DIR || 'data');
}

export function getDataDir() {
  return resolveDataDir();
}

export function getDbPath() {
  return process.env.KLAPROOS_DB_PATH
    ? path.resolve(process.cwd(), process.env.KLAPROOS_DB_PATH)
    : path.join(resolveDataDir(), 'klaproos.db');
}

let dbInstance = null;
let txDepth = 0;

export function closeDb() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_) {
      // Ignore close errors
    }
    dbInstance = null;
    txDepth = 0;
  }
}

export function withTransaction(db, fn) {
  if (txDepth > 0) {
    return fn();
  }
  db.exec('BEGIN IMMEDIATE');
  txDepth += 1;
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch (_) {
      // Ignore rollback errors
    }
    throw err;
  } finally {
    txDepth = Math.max(0, txDepth - 1);
  }
}

function ensureColumn(db, tableName, columnName, columnDefSql) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefSql}`);
  }
}

function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const hasMigration = (id) =>
    Boolean(db.prepare('SELECT 1 FROM schema_migrations WHERE id = ?').get(id));
  const recordMigration = (id) =>
    db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(
      id,
      new Date().toISOString()
    );

  // -------------------------------------------------------------------------
  // Migration 001: Reviews, Admins, Sessions & Seed Meta
  // -------------------------------------------------------------------------
  if (!hasMigration('001_initial_reviews')) {
    withTransaction(db, () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS reviews (
          id TEXT PRIMARY KEY,
          customer_name TEXT NOT NULL,
          customer_city TEXT NOT NULL DEFAULT '',
          review_text TEXT NOT NULL,
          rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
          language TEXT NOT NULL DEFAULT 'nl',
          status TEXT NOT NULL DEFAULT 'PENDING',
          is_featured INTEGER NOT NULL DEFAULT 0,
          is_demo INTEGER NOT NULL DEFAULT 0,
          is_verified INTEGER NOT NULL DEFAULT 0,
          submitter_ip TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          published_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_reviews_status_lang ON reviews(status, language);
        CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at DESC);

        CREATE TABLE IF NOT EXISTS admins (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          password_hash TEXT,
          role TEXT NOT NULL DEFAULT 'super_admin',
          is_active INTEGER NOT NULL DEFAULT 1,
          failed_attempts INTEGER NOT NULL DEFAULT 0,
          locked_until TEXT,
          last_login_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
          id TEXT PRIMARY KEY,
          admin_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          csrf_token TEXT NOT NULL,
          ip_address TEXT,
          user_agent TEXT,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_admin_sessions_token ON admin_sessions(token_hash);
        CREATE INDEX IF NOT EXISTS idx_admin_sessions_exp ON admin_sessions(expires_at);

        CREATE TABLE IF NOT EXISTS seed_meta (
          seed_key TEXT PRIMARY KEY,
          seeded_at TEXT NOT NULL
        );
      `);
      recordMigration('001_initial_reviews');
    });
  }

  // -------------------------------------------------------------------------
  // Migration 002: Gallery & Before/After CMS + Media Assets + Snapshots
  // -------------------------------------------------------------------------
  if (!hasMigration('002_gallery_ba_cms')) {
    withTransaction(db, () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS media_assets (
          id TEXT PRIMARY KEY,
          filename TEXT NOT NULL UNIQUE,
          original_name TEXT NOT NULL DEFAULT '',
          mime_type TEXT NOT NULL,
          byte_size INTEGER NOT NULL DEFAULT 0,
          width INTEGER NOT NULL DEFAULT 0,
          height INTEGER NOT NULL DEFAULT 0,
          public_url TEXT NOT NULL UNIQUE,
          purpose TEXT NOT NULL DEFAULT 'cms',
          uploaded_by TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS cms_default_snapshots (
          snapshot_key TEXT PRIMARY KEY,
          version TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS cms_sections (
          section_key TEXT PRIMARY KEY,
          i18n_json TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL,
          updated_by TEXT
        );

        CREATE TABLE IF NOT EXISTS gallery_items (
          id TEXT PRIMARY KEY,
          category TEXT NOT NULL,
          image_url TEXT NOT NULL,
          image_meta_json TEXT NOT NULL DEFAULT '{}',
          i18n_json TEXT NOT NULL,
          display_order INTEGER NOT NULL DEFAULT 1,
          show_in_all INTEGER NOT NULL DEFAULT 0,
          is_visible INTEGER NOT NULL DEFAULT 1,
          is_default INTEGER NOT NULL DEFAULT 0,
          version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_gallery_order ON gallery_items(display_order ASC);

        CREATE TABLE IF NOT EXISTS before_after_projects (
          id TEXT PRIMARY KEY,
          project_number INTEGER NOT NULL,
          before_image_url TEXT NOT NULL,
          after_image_url TEXT NOT NULL,
          thumb_image_url TEXT NOT NULL DEFAULT '',
          image_meta_json TEXT NOT NULL DEFAULT '{}',
          i18n_json TEXT NOT NULL,
          display_order INTEGER NOT NULL DEFAULT 1,
          is_visible INTEGER NOT NULL DEFAULT 1,
          version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_ba_order ON before_after_projects(display_order ASC, project_number ASC);
      `);
      recordMigration('002_gallery_ba_cms');
    });
  }

  // -------------------------------------------------------------------------
  // Migration 003: Full Multilingual Website CMS Suite
  // -------------------------------------------------------------------------
  if (!hasMigration('003_full_cms_suite')) {
    withTransaction(db, () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS cms_global_settings (
          setting_key TEXT PRIMARY KEY,
          draft_json TEXT NOT NULL,
          published_json TEXT NOT NULL,
          has_unpublished_changes INTEGER NOT NULL DEFAULT 0,
          version INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL,
          updated_by TEXT
        );

        CREATE TABLE IF NOT EXISTS cms_pages (
          page_key TEXT PRIMARY KEY,
          slug TEXT NOT NULL,
          route_paths_json TEXT NOT NULL,
          seo_draft_json TEXT NOT NULL,
          seo_published_json TEXT NOT NULL,
          section_order_draft_json TEXT NOT NULL,
          section_order_published_json TEXT NOT NULL,
          has_unpublished_changes INTEGER NOT NULL DEFAULT 0,
          version INTEGER NOT NULL DEFAULT 1,
          updated_at TEXT NOT NULL,
          updated_by TEXT
        );

        CREATE TABLE IF NOT EXISTS cms_page_sections (
          id TEXT PRIMARY KEY,
          page_key TEXT NOT NULL,
          section_key TEXT NOT NULL,
          section_type TEXT NOT NULL,
          title_label TEXT NOT NULL,
          display_order INTEGER NOT NULL DEFAULT 1,
          is_visible_draft INTEGER NOT NULL DEFAULT 1,
          is_visible_published INTEGER NOT NULL DEFAULT 1,
          is_core INTEGER NOT NULL DEFAULT 1,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          has_unpublished_changes INTEGER NOT NULL DEFAULT 0,
          draft_json TEXT NOT NULL,
          published_json TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          updated_by TEXT,
          UNIQUE(page_key, section_key)
        );

        CREATE INDEX IF NOT EXISTS idx_cms_page_sections_page ON cms_page_sections(page_key, display_order ASC);

        CREATE TABLE IF NOT EXISTS cms_collections (
          id TEXT PRIMARY KEY,
          collection_key TEXT NOT NULL,
          item_key TEXT NOT NULL,
          display_order INTEGER NOT NULL DEFAULT 1,
          is_visible_draft INTEGER NOT NULL DEFAULT 1,
          is_visible_published INTEGER NOT NULL DEFAULT 1,
          is_core INTEGER NOT NULL DEFAULT 1,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          has_unpublished_changes INTEGER NOT NULL DEFAULT 0,
          draft_json TEXT NOT NULL,
          published_json TEXT NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          updated_by TEXT,
          UNIQUE(collection_key, item_key)
        );

        CREATE INDEX IF NOT EXISTS idx_cms_collections_key ON cms_collections(collection_key, display_order ASC);

        CREATE TABLE IF NOT EXISTS cms_versions (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          action TEXT NOT NULL,
          summary TEXT NOT NULL DEFAULT '',
          snapshot_json TEXT NOT NULL,
          created_by TEXT,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_cms_versions_created ON cms_versions(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_cms_versions_entity ON cms_versions(entity_type, entity_id);

        CREATE TABLE IF NOT EXISTS cms_media_overrides (
          media_key TEXT PRIMARY KEY,
          public_url TEXT NOT NULL UNIQUE,
          alt_i18n_json TEXT NOT NULL DEFAULT '{}',
          caption_i18n_json TEXT NOT NULL DEFAULT '{}',
          focal_point_json TEXT NOT NULL DEFAULT '{"x":50,"y":50}',
          object_fit TEXT NOT NULL DEFAULT 'cover',
          folder TEXT NOT NULL DEFAULT 'general',
          updated_at TEXT NOT NULL,
          updated_by TEXT
        );
      `);

      ensureColumn(db, 'media_assets', 'alt_i18n_json', "TEXT NOT NULL DEFAULT '{}'");
      ensureColumn(db, 'media_assets', 'caption_i18n_json', "TEXT NOT NULL DEFAULT '{}'");
      ensureColumn(db, 'media_assets', 'focal_point_json', "TEXT NOT NULL DEFAULT '{\"x\":50,\"y\":50}'");
      ensureColumn(db, 'media_assets', 'object_fit', "TEXT NOT NULL DEFAULT 'cover'");
      ensureColumn(db, 'media_assets', 'folder', "TEXT NOT NULL DEFAULT 'general'");

      recordMigration('003_full_cms_suite');
    });
  }

  // -------------------------------------------------------------------------
  // Migration 004: Audit Logs, Consultation Requests & Newsletter Subscribers
  // -------------------------------------------------------------------------
  if (!hasMigration('004_audit_leads_extensions')) {
    withTransaction(db, () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          actor TEXT NOT NULL,
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL DEFAULT '',
          entity_id TEXT NOT NULL DEFAULT '',
          details_json TEXT NOT NULL DEFAULT '{}',
          ip_address TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

        CREATE TABLE IF NOT EXISTS consultation_requests (
          id TEXT PRIMARY KEY,
          request_ref TEXT NOT NULL,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          service TEXT NOT NULL,
          contact_method TEXT NOT NULL DEFAULT '',
          budget TEXT NOT NULL DEFAULT '',
          timing TEXT NOT NULL DEFAULT '',
          project_description TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          source TEXT NOT NULL DEFAULT 'website',
          status TEXT NOT NULL DEFAULT 'NEW',
          email_sent INTEGER NOT NULL DEFAULT 0,
          submitter_ip TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_consult_created ON consultation_requests(created_at DESC);

        CREATE TABLE IF NOT EXISTS newsletter_subscribers (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          language TEXT NOT NULL DEFAULT 'nl',
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          submitter_ip TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_newsletter_created ON newsletter_subscribers(created_at DESC);
      `);
      recordMigration('004_audit_leads_extensions');
    });
  }
}

export function getDb() {
  if (dbInstance) return dbInstance;
  const dataDir = getDataDir();
  const dbPath = getDbPath();
  const dbParent = path.dirname(dbPath);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dbParent)) {
    fs.mkdirSync(dbParent, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  runMigrations(db);
  dbInstance = db;
  return dbInstance;
}

export function recordAuditLog({
  actor = 'admin',
  action = 'unknown',
  entityType = '',
  entityId = '',
  details = {},
  ipAddress = ''
}) {
  try {
    const db = getDb();
    const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO audit_logs (id, actor, action, entity_type, entity_id, details_json, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      String(actor || 'admin').slice(0, 80),
      String(action || 'unknown').slice(0, 80),
      String(entityType || '').slice(0, 60),
      String(entityId || '').slice(0, 120),
      JSON.stringify(details || {}),
      String(ipAddress || '').slice(0, 80),
      now
    );
    return id;
  } catch (_) {
    return null;
  }
}

