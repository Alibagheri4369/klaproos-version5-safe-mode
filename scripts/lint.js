import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const TARGET_FILES = ['server.js', 'api/consultation.js'];
const SCAN_DIRS = ['server', 'scripts', 'js', 'admin', 'tests'];

for (const dirRel of SCAN_DIRS) {
  const dirAbs = path.join(ROOT, dirRel);
  if (!fs.existsSync(dirAbs)) continue;
  for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (ent.isFile() && ent.name.endsWith('.js')) {
      const full = path.join(dirAbs, ent.name);
      const stat = fs.statSync(full);
      if (stat.size === 0) {
        // Ignore untouched empty legacy file (e.g. js/consultation-widget.js) unless critical
        continue;
      }
      TARGET_FILES.push(path.relative(ROOT, full));
    }
  }
}

let checked = 0;
for (const rel of TARGET_FILES) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  execFileSync(process.execPath, ['--check', abs], { stdio: 'inherit' });
  checked += 1;
}

console.log(`[LINT] Syntax-checked ${checked} JavaScript modules with zero errors.`);
