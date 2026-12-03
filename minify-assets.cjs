const { minify } = require('terser');
const CleanCSS = require('clean-css');
const fs = require('fs');
const path = require('path');

// JavaScript files to minify
const jsFiles = [
  'js/main.js',
  'js/transitions.js',
  'js/consultation-widget.js',
  'js/consultation-form.js',
  'js/contact-form-integration.js'
];

// CSS files to minify individually
const cssFiles = [
  'css/accordion-gallery.css',
  'css/hero-button-fixes.css',
  'css/typography-normalize.css',
  'css/footer-design.css',
  'css/menu-fix.css',
  'css/shatter-type.css',
  'css/about-redesign.css',
  'css/consultation.css',
  'css/reviews.css'
];

// Core stylesheets bundled into css/style.min.css (exact cascade order)
const styleBundleSources = [
  'css/typography-normalize.css',
  'css/style.css',
  'css/hero-button-fixes.css',
  'css/accordion-gallery.css',
  'css/footer-design.css',
  'css/menu-fix.css',
  'css/shatter-type.css'
];

async function minifyJS(inputPath, outputPath) {
  try {
    const code = fs.readFileSync(inputPath, 'utf8');
    const result = await minify(code, {
      compress: {
        dead_code: true,
        drop_console: false,
        drop_debugger: true,
        keep_classnames: false,
        keep_fargs: true,
        keep_fnames: false,
        keep_infinity: false
      },
      mangle: {
        toplevel: false,
        keep_classnames: false,
        keep_fnames: false
      },
      format: {
        comments: false
      }
    });
    
    const originalSize = fs.statSync(inputPath).size;
    fs.writeFileSync(outputPath, result.code);
    const minifiedSize = fs.statSync(outputPath).size;
    const savings = ((originalSize - minifiedSize) / originalSize * 100).toFixed(1);
    
    console.log(`✓ ${path.basename(inputPath)}`);
    console.log(`  ${(originalSize/1024).toFixed(1)}KB → ${(minifiedSize/1024).toFixed(1)}KB (${savings}% smaller)\n`);
  } catch (err) {
    console.error(`✗ Error minifying ${inputPath}:`, err.message);
  }
}

function minifyCSS(inputPaths, outputPath, label) {
  try {
    const inputs = Array.isArray(inputPaths) ? inputPaths : [inputPaths];
    const css = inputs.map(p => fs.readFileSync(p, 'utf8')).join('\n');
    const result = new CleanCSS({
      level: 1,
      compatibility: 'ie11'
    }).minify(css);
    
    if (result.errors.length > 0) {
      console.error(`✗ CSS errors in ${label || outputPath}:`, result.errors);
      return;
    }
    
    const originalSize = Buffer.byteLength(css, 'utf8');
    fs.writeFileSync(outputPath, result.styles);
    const minifiedSize = Buffer.byteLength(result.styles, 'utf8');
    const savings = ((originalSize - minifiedSize) / originalSize * 100).toFixed(1);
    
    console.log(`✓ ${label || path.basename(outputPath)}`);
    console.log(`  ${(originalSize/1024).toFixed(1)}KB → ${(minifiedSize/1024).toFixed(1)}KB (${savings}% smaller)\n`);
  } catch (err) {
    console.error(`✗ Error minifying ${label || outputPath}:`, err.message);
  }
}

async function main() {
  console.log('🚀 Starting asset minification...\n');
  
  console.log('📦 Minifying JavaScript files...\n');
  for (const file of jsFiles) {
    const inputPath = path.join(__dirname, file);
    if (!fs.existsSync(inputPath)) continue;
    const outputPath = inputPath.replace('.js', '.min.js');
    await minifyJS(inputPath, outputPath);
  }
  
  console.log('\n🎨 Minifying & bundling CSS files...\n');
  minifyCSS(
    styleBundleSources.map(file => path.join(__dirname, file)),
    path.join(__dirname, 'css/style.min.css'),
    'style.min.css (7-file bundle)'
  );
  for (const file of cssFiles) {
    const inputPath = path.join(__dirname, file);
    if (!fs.existsSync(inputPath)) continue;
    const outputPath = inputPath.replace('.css', '.min.css');
    minifyCSS(inputPath, outputPath, path.basename(file));
  }
  
  console.log('✅ Asset minification complete!');
}

main();
