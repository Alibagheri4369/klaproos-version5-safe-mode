import { createBackup } from '../server/backup-manager.js';

const label = process.argv[2] || 'cli';
const manifest = createBackup({ label, createdBy: 'cli' });
console.log(JSON.stringify({ ok: true, backup: manifest }, null, 2));
