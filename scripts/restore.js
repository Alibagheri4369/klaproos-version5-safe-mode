import { listBackups, restoreBackup } from '../server/backup-manager.js';

const target = process.argv[2] || (listBackups()[0]?.name || '');
if (!target) {
  console.error('[RESTORE] No backup name specified and no backups found.');
  process.exit(1);
}
const res = restoreBackup(target);
console.log(JSON.stringify({ ok: true, ...res }, null, 2));
