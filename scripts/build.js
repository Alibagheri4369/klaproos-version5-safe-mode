import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function runBin(cmd, args) {
  execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
}

// 1. Minify custom unminified JS modules where min outputs exist cleanly
const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const terserTargets = [
  ['js/reviews.js', 'js/reviews.min.js'],
  ['js/before-after-renderer.js', 'js/before-after-renderer.min.js'],
  ['js/accordion-gallery.js', 'js/accordion-gallery.min.js']
];

for (const [srcRel, outRel] of terserTargets) {
  const srcAbs = path.join(ROOT, srcRel);
  const outAbs = path.join(ROOT, outRel);
  if (fs.existsSync(srcAbs)) {
    runBin(npxBin, ['terser', srcAbs, '-c', '-m', '-o', outAbs]);
  }
}

// 2. Clean & build static production bundle under dist/
if (fs.existsSync(DIST)) {
  fs.rmSync(DIST, { recursive: true, force: true });
}
fs.mkdirSync(DIST, { recursive: true });

const copyDirs = ['css', 'js', 'img', 'fonts', 'admin', 'nl', 'en', 'fa', 'api'];
const copyRootFiles = [
  'index.html',
  'about.html',
  'service.html',
  'consultation.html',
  'favicon.svg',
  'manifest.json',
  'robots.txt',
  'sitemap.xml',
  '_headers',
  '_routes.json'
];

for (const dir of copyDirs) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(DIST, dir), { recursive: true });
  }
}

for (const file of copyRootFiles) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DIST, file));
  }
}

console.log('[BUILD] Minified frontend scripts and assembled production dist/ bundle successfully.');
