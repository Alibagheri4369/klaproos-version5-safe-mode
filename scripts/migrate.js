import { ensureAllSeeded } from '../server/seed.js';

ensureAllSeeded();
console.log('[MIGRATE] SQLite migrations and non-destructive baseline seed verified.');
