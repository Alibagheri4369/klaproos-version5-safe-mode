import fs from 'node:fs';
import path from 'node:path';
import { closeDb, getDataDir, getDb, getDbPath } from './db.js';
import { UPLOADS_DIR } from './media-storage.js';

const SAFE_BACKUP_NAME_RE = /^klaproos-backup-[0-9T-]{15,30}[a-z0-9-]*$/i;

export function getBackupsDir() {
  return path.resolve(getDataDir(), 'backups');
}

function ensureBackupsDir() {
  const dir = getBackupsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function sqlStringLiteral(val) {
  return `'${String(val).replace(/'/g, "''")}'`;
}

export function createBackup({ label = 'manual', createdBy = 'system' } = {}) {
  const db = getDb();
  const backupsDir = ensureBackupsDir();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeLabel = String(label || 'manual').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'manual';
  const name = `klaproos-backup-${stamp}-${safeLabel}`;
  const backupDir = path.resolve(backupsDir, name);

  if (!backupDir.startsWith(backupsDir + path.sep)) {
    throw new Error('Unsafe backup target path.');
  }

  fs.mkdirSync(backupDir, { recursive: true });
  const dbDest = path.join(backupDir, 'klaproos.db');
  db.exec(`VACUUM INTO ${sqlStringLiteral(dbDest)};`);

  let uploadsCount = 0;
  const uploadsBackupDir = path.join(backupDir, 'uploads');
  if (fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(uploadsBackupDir, { recursive: true });
    for (const file of fs.readdirSync(UPLOADS_DIR)) {
      const src = path.join(UPLOADS_DIR, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(uploadsBackupDir, file));
        uploadsCount += 1;
      }
    }
  }

  const stat = fs.statSync(dbDest);
  const manifest = {
    name,
    createdAt: new Date().toISOString(),
    createdBy: String(createdBy || 'system').slice(0, 80),
    label: safeLabel,
    dbBytes: stat.size,
    uploadsCount
  };
  fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

export function listBackups() {
  const backupsDir = ensureBackupsDir();
  const entries = fs.readdirSync(backupsDir, { withFileTypes: true });
  const items = [];
  for (const ent of entries) {
    if (!ent.isDirectory() || !SAFE_BACKUP_NAME_RE.test(ent.name)) continue;
    const dir = path.resolve(backupsDir, ent.name);
    if (!dir.startsWith(backupsDir + path.sep)) continue;
    const dbFile = path.join(dir, 'klaproos.db');
    if (!fs.existsSync(dbFile)) continue;
    const manifestPath = path.join(dir, 'manifest.json');
    let manifest = {};
    if (fs.existsSync(manifestPath)) {
      try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      } catch (_) {}
    }
    const stat = fs.statSync(dbFile);
    items.push({
      name: ent.name,
      createdAt: manifest.createdAt || stat.mtime.toISOString(),
      createdBy: manifest.createdBy || 'system',
      label: manifest.label || 'snapshot',
      dbBytes: Number(manifest.dbBytes || stat.size),
      uploadsCount: Number(manifest.uploadsCount || 0)
    });
  }
  items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return items;
}

export function restoreBackup(name) {
  const cleanName = String(name || '').trim();
  if (!SAFE_BACKUP_NAME_RE.test(cleanName)) {
    throw new Error('Invalid backup name.');
  }
  const backupsDir = ensureBackupsDir();
  const backupDir = path.resolve(backupsDir, cleanName);
  if (!backupDir.startsWith(backupsDir + path.sep) || !fs.existsSync(backupDir)) {
    throw new Error('Backup snapshot not found.');
  }
  const sourceDb = path.join(backupDir, 'klaproos.db');
  if (!fs.existsSync(sourceDb)) {
    throw new Error('Backup database file missing.');
  }

  // Create safety pre-restore backup first if DB already exists
  const targetDb = getDbPath();
  if (fs.existsSync(targetDb)) {
    try {
      createBackup({ label: 'pre-restore', createdBy: 'system' });
    } catch (_) {}
  }

  closeDb();

  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${targetDb}${suffix}`;
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }

  fs.mkdirSync(path.dirname(targetDb), { recursive: true });
  fs.copyFileSync(sourceDb, targetDb);

  const uploadsBackupDir = path.join(backupDir, 'uploads');
  if (fs.existsSync(uploadsBackupDir)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    for (const file of fs.readdirSync(uploadsBackupDir)) {
      const src = path.join(uploadsBackupDir, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(UPLOADS_DIR, file));
      }
    }
  }

  // Reopen & run any pending migrations
  getDb();
  return { restoredName: cleanName, restoredAt: new Date().toISOString() };
}
