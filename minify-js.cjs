const terser = require('terser');
const fs = require('fs');
const path = require('path');

const JS_DIR = 'js';

const filesToMinify = [
  { src: 'accordion-gallery.js', dest: 'accordion-gallery.min.js' },
  { src: 'before-after-renderer.js', dest: 'before-after-renderer.min.js' },
  { src: 'contact-form-integration.js', dest: 'contact-form-integration.min.js' },
  { src: 'consultation-widget.js', dest: 'consultation-widget.min.js' },
];

const terserOptions = {
  compress: {
    drop_console: true,
    pure_funcs: ['console.log', 'console.warn', 'console.info'],
    passes: 3,
    booleans: true,
    unused: true,
    if_return: true,
    inline: 3,
    join_vars: true,
    reduce_vars: true,
    sequences: true,
    conditionals: true,
    comparisons: true,
    evaluate: true,
    loops: true,
  },
  mangle: {
    toplevel: true,
  },
  format: {
    comments: false,
    beautify: false,
  },
  sourceMap: false,
};

async function minifyFile(src, dest) {
  const srcPath = path.join(JS_DIR, src);
  const destPath = path.join(JS_DIR, dest);

  if (!fs.existsSync(srcPath)) {
    console.log(`SKIP (not found): ${src}`);
    return null;
  }

  const code = fs.readFileSync(srcPath, 'utf8');
  const originalSize = Buffer.byteLength(code, 'utf8');

  // Skip if already minified and same name
  if (src === dest) {
    console.log(`SKIP (same file): ${src}`);
    return null;
  }

  const result = await terser.minify(code, terserOptions);

  if (result.error) {
    console.error(`ERROR minifying ${src}:`, result.error);
    return null;
  }

  const minifiedSize = Buffer.byteLength(result.code, 'utf8');
  const reduction = ((originalSize - minifiedSize) / originalSize * 100).toFixed(1);

  // Write minified version
  fs.writeFileSync(destPath, result.code);

  console.log(`MINIFIED: ${src} → ${dest} | ${originalSize} → ${minifiedSize} bytes | ${reduction}% reduction`);

  return { original: originalSize, minified: minifiedSize, reduction };
}

async function main() {
  console.log('=== Klaproos Interieur JavaScript Minification ===\n');

  let totalOriginal = 0;
  let totalMinified = 0;
  let count = 0;

  for (const file of filesToMinify) {
    const result = await minifyFile(file.src, file.dest);
    if (result) {
      totalOriginal += result.original;
      totalMinified += result.minified;
      count++;
    }
  }

  console.log('\n=== Minification Summary ===');
  console.log(`Files minified: ${count}`);
  console.log(`Total original: ${(totalOriginal / 1024).toFixed(2)} KB`);
  console.log(`Total minified: ${(totalMinified / 1024).toFixed(2)} KB`);
  console.log(`Total saved: ${((totalOriginal - totalMinified) / 1024).toFixed(2)} KB (${((totalOriginal - totalMinified) / totalOriginal * 100).toFixed(1)}%)`);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});