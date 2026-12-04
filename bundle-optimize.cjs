const fs = require('fs');
const path = require('path');
const CleanCSS = require('clean-css');
const terser = require('terser');

console.log('--- Starting Advanced Optimization & Bundling ---');

// Unique version per build -> cache-busting for local assets.
// Keeps long "immutable" caching while making new deploys show up instantly.
const BUILD_VERSION = process.env.BUILD_VERSION || Date.now().toString(36);

// Append/replace ?v=<build> on local css/js/img references (incl. srcset).
function bustAssets(html) {
  return html.replace(
    /((?:\.\.\/|\/)?(?:css|js|img|admin)\/[^"'\s,)>?]+?\.(?:css|js|webp|png|jpe?g|svg))(\?v=[^"'\s,)>]*)?/g,
    (match, url) => `${url}?v=${BUILD_VERSION}`
  );
}

// 1. Combine & Minify CSS
const cssFilesForMain = [
  'css/typography-normalize.css',
  'css/style.css',
  'css/hero-button-fixes.css',
  'css/accordion-gallery.css',
  'css/footer-design.css',
  'css/menu-fix.css',
  'css/shatter-type.css'
];

let combinedCssContent = '';
cssFilesForMain.forEach(file => {
  const fullPath = path.join(__dirname, file);
  if (fs.existsSync(fullPath)) {
    combinedCssContent += fs.readFileSync(fullPath, 'utf8') + '\n';
  }
});

const minifiedMainCss = new CleanCSS({ level: 2 }).minify(combinedCssContent);
fs.writeFileSync(path.join(__dirname, 'css/style.min.css'), minifiedMainCss.styles);
console.log(`✓ Main CSS bundled & minified: ${(minifiedMainCss.styles.length / 1024).toFixed(1)} KB`);

// Minify specific secondary CSS files
const secondaryCss = ['css/about-redesign.css', 'css/consultation.css'];
secondaryCss.forEach(file => {
  const fullPath = path.join(__dirname, file);
  if (fs.existsSync(fullPath)) {
    const raw = fs.readFileSync(fullPath, 'utf8');
    const min = new CleanCSS({ level: 2 }).minify(raw);
    const minPath = fullPath.replace('.css', '.min.css');
    fs.writeFileSync(minPath, min.styles);
    console.log(`✓ Minified ${file} -> ${(min.styles.length / 1024).toFixed(1)} KB`);
  }
});

// 2. Minify JavaScript Files
async function minifyJS() {
  const jsFiles = [
    'js/before-after-renderer.js',
    'js/main.js',
    'js/contact-form-integration.js',
    'js/consultation-widget.js',
    'js/transitions.js',
    'js/accordion-gallery.js',
    'js/about-interactions.js',
    'js/consultation-form.js'
  ];

  for (const file of jsFiles) {
    const fullPath = path.join(__dirname, file);
    if (fs.existsSync(fullPath)) {
      const code = fs.readFileSync(fullPath, 'utf8');
      const minified = await terser.minify(code, {
        compress: { drop_console: false, passes: 2 },
        mangle: true
      });
      if (minified.code) {
        const minPath = fullPath.replace('.js', '.min.js');
        fs.writeFileSync(minPath, minified.code);
        console.log(`✓ Minified ${file} -> ${(minified.code.length / 1024).toFixed(1)} KB`);
      }
    }
  }
}

// 3. Optimize HTML Files
function getFontUrl(isFa) {
  const base = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Hanken+Grotesk:wght@400;500;600;700';
  return isFa ? base + '&family=Vazirmatn:wght@300;400;500;600;700;800' + '&display=swap' : base + '&display=swap';
}

function optimizeHtmlHeadAndAssets(htmlContent, isSubDir = false, isFa = false) {
  let content = htmlContent;

  // Clean TTF font preloads
  content = content.replace(/<link rel="preload" as="font" href="https:\/\/fonts\.gstatic\.com\/[^"]+"[^>]*>\s*/g, '');

  // Remove duplicated noscript font fallbacks (keep at most one)
  const noscriptRe = /<noscript><link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet"><\/noscript>\s*/g;
  const noscripts = content.match(noscriptRe) || [];
  content = content.replace(noscriptRe, '');
  const fontUrl = getFontUrl(isFa);
  if (noscripts.length > 0 || !/<noscript><link href="https:\/\/fonts\.googleapis\.com/.test(content)) {
    // will re-insert below after main font link
  }

  // Optimize Google Fonts link to non-render-blocking
  const fontRegex = /<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet"[^>]*>/;
  if (fontRegex.test(content)) {
    const optimizedFontTag = `<link href="${fontUrl}" rel="stylesheet" media="print" onload="this.media='all'">\n  <noscript><link href="${fontUrl}" rel="stylesheet"></noscript>`;
    content = content.replace(fontRegex, optimizedFontTag);
  }

  // Remove redundant individual CSS links
  const prefix = isSubDir ? '../' : '';
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/typography-normalize[^"]*">\s*/g, '');
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/hero-button-fixes[^"]*">\s*/g, '');
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/accordion-gallery[^"]*">\s*/g, '');
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/footer-design[^"]*">\s*/g, '');
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/menu-fix[^"]*">\s*/g, '');
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/shatter-type[^"]*">\s*/g, '');

  // Ensure single style.min.css reference
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/style\.min\.css[^"]*">/g, `<link rel="stylesheet" href="${prefix}css/style.min.css?v=8">`);
  content = content.replace(/<link rel="stylesheet" href="[^"]*css\/style\.css[^"]*">/g, `<link rel="stylesheet" href="${prefix}css/style.min.css?v=8">`);

  return content;
}

function processAllHtmlFiles() {
  const htmlFiles = [
    { path: 'index.html', isSubDir: false },
    { path: 'service.html', isSubDir: false },
    { path: 'about.html', isSubDir: false },
    { path: 'consultation.html', isSubDir: false },
    
    { path: 'nl/index.html', isSubDir: true },
    { path: 'nl/service.html', isSubDir: true },
    { path: 'nl/about.html', isSubDir: true },
    { path: 'nl/consultation.html', isSubDir: true },

    { path: 'en/index.html', isSubDir: true },
    { path: 'en/service.html', isSubDir: true },
    { path: 'en/about.html', isSubDir: true },
    { path: 'en/consultation.html', isSubDir: true },

    { path: 'fa/index.html', isSubDir: true },
    { path: 'fa/service.html', isSubDir: true },
    { path: 'fa/about.html', isSubDir: true },
    { path: 'fa/consultation.html', isSubDir: true }
  ];

  htmlFiles.forEach(item => {
    const fullPath = path.join(__dirname, item.path);
    if (fs.existsSync(fullPath)) {
      let rawHtml = fs.readFileSync(fullPath, 'utf8');
      let optHtml = optimizeHtmlHeadAndAssets(rawHtml, item.isSubDir);
      optHtml = bustAssets(optHtml);
      fs.writeFileSync(fullPath, optHtml, 'utf8');
      console.log(`✓ Processed HTML: ${item.path}`);
    }
  });
}

async function run() {
  await minifyJS();
  processAllHtmlFiles();
  console.log('--- Advanced Optimization Complete ---');
}

run();
