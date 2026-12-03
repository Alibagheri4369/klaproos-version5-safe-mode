import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function decodeEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rsquo;/g, '’')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/g, '…')
    .replace(/&middot;/g, '·')
    .replace(/&times;/g, '×')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  if (!html) return '';
  return decodeEntities(
    String(html)
      .replace(/<svg[\s\S]*?<\/svg>/gi, '')
      .replace(/<span[^>]*class="[^"]*material-symbols-outlined[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\s*\n\s*/g, '\n')
      .trim()
  );
}

function cleanText(html) {
  return stripTags(html).replace(/\s+/g, ' ').trim();
}

function cleanRich(html) {
  if (!html) return '';
  return String(html)
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
}

function normImgUrl(src) {
  if (!src) return '';
  const s = src.trim();
  if (s.startsWith('/') || s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('../')) return '/' + s.replace(/^(\.\.\/)+/, '');
  return '/' + s.replace(/^\.\//, '');
}

function getAttr(tag, attr) {
  const re = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = tag.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? '') : '';
}

function getMeta(html, attrName, attrVal) {
  const re = new RegExp(`<meta\\b[^>]*\\b${attrName}=["']${attrVal}["'][^>]*>`, 'i');
  const m = html.match(re);
  if (!m) return '';
  return getAttr(m[0], 'content');
}

function extractBalanced(html, startIdx, tagName) {
  const openRe = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
  const closeRe = new RegExp(`</${tagName}>`, 'gi');
  const tagRe = new RegExp(`<(/?)(${tagName})\\b[^>]*>`, 'gi');
  tagRe.lastIndex = startIdx;
  let depth = 0;
  let m;
  let begin = -1;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[1] === '/') {
      depth--;
      if (depth === 0) {
        return {
          full: html.slice(begin, tagRe.lastIndex),
          inner: html.slice(html.indexOf('>', begin) + 1, m.index),
          end: tagRe.lastIndex
        };
      }
    } else {
      if (depth === 0) begin = m.index;
      depth++;
    }
  }
  return null;
}

function findBlockBySelector(html, tagName, attrMatchRe) {
  const re = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    if (attrMatchRe.test(m[0])) {
      return extractBalanced(html, m.index, tagName);
    }
  }
  return null;
}

function findAllBlocks(html, tagName, attrMatchRe) {
  const res = [];
  const re = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
  let m;
  while ((m = re.exec(html)) !== null) {
    if (!attrMatchRe || attrMatchRe.test(m[0])) {
      const blk = extractBalanced(html, m.index, tagName);
      if (blk) {
        res.push(blk);
        re.lastIndex = blk.end;
      }
    }
  }
  return res;
}

function readPage(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const FILES = {
  home: { nl: 'index.html', en: 'en/index.html', fa: 'fa/index.html' },
  about: { nl: 'about.html', en: 'en/about.html', fa: 'fa/about.html' },
  service: { nl: 'service.html', en: 'en/service.html', fa: 'fa/service.html' },
  consultation: { nl: 'consultation.html', en: 'en/consultation.html', fa: 'fa/consultation.html' }
};

const LANGS = ['nl', 'en', 'fa'];

// 1. Extract SEO per page × lang
const PAGES_DEFAULTS = {
  home: {
    pageKey: 'home',
    routes: { nl: '/', en: '/en/', fa: '/fa/' },
    sectionOrder: ['hero', 'manifesto', 'gallery', 'before_after', 'process', 'studio', 'approach', 'contact', 'reviews'],
    seo: {}
  },
  about: {
    pageKey: 'about',
    routes: { nl: '/about.html', en: '/en/about.html', fa: '/fa/about.html' },
    sectionOrder: ['about_hero', 'founder_story', 'journey', 'philosophy', 'about_services', 'faq', 'business_card', 'about_cta'],
    seo: {}
  },
  service: {
    pageKey: 'service',
    routes: { nl: '/service.html', en: '/en/service.html', fa: '/fa/service.html' },
    sectionOrder: ['service_hero', 'service_overview', 'service_tiers', 'service_exclusions', 'service_cta'],
    seo: {}
  },
  consultation: {
    pageKey: 'consultation',
    routes: { nl: '/consultation.html', en: '/en/consultation.html', fa: '/fa/consultation.html' },
    sectionOrder: ['consultation_main'],
    seo: {}
  }
};

for (const pageKey of Object.keys(FILES)) {
  for (const lang of LANGS) {
    const html = readPage(FILES[pageKey][lang]);
    const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
    const canonM = html.match(/<link\s+rel=["']canonical["'][^>]*>/i);
    PAGES_DEFAULTS[pageKey].seo[lang] = {
      title: titleM ? decodeEntities(titleM[1].trim()) : '',
      description: getMeta(html, 'name', 'description'),
      ogTitle: getMeta(html, 'property', 'og:title') || (titleM ? decodeEntities(titleM[1].trim()) : ''),
      ogDescription: getMeta(html, 'property', 'og:description') || getMeta(html, 'name', 'description'),
      ogImage: normImgUrl((getMeta(html, 'property', 'og:image') || '/img/hero.webp').replace('https://klaproosinterieur.nl', '')),
      twitterTitle: getMeta(html, 'name', 'twitter:title') || '',
      twitterDescription: getMeta(html, 'name', 'twitter:description') || '',
      canonical: canonM ? getAttr(canonM[0], 'href') : '',
      noIndex: false
    };
  }
}

// 2. Global Settings from Home + Consultation
const GLOBAL_SETTINGS_DEFAULTS = {
  site_identity: { nl: {}, en: {}, fa: {} },
  header_nav: { nl: {}, en: {}, fa: {} },
  footer: { nl: {}, en: {}, fa: {} },
  contact_info: { nl: {}, en: {}, fa: {} },
  floating_widget: { nl: {}, en: {}, fa: {} },
  forms: { nl: {}, en: {}, fa: {} }
};

for (const lang of LANGS) {
  const html = readPage(FILES.home[lang]);
  const headerBlk = findBlockBySelector(html, 'header', /id=["']siteHeader["']/i);
  const hHtml = headerBlk ? headerBlk.full : '';
  const brandBlk = findBlockBySelector(hHtml, 'a', /class=["'][^"']*brand[^"']*["']/i);
  const logoImgM = brandBlk ? brandBlk.inner.match(/<img\b[^>]*>/i) : null;
  const desktopNavBlk = findBlockBySelector(hHtml, 'nav', /class=["'][^"']*desktop-nav[^"']*["']/i);
  const desktopLinks = desktopNavBlk ? [...desktopNavBlk.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    label: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  })) : [];

  const mainNavBlk = findBlockBySelector(hHtml, 'nav', /id=["']mainNav["']/i);
  const drawerLinksWrap = mainNavBlk ? findBlockBySelector(mainNavBlk.inner, 'ul', /class=["'][^"']*mobile-nav__links[^"']*["']/i) : null;
  const drawerLinks = drawerLinksWrap ? [...drawerLinksWrap.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => {
    const numM = m[2].match(/<span class="nav-num">([^<]*)<\/span>/i);
    const labelOnly = cleanText(m[2].replace(/<span class="nav-num">[^<]*<\/span>/gi, ''));
    return {
      num: numM ? cleanText(numM[1]) : '',
      label: labelOnly,
      url: getAttr(m[0], 'href')
    };
  }) : [];

  const brandNamePrefix = lang === 'fa' ? 'کلاپروس' : 'Klaproos';
  const brandSubMatch = brandBlk ? brandBlk.inner.match(/<span class="brand-sub">([\s\S]*?)<\/span>/i) : null;
  const brandSub = brandSubMatch ? cleanText(brandSubMatch[1]) : 'Interieur';

  GLOBAL_SETTINGS_DEFAULTS.site_identity[lang] = {
    brandName: brandNamePrefix,
    brandSub,
    brandLogoUrl: logoImgM ? normImgUrl(getAttr(logoImgM[0], 'src')) : '/img/klaproos-logo.webp',
    brandLogoAlt: logoImgM ? getAttr(logoImgM[0], 'alt') : 'Klaproos Interieur',
    faviconUrl: '/favicon.svg'
  };

  GLOBAL_SETTINGS_DEFAULTS.header_nav[lang] = {
    desktopLinks,
    drawerLinks,
    drawerBrandMain: 'KLAPROOS',
    drawerBrandSub: 'INTERIEUR',
    drawerEmail: 'klaproosinterieur@gmail.com',
    skipLinkText: cleanText((html.match(/<a class="skip-link"[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || 'Skip to content')
  };

  // Footer
  const footerBlk = findBlockBySelector(html, 'footer', /class=["'][^"']*site-footer[^"']*["']/i);
  const fHtml = footerBlk ? footerBlk.full : '';
  const fBrandBlk = findBlockBySelector(fHtml, 'div', /class=["'][^"']*footer__brand[^"']*["']/i);
  const fTaglineM = fBrandBlk ? fBrandBlk.inner.match(/<p>([\s\S]*?)<\/p>/i) : null;
  const fCols = findAllBlocks(fHtml, 'div', /class=["'][^"']*footer__col[^"']*["']/i).map(c => {
    const h4 = c.inner.match(/<h4>([\s\S]*?)<\/h4>/i);
    const links = [...c.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
      label: cleanText(m[2]),
      url: getAttr(m[0], 'href')
    }));
    return { title: h4 ? cleanText(h4[1]) : '', links };
  });
  const kvkBlk = findBlockBySelector(fHtml, 'div', /class=["'][^"']*footer__kvk["']/i);
  const kvkTitleM = kvkBlk ? kvkBlk.inner.match(/<div class="footer__kvk-title">([\s\S]*?)<\/div>/i) : null;
  const kvkItems = kvkBlk ? findAllBlocks(kvkBlk.inner, 'div', /class=["'][^"']*footer__kvk-item["']/i).map(k => ({
    label: cleanText((k.inner.match(/<span class="footer__kvk-label">([\s\S]*?)<\/span>/i) || [])[1] || ''),
    value: cleanText((k.inner.match(/<span class="footer__kvk-value">([\s\S]*?)<\/span>/i) || [])[1] || '')
  })) : [];
  const fBarBlk = findBlockBySelector(fHtml, 'div', /class=["'][^"']*footer__bar["']/i);
  const fBarPs = fBarBlk ? [...fBarBlk.inner.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => cleanText(m[1])) : [];

  GLOBAL_SETTINGS_DEFAULTS.footer[lang] = {
    tagline: fTaglineM ? cleanText(fTaglineM[1]) : '',
    col1Title: fCols[0]?.title || '',
    col1Links: fCols[0]?.links || [],
    col2Title: fCols[1]?.title || '',
    col2Links: fCols[1]?.links || [],
    kvkTitle: kvkTitleM ? cleanText(kvkTitleM[1]) : 'KVK',
    kvkItems,
    copyright: fBarPs[0] || '',
    meta: fBarPs[1] || ''
  };

  // Contact Info from Home #contact
  const contactBlk = findBlockBySelector(html, 'section', /id=["']contact["']/i);
  const cListItems = contactBlk ? [...contactBlk.inner.matchAll(/<li>([\s\S]*?)<\/li>/gi)] : [];
  const parseContactLi = (li) => {
    if (!li) return { label: '', value: '' };
    const k = cleanText((li[1].match(/<div class="k">([\s\S]*?)<\/div>/i) || [])[1] || '');
    const v = cleanText((li[1].match(/<div class="v">([\s\S]*?)<\/div>/i) || [])[1] || '');
    return { label: k, value: v };
  };
  const emailItem = parseContactLi(cListItems[0]);
  const phoneItem = parseContactLi(cListItems[1]);
  const hoursItem = parseContactLi(cListItems[2]);
  const igHeaderM = hHtml.match(/<a[^>]*class=["'][^"']*social-icon--instagram[^"']*["'][^>]*>/i);
  const waHeaderM = hHtml.match(/<a[^>]*class=["'][^"']*social-icon--whatsapp[^"']*["'][^>]*>/i);

  GLOBAL_SETTINGS_DEFAULTS.contact_info[lang] = {
    emailLabel: emailItem.label,
    email: emailItem.value || 'klaproosinterieur@gmail.com',
    phoneLabel: phoneItem.label,
    phone: phoneItem.value || '+31 6 4596 8633',
    hoursLabel: hoursItem.label,
    hours: hoursItem.value || '',
    instagramUrl: igHeaderM ? getAttr(igHeaderM[0], 'href') : 'https://www.instagram.com/klaproosinterieur/',
    whatsappUrl: waHeaderM ? getAttr(waHeaderM[0], 'href') : 'https://wa.me/31645968633',
    telHref: 'tel:+31645968633'
  };
}

// Extract Floating Widget from consultation-widget.js
const widgetJs = fs.readFileSync(path.join(ROOT, 'js/consultation-widget.js'), 'utf8');
for (const lang of LANGS) {
  const blkRe = new RegExp(`\\b${lang}:\\s*\\{([\\s\\S]*?)\\n    \\}`, 'm');
  const m = widgetJs.match(blkRe);
  const obj = {};
  if (m) {
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^\s*([a-zA-Z0-9_]+)\s*:\s*(['"])([\s\S]*)\2\s*,?\s*$/);
      if (kv) obj[kv[1]] = kv[3].replace(/\\'/g, "'");
    }
  }
  GLOBAL_SETTINGS_DEFAULTS.floating_widget[lang] = obj;
}

// 3. Extract Page Sections + Collections across all 3 languages
const PAGE_SECTIONS_DEFAULTS = [];
const COLLECTIONS_DEFAULTS = {
  process_steps: [],
  approach_slides: [],
  journey_milestones: [],
  philosophy_pillars: [],
  faqs: [],
  services: [],
  exclusions: []
};

function makeSection(pageKey, sectionKey, sectionType, templateKey, isCore, displayOrder, i18n) {
  return {
    id: `sec_${pageKey}_${sectionKey}`,
    pageKey,
    sectionKey,
    sectionType,
    templateKey,
    isCore,
    displayOrder,
    i18n
  };
}

// --- HOME SECTIONS ---
const homeHtmlByLang = {};
for (const lang of LANGS) homeHtmlByLang[lang] = readPage(FILES.home[lang]);

// Home: Hero
const homeHeroI18n = {};
for (const lang of LANGS) {
  const html = homeHtmlByLang[lang];
  const sec = findBlockBySelector(html, 'section', /class=["'][^"']*hero[^"']*["']/i).inner;
  const imgM = sec.match(/<img\b[^>]*>/i);
  const mobileSrcM = sec.match(/<source[^>]*media=["'][^"']*768px[^"']*["'][^>]*>/i);
  const h1M = sec.match(/<h1>([\s\S]*?)<\/h1>/i);
  const subM = sec.match(/<p class="hero__sub">([\s\S]*?)<\/p>/i);
  const actsBlk = findBlockBySelector(sec, 'div', /class=["']hero__actions["']/i);
  const ctas = actsBlk ? [...actsBlk.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    text: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  })) : [];
  const featBlk = findBlockBySelector(sec, 'aside', /class=["']hero__feature["']/i);
  homeHeroI18n[lang] = {
    title: h1M ? stripTags(h1M[1]) : '',
    subtitle: subM ? cleanText(subM[1]) : '',
    primaryCtaText: ctas[0]?.text || '',
    primaryCtaUrl: ctas[0]?.url || '#contact',
    secondaryCtaText: ctas[1]?.text || '',
    secondaryCtaUrl: ctas[1]?.url || '#work',
    featureKicker: featBlk ? cleanText((featBlk.inner.match(/<span class="k">([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    featureTitle: featBlk ? cleanText((featBlk.inner.match(/<span class="t">([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    featureMeta: featBlk ? cleanText((featBlk.inner.match(/<span class="m">([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    imageUrl: imgM ? normImgUrl(getAttr(imgM[0], 'src')) : '/img/hero.webp',
    mobileImageUrl: mobileSrcM ? '/img/hero-mobile.webp' : '/img/hero-mobile.webp',
    imageAlt: imgM ? getAttr(imgM[0], 'alt') : '',
    focalPoint: { x: 50, y: 50 },
    objectFit: 'cover'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'hero', 'hero', 'hero_split', true, 1, homeHeroI18n));

// Home: Manifesto (first section--dark inside main)
const homeManifestoI18n = {};
for (const lang of LANGS) {
  const main = homeHtmlByLang[lang].match(/<main[^>]*>([\s\S]*?)<\/main>/i)[1];
  const sec = findBlockBySelector(main, 'section', /class=["']section section--dark["']/i).inner;
  const eyM = sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i);
  const leadM = sec.match(/<p class="manifesto__lead">([\s\S]*?)<\/p>/i);
  const bodyBlk = findBlockBySelector(sec, 'div', /class=["']manifesto__body["']/i);
  homeManifestoI18n[lang] = {
    eyebrow: eyM ? cleanText(eyM[1]) : '',
    lead: leadM ? cleanText(leadM[1]) : '',
    bodyHtml: bodyBlk ? cleanRich(bodyBlk.inner) : ''
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'manifesto', 'manifesto', 'dark_manifesto', true, 2, homeManifestoI18n));

// Home: Gallery bridge & Before/After bridge (points to dedicated CMS + lets order/visibility be controlled)
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'gallery', 'gallery_embed', 'gallery_embed', true, 3, {
  nl: { label: 'Interieur Inspiratie (Galerij CMS)' },
  en: { label: 'Interior Inspiration (Gallery CMS)' },
  fa: { label: 'گالری الهام‌بخش (مدیریت گالری)' }
}));
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'before_after', 'before_after_embed', 'before_after_embed', true, 4, {
  nl: { label: 'Transformaties Vóór & Na (CMS)' },
  en: { label: 'Before & After Transformations (CMS)' },
  fa: { label: 'پروژه‌های قبل و بعد (مدیریت تغییر فضا)' }
}));

// Home: Process + Process Steps Collection
const homeProcessI18n = {};
const processByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const sec = findBlockBySelector(homeHtmlByLang[lang], 'section', /id=["']process["']/i).inner;
  homeProcessI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || ''),
    lead: cleanText((sec.match(/<p class="section-lead"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '')
  };
  const steps = findAllBlocks(sec, 'div', /class=["']step["']/i);
  processByLang[lang] = steps.map(st => ({
    stepNumber: cleanText((st.inner.match(/<span class="step__no">([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((st.inner.match(/<h3>([\s\S]*?)<\/h3>/i) || [])[1] || ''),
    description: cleanText((st.inner.match(/<p>([\s\S]*?)<\/p>/i) || [])[1] || '')
  }));
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'process', 'process', 'process_grid', true, 5, homeProcessI18n));
for (let i = 0; i < processByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.process_steps.push({
    id: `col_process_${i + 1}`,
    collectionKey: 'process_steps',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: '',
    meta: {},
    i18n: {
      nl: processByLang.nl[i],
      en: processByLang.en[i] || processByLang.nl[i],
      fa: processByLang.fa[i] || processByLang.nl[i]
    }
  });
}

// Home: Studio (#studio)
const homeStudioI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(homeHtmlByLang[lang], 'section', /id=["']studio["']/i).inner;
  const mediaBlk = findBlockBySelector(sec, 'div', /class=["']about__media["']/i);
  const imgM = mediaBlk ? mediaBlk.inner.match(/<img\b[^>]*>/i) : null;
  const bodyBlk = findBlockBySelector(sec, 'div', /class=["']about__body["']/i);
  const bodyInner = bodyBlk ? bodyBlk.inner : '';
  const eyebrow = cleanText((bodyInner.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
  const title = cleanText((bodyInner.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '');
  const quoteM = bodyInner.match(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/i);
  const sigBlk = findBlockBySelector(bodyInner, 'div', /class=["']about__sign["']/i);
  const sigName = sigBlk ? cleanText((sigBlk.inner.match(/<div class="name">([\s\S]*?)<\/div>/i) || [])[1] || '') : '';
  const sigRole = sigBlk ? cleanText((sigBlk.inner.match(/<div class="role">([\s\S]*?)<\/div>/i) || [])[1] || '') : '';
  const parasHtml = bodyInner
    .replace(/<span class="eyebrow"[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<h2 class="section-title"[^>]*>[\s\S]*?<\/h2>/gi, '')
    .replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, '')
    .replace(sigBlk ? sigBlk.full : '', '')
    .trim();

  homeStudioI18n[lang] = {
    eyebrow,
    title,
    bodyHtml: cleanRich(parasHtml),
    quote: quoteM ? cleanText(quoteM[1]) : '',
    signatureName: sigName,
    signatureRole: sigRole,
    imageUrl: imgM ? normImgUrl(getAttr(imgM[0], 'src')) : '/img/studio.webp',
    imageAlt: imgM ? getAttr(imgM[0], 'alt') : '',
    focalPoint: { x: 50, y: 50 },
    objectFit: 'cover'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'studio', 'studio', 'about_split', true, 6, homeStudioI18n));

// Home: Approach (#tstViewport) + approach_slides
const homeApproachI18n = {};
const approachByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const main = homeHtmlByLang[lang].match(/<main[^>]*>([\s\S]*?)<\/main>/i)[1];
  const allDark = findAllBlocks(main, 'section', /class=["']section section--dark["']/i);
  const sec = (allDark[1] || allDark[0]).inner;
  homeApproachI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '')
  };
  const slides = findAllBlocks(sec, 'div', /class=["']tst__slide/i);
  approachByLang[lang] = slides.map(sl => {
    const q = cleanText((sl.inner.match(/<p class="tst__quote"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '');
    const restPs = [...sl.inner.matchAll(/<p\b(?![^>]*tst__quote)[^>]*>([\s\S]*?)<\/p>/gi)];
    const body = restPs[0] ? cleanText(restPs[0][1]) : '';
    const whoBlk = findBlockBySelector(sl.inner, 'div', /class=["']tst__who["']/i);
    const authorName = whoBlk ? cleanText((whoBlk.inner.match(/<div class="name">([\s\S]*?)<\/div>/i) || [])[1] || '') : '';
    const authorRole = whoBlk ? cleanText((whoBlk.inner.match(/<div class="role">([\s\S]*?)<\/div>/i) || [])[1] || '') : '';
    return { quote: q, body, authorName, authorRole };
  });
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'approach', 'approach', 'approach_slider', true, 7, homeApproachI18n));
for (let i = 0; i < approachByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.approach_slides.push({
    id: `col_approach_${i + 1}`,
    collectionKey: 'approach_slides',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: '',
    meta: {},
    i18n: {
      nl: approachByLang.nl[i],
      en: approachByLang.en[i] || approachByLang.nl[i],
      fa: approachByLang.fa[i] || approachByLang.nl[i]
    }
  });
}

// Home: Contact (#contact) + Contact Form texts
const homeContactI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(homeHtmlByLang[lang], 'section', /id=["']contact["']/i).inner;
  const infoBlk = findBlockBySelector(sec, 'div', /class=["']contact__info["']/i);
  const gwNote = cleanText((sec.match(/<p class="contact__gateway-note">([\s\S]*?)<\/p>/i) || [])[1] || '');
  const gwCtaM = sec.match(/<(?:a|button)\b[^>]*id=["']contactGatewayCta["'][^>]*>([\s\S]*?)<\/(?:a|button)>/i)
    || sec.match(/<a\b[^>]*class=["'][^"']*contact__gateway-cta[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
  const formBlk = findBlockBySelector(sec, 'form', /id=["']contactForm["']/i);
  const fInner = formBlk ? formBlk.inner : '';
  const getLabel = (forId) => {
    const m = fInner.match(new RegExp(`<label[^>]*for=["']${forId}["'][^>]*>([\\s\\S]*?)</label>`, 'i'));
    return m ? cleanText(m[1]) : '';
  };
  const getPlaceholder = (id) => {
    const m = fInner.match(new RegExp(`<(?:input|textarea)[^>]*id=["']${id}["'][^>]*>`, 'i'));
    return m ? getAttr(m[0], 'placeholder') : '';
  };
  const budgetSel = findBlockBySelector(fInner, 'select', /id=["']cf-budget["']/i);
  const budgetOptions = budgetSel ? [...budgetSel.inner.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)].map(m => ({
    value: getAttr(m[0], 'value'),
    label: cleanText(m[2])
  })) : [];
  const typeSel = findBlockBySelector(fInner, 'select', /id=["']cf-type["']/i);
  const typePlaceholderM = typeSel ? typeSel.inner.match(/<option value="">([\s\S]*?)<\/option>/i) : null;
  const submitBtnM = fInner.match(/<button type="submit"[^>]*>([\s\S]*?)<\/button>/i);
  const formNoteM = fInner.match(/<p class="form-note">([\s\S]*?)<\/p>/i);
  const successM = fInner.match(/<div class="form-success"[^>]*>([\s\S]*?)<\/div>/i);

  homeContactI18n[lang] = {
    eyebrow: infoBlk ? cleanText((infoBlk.inner.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    title: infoBlk ? cleanText((infoBlk.inner.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '') : '',
    lead: infoBlk ? cleanText((infoBlk.inner.match(/<p class="section-lead"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '') : '',
    gatewayNote: gwNote,
    gatewayCtaText: gwCtaM ? cleanText(gwCtaM[1]) : '',
    gatewayCtaUrl: gwCtaM ? (getAttr(gwCtaM[0], 'href') || 'consultation.html') : 'consultation.html',
    formNameLabel: getLabel('cf-name'),
    formNamePlaceholder: getPlaceholder('cf-name'),
    formPhoneLabel: getLabel('cf-phone'),
    formPhonePlaceholder: getPlaceholder('cf-phone'),
    formEmailLabel: getLabel('cf-email'),
    formEmailPlaceholder: getPlaceholder('cf-email'),
    formTypeLabel: getLabel('cf-type'),
    formTypePlaceholder: typePlaceholderM ? cleanText(typePlaceholderM[1]) : '',
    formBudgetLabel: getLabel('cf-budget'),
    formBudgetOptions: budgetOptions,
    formMessageLabel: getLabel('cf-message'),
    formMessagePlaceholder: getPlaceholder('cf-message'),
    formSubmitText: submitBtnM ? cleanText(submitBtnM[1]) : '',
    formNote: formNoteM ? cleanText(formNoteM[1]) : '',
    formSuccessMessage: successM ? cleanText(successM[1]) : ''
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'contact', 'contact', 'contact_split', true, 8, homeContactI18n));

// Home: Reviews Chrome (#klaproos-reviews-section)
const homeReviewsI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(homeHtmlByLang[lang], 'section', /id=["']klaproos-reviews-section["']/i).inner;
  const mediaCol = findBlockBySelector(sec, 'div', /class=["']kr-submit-media-col["']/i);
  const mImg = mediaCol ? mediaCol.inner.match(/<img\b[^>]*>/i) : null;
  const emptyBlk = findBlockBySelector(sec, 'div', /id=["']krEmptyState["']/i);
  homeReviewsI18n[lang] = {
    eyebrow: cleanText((sec.match(/<div class="kr-reviews-eyebrow">([\s\S]*?)<\/div>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2[^>]*id=["']krReviewsHeading["'][^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || ''),
    subtitle: cleanText((sec.match(/<p class="kr-reviews-subtitle">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    ctaText: cleanText((sec.match(/<button[^>]*id=["']krJumpToFormBtn["'][^>]*>([\s\S]*?)<\/button>/i) || [])[1] || ''),
    submitEyebrow: cleanText((sec.match(/<div class="kr-submit-eyebrow">([\s\S]*?)<\/div>/i) || [])[1] || ''),
    submitTitle: cleanText((sec.match(/<h3 class="kr-submit-title">([\s\S]*?)<\/h3>/i) || [])[1] || ''),
    submitLead: cleanText((sec.match(/<p class="kr-submit-lead">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    mediaImageUrl: mImg ? normImgUrl(getAttr(mImg[0], 'src')) : '/img/serene-curved-mediterranean-living-room.webp',
    mediaImageAlt: mImg ? getAttr(mImg[0], 'alt') : '',
    mediaQuote: mediaCol ? cleanText((mediaCol.inner.match(/<div class="kr-submit-media-quote">([\s\S]*?)<\/div>/i) || [])[1] || '') : '',
    emptyTitle: emptyBlk ? cleanText((emptyBlk.inner.match(/<h3>([\s\S]*?)<\/h3>/i) || [])[1] || '') : '',
    emptyText: emptyBlk ? cleanText((emptyBlk.inner.match(/<p>([\s\S]*?)<\/p>/i) || [])[1] || '') : '',
    focalPoint: { x: 50, y: 50 },
    objectFit: 'cover'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('home', 'reviews', 'reviews_embed', 'reviews_embed', true, 9, homeReviewsI18n));

// --- ABOUT SECTIONS ---
const aboutHtmlByLang = {};
for (const lang of LANGS) aboutHtmlByLang[lang] = readPage(FILES.about[lang]);

// About: Hero
const aboutHeroI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /class=["']about-hero["']/i).inner;
  const imgM = sec.match(/<img\b[^>]*>/i);
  const ctasBlk = findBlockBySelector(sec, 'div', /class=["']about-hero__cta-group["']/i);
  const ctas = ctasBlk ? [...ctasBlk.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    text: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  })) : [];
  aboutHeroI18n[lang] = {
    badge: cleanText((sec.match(/<div class="about-hero__badge">([\s\S]*?)<\/div>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h1 class="about-hero__title">([\s\S]*?)<\/h1>/i) || [])[1] || ''),
    subtitle: cleanText((sec.match(/<p class="about-hero__subtitle">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    primaryCtaText: ctas[0]?.text || '',
    primaryCtaUrl: ctas[0]?.url || '#founder-story',
    secondaryCtaText: ctas[1]?.text || '',
    secondaryCtaUrl: ctas[1]?.url || 'consultation.html',
    imageUrl: imgM ? normImgUrl(getAttr(imgM[0], 'src')) : '/img/serene-curved-mediterranean-living-room.webp',
    imageAlt: imgM ? getAttr(imgM[0], 'alt') : '',
    focalPoint: { x: 50, y: 50 },
    objectFit: 'cover'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'about_hero', 'about_hero', 'hero_split', true, 1, aboutHeroI18n));

// About: Founder Story
const founderI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /id=["']founder-story["']/i).inner;
  const imgs = [...sec.matchAll(/<img\b[^>]*class=["'][^"']*founder-slider__slide[^"']*["'][^>]*>/gi)];
  const contentBlk = findBlockBySelector(sec, 'div', /class=["']founder-story__content["']/i);
  const cInner = contentBlk ? contentBlk.inner : '';
  const eyebrow = cleanText((cInner.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
  const title = cleanText((cInner.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '');
  const quoteM = cInner.match(/<div class="founder-story__pullquote">([\s\S]*?)<\/div>/i);
  const sigM = cInner.match(/<p class="founder-story__signature">([\s\S]*?)<\/p>/i);
  const bodyHtml = cInner
    .replace(/<span class="eyebrow"[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<h2 class="section-title"[^>]*>[\s\S]*?<\/h2>/gi, '')
    .replace(/<div class="founder-story__pullquote">[\s\S]*?<\/div>/gi, '')
    .replace(/<p class="founder-story__signature">[\s\S]*?<\/p>/gi, '')
    .trim();

  founderI18n[lang] = {
    eyebrow,
    title,
    bodyHtml: cleanRich(bodyHtml),
    quote: quoteM ? cleanText(quoteM[1]) : '',
    signatureHtml: sigM ? cleanRich(sigM[1]) : '',
    image1Url: imgs[0] ? normImgUrl(getAttr(imgs[0][0], 'src')) : '/img/studio.webp',
    image1Alt: imgs[0] ? getAttr(imgs[0][0], 'alt') : '',
    image2Url: imgs[1] ? normImgUrl(getAttr(imgs[1][0], 'src')) : '/img/shaghayesh.webp',
    image2Alt: imgs[1] ? getAttr(imgs[1][0], 'alt') : '',
    focalPoint: { x: 50, y: 50 },
    objectFit: 'cover'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'founder_story', 'founder_story', 'about_split', true, 2, founderI18n));

// About: Journey + Milestones
const journeyI18n = {};
const journeyByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /class=["']section journey-section["']/i).inner;
  journeyI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '')
  };
  const items = findAllBlocks(sec, 'div', /class=["']journey-milestone["']/i);
  journeyByLang[lang] = items.map((m, idx) => {
    const iconBlk = findBlockBySelector(m.inner, 'div', /class=["']journey-milestone__icon["']/i);
    const hasSvg = iconBlk && /<svg/i.test(iconBlk.inner);
    return {
      badgeText: hasSvg ? '' : cleanText(iconBlk ? iconBlk.inner : ''),
      iconType: hasSvg ? 'svg_seed' : 'text',
      title: cleanText((m.inner.match(/<h3 class="journey-milestone__title">([\s\S]*?)<\/h3>/i) || [])[1] || ''),
      text: cleanText((m.inner.match(/<p class="journey-milestone__text">([\s\S]*?)<\/p>/i) || [])[1] || '')
    };
  });
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'journey', 'journey', 'journey_timeline', true, 3, journeyI18n));
for (let i = 0; i < journeyByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.journey_milestones.push({
    id: `col_journey_${i + 1}`,
    collectionKey: 'journey_milestones',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: '',
    meta: { iconType: journeyByLang.nl[i].iconType },
    i18n: {
      nl: journeyByLang.nl[i],
      en: journeyByLang.en[i] || journeyByLang.nl[i],
      fa: journeyByLang.fa[i] || journeyByLang.nl[i]
    }
  });
}

// About: Philosophy + Pillars
const philoI18n = {};
const philoByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /class=["']section philosophy-section["']/i).inner;
  philoI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || ''),
    lead: cleanText((sec.match(/<p class="section-lead"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '')
  };
  const cards = findAllBlocks(sec, 'div', /class=["']philosophy-card["']/i);
  philoByLang[lang] = cards.map(c => {
    const bgM = c.inner.match(/url\(['"]?([^'")]+)['"]?\)/i);
    return {
      number: cleanText((c.inner.match(/<span class="philosophy-card__number">([\s\S]*?)<\/span>/i) || [])[1] || ''),
      title: cleanText((c.inner.match(/<h3 class="philosophy-card__title">([\s\S]*?)<\/h3>/i) || [])[1] || ''),
      text: cleanText((c.inner.match(/<p class="philosophy-card__text">([\s\S]*?)<\/p>/i) || [])[1] || ''),
      bgUrl: bgM ? normImgUrl(bgM[1]) : '/img/studio.webp'
    };
  });
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'philosophy', 'philosophy', 'philosophy_grid', true, 4, philoI18n));
for (let i = 0; i < philoByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.philosophy_pillars.push({
    id: `col_pillar_${i + 1}`,
    collectionKey: 'philosophy_pillars',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: philoByLang.nl[i].bgUrl || '/img/studio.webp',
    meta: {},
    i18n: {
      nl: philoByLang.nl[i],
      en: philoByLang.en[i] || philoByLang.nl[i],
      fa: philoByLang.fa[i] || philoByLang.nl[i]
    }
  });
}

// About: Services Section Chrome & Summary Cards
const aboutServicesI18n = {};
const aboutServiceCardsByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /class=["']section services-section["']/i).inner;
  aboutServicesI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '')
  };
  const cards = findAllBlocks(sec, 'div', /class=["']service-card["']/i);
  aboutServiceCardsByLang[lang] = cards.map(c => {
    const imgM = c.inner.match(/<img\b[^>]*>/i);
    return {
      title: cleanText((c.inner.match(/<h3 class="service-card__title">([\s\S]*?)<\/h3>/i) || [])[1] || ''),
      excerpt: cleanText((c.inner.match(/<p class="service-card__text">([\s\S]*?)<\/p>/i) || [])[1] || ''),
      imageUrl: imgM ? normImgUrl(getAttr(imgM[0], 'src')) : '',
      imageAlt: imgM ? getAttr(imgM[0], 'alt') : ''
    };
  });
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'about_services', 'services_carousel', 'services_carousel', true, 5, aboutServicesI18n));

// About: FAQ + Collection
const faqSecI18n = {};
const faqsByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /class=["']section faq-section["']/i).inner;
  faqSecI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2 class="section-title"[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || '')
  };
  const items = findAllBlocks(sec, 'div', /class=["']faq-item["']/i);
  faqsByLang[lang] = items.map(it => ({
    question: cleanText((it.inner.match(/<button class="faq-question"[^>]*>([\s\S]*?)<\/button>/i) || [])[1] || ''),
    answerHtml: cleanRich((it.inner.match(/<div class="faq-answer__content">([\s\S]*?)<\/div>/i) || [])[1] || '')
  }));
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'faq', 'faq', 'faq_block', true, 6, faqSecI18n));
for (let i = 0; i < faqsByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.faqs.push({
    id: `col_faq_${i + 1}`,
    collectionKey: 'faqs',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: '',
    meta: {},
    i18n: {
      nl: faqsByLang.nl[i],
      en: faqsByLang.en[i] || faqsByLang.nl[i],
      fa: faqsByLang.fa[i] || faqsByLang.nl[i]
    }
  });
}

// About: Business Card
const bcardI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'section', /class=["']section business-card-section["']/i).inner;
  const frontImg = sec.match(/<div class="card-front">[\s\S]*?(<img\b[^>]*>)/i);
  const backImg = sec.match(/<div class="card-back">[\s\S]*?(<img\b[^>]*>)/i);
  const hintM = sec.match(/<p class="card-flip-hint">([\s\S]*?)<\/p>/i);
  bcardI18n[lang] = {
    frontImageUrl: frontImg ? normImgUrl(getAttr(frontImg[1], 'src')) : '/img/business-card-front.webp',
    frontImageAlt: frontImg ? getAttr(frontImg[1], 'alt') : '',
    backImageUrl: backImg ? normImgUrl(getAttr(backImg[1], 'src')) : '/img/business-card-back.webp',
    backImageAlt: backImg ? getAttr(backImg[1], 'alt') : '',
    flipHint: hintM ? cleanText(hintM[1]) : ''
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'business_card', 'business_card', 'media_flip_card', true, 7, bcardI18n));

// About: Final CTA Banner
const aboutCtaI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(aboutHtmlByLang[lang], 'div', /class=["']cta-banner["']/i).inner;
  const btnsBlk = findBlockBySelector(sec, 'div', /class=["']cta-banner__buttons["']/i);
  const ctas = btnsBlk ? [...btnsBlk.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    text: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  })) : [];
  aboutCtaI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h2 class="cta-banner__title">([\s\S]*?)<\/h2>/i) || [])[1] || ''),
    lead: cleanText((sec.match(/<p class="cta-banner__lead">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    primaryCtaText: ctas[0]?.text || '',
    primaryCtaUrl: ctas[0]?.url || 'consultation.html',
    secondaryCtaText: ctas[1]?.text || '',
    secondaryCtaUrl: ctas[1]?.url || 'service.html'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('about', 'about_cta', 'cta_band', 'cta_band', true, 8, aboutCtaI18n));

// --- SERVICE SECTIONS + SERVICES & EXCLUSIONS COLLECTIONS ---
const svcHtmlByLang = {};
for (const lang of LANGS) svcHtmlByLang[lang] = readPage(FILES.service[lang]);

// Service: Hero
const svcHeroI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(svcHtmlByLang[lang], 'section', /class=["']hero["']/i).inner;
  const imgM = sec.match(/<img\b[^>]*>/i);
  const actsBlk = findBlockBySelector(sec, 'div', /class=["']hero__actions["']/i);
  const ctas = actsBlk ? [...actsBlk.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    text: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  })) : [];
  const featBlk = findBlockBySelector(sec, 'aside', /class=["']hero__feature["']/i);
  svcHeroI18n[lang] = {
    title: cleanText((sec.match(/<h1>([\s\S]*?)<\/h1>/i) || [])[1] ? stripTags((sec.match(/<h1>([\s\S]*?)<\/h1>/i) || [])[1]) : ''),
    titleRich: stripTags((sec.match(/<h1>([\s\S]*?)<\/h1>/i) || [])[1] || ''),
    subtitle: cleanText((sec.match(/<p class="hero__sub">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    primaryCtaText: ctas[0]?.text || '',
    primaryCtaUrl: ctas[0]?.url || '#services',
    secondaryCtaText: ctas[1]?.text || '',
    secondaryCtaUrl: ctas[1]?.url || 'consultation.html',
    featureKicker: featBlk ? cleanText((featBlk.inner.match(/<span class="k">([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    featureTitle: featBlk ? cleanText((featBlk.inner.match(/<span class="t">([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    featureMeta: featBlk ? cleanText((featBlk.inner.match(/<span class="m">([\s\S]*?)<\/span>/i) || [])[1] || '') : '',
    imageUrl: imgM ? normImgUrl(getAttr(imgM[0], 'src')) : '/img/hero.webp',
    imageAlt: imgM ? getAttr(imgM[0], 'alt') : '',
    focalPoint: { x: 50, y: 50 },
    objectFit: 'cover'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('service', 'service_hero', 'service_hero', 'hero_split', true, 1, svcHeroI18n));

// Service: Overview
const svcOverviewI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(svcHtmlByLang[lang], 'section', /id=["']overview["']/i).inner;
  const h2M = sec.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  const pM = sec.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const statItems = [...sec.matchAll(/<div class=""><span class="text-brass[^>]*>([\s\S]*?)<\/span>([\s\S]*?)<\/div>/gi)];
  svcOverviewI18n[lang] = {
    title: h2M ? cleanText(h2M[1]) : '',
    description: pM ? cleanText(pM[1]) : '',
    stat1Value: statItems[0] ? cleanText(statItems[0][1]) : '07',
    stat1Label: statItems[0] ? cleanText(statItems[0][2]) : '',
    stat2Value: statItems[1] ? cleanText(statItems[1][1]) : 'NL',
    stat2Label: statItems[1] ? cleanText(statItems[1][2]) : ''
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('service', 'service_overview', 'service_overview', 'split_feature', true, 2, svcOverviewI18n));

// Service: Tiers Wrapper + 7 Services Collection
const CANONICAL_SERVICE_VALUES = [
  'Online Interior Advice',
  'Home Visit Advice',
  'Room Refresh',
  'Complete Room',
  'Whole Home',
  'Design & Shop',
  'Signature Home'
];
const formJs = fs.readFileSync(path.join(ROOT, 'js/consultation-form.js'), 'utf8');
function extractJsDescObj(varName) {
  const re = new RegExp(`const ${varName}\\s*=\\s*\\{([\\s\\S]*?)\\n  \\};`);
  const m = formJs.match(re);
  const res = {};
  if (m) {
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^\s*'([^']+)'\s*:\s*(['"])([\s\S]*)\2\s*,?\s*$/);
      if (kv) res[kv[1]] = kv[3].replace(/\\'/g, "'");
    }
  }
  return res;
}
const formDescMap = {
  nl: extractJsDescObj('NL_SERVICE_DESCRIPTIONS'),
  en: extractJsDescObj('serviceDescriptions'),
  fa: extractJsDescObj('FA_SERVICE_DESCRIPTIONS')
};

const servicesByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const svcSec = findBlockBySelector(svcHtmlByLang[lang], 'section', /id=["']services["']/i).inner;
  const articles = findAllBlocks(svcSec, 'article', null);
  servicesByLang[lang] = articles.map((art, idx) => {
    const aHtml = art.inner;
    const numberM = aHtml.match(/<span class="font-display text-4xl[^>]*>([\s\S]*?)<\/span>/i);
    const editionM = aHtml.match(/<span class="font-label-md[^>]*text-brass">([\s\S]*?)<\/span>/i);
    const titleM = aHtml.match(/<h3 class="font-headline-lg[^>]*>([\s\S]*?)<\/h3>/i);
    const taglineM = aHtml.match(/<p class="font-serif italic[^>]*>([\s\S]*?)<\/p>/i);
    const descM = aHtml.match(/<p class="font-body-lg[^>]*>([\s\S]*?)<\/p>/i);
    const imgM = aHtml.match(/<img\b[^>]*>/i);

    // Included block
    const incDiv = findBlockBySelector(aHtml, 'div', /class=["'][^"']*pt-4 flex flex-col gap-3["']/i);
    const incLabels = incDiv ? [...incDiv.inner.matchAll(/<span class="font-label-md[^>]*>([\s\S]*?)<\/span>/gi)] : [];
    const incLis = incDiv ? [...incDiv.inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m => cleanText(m[1])) : [];

    // Extra note block (notIncluded / procurementNote / financialNote)
    const noteBox = findBlockBySelector(aHtml, 'div', /class=["'][^"']*p-4 rounded-sm[^"']*["']/i);
    const noteTitleM = noteBox ? noteBox.inner.match(/<span class="font-label-md[^>]*>([\s\S]*?)<\/span>/i) : null;
    const noteLis = noteBox ? [...noteBox.inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m => cleanText(m[1])) : [];
    const notePM = noteBox ? noteBox.inner.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i) : null;

    // Figure captions (between justify-between px-1)
    const figRow = findBlockBySelector(aHtml, 'div', /class=["'][^"']*flex items-center justify-between px-1[^"']*["']/i);
    const figSpans = figRow ? [...figRow.inner.matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(m => cleanText(m[1])) : [];

    // Side highlight box (below figure)
    const boxDiv = findBlockBySelector(aHtml, 'div', /class=["'][^"']*p-5 rounded-lg[^"']*["']/i);
    const boxTitleM = boxDiv ? boxDiv.inner.match(/<span class="font-label-md[^>]*>([\s\S]*?)<\/span>/i) : null;
    const boxBodyM = boxDiv ? boxDiv.inner.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i) : null;
    const boxBadgeM = boxDiv ? boxDiv.inner.match(/<div class="pt-1[^>]*>([\s\S]*?)<\/div>/i) : null;

    // CTA link
    const ctaM = aHtml.match(/<a\b([^>]*consultation[^>]*)>([\s\S]*?)<\/a>/i);
    const canonVal = CANONICAL_SERVICE_VALUES[idx] || cleanText(titleM?.[1] || '');
    const carouselSummary = aboutServiceCardsByLang[lang]?.[idx] || {};

    return {
      canonicalValue: canonVal,
      number: numberM ? cleanText(numberM[1]) : `0${idx + 1}`,
      editionTag: editionM ? cleanText(editionM[1]) : '',
      title: titleM ? cleanText(titleM[1]) : '',
      carouselTitle: carouselSummary.title || (titleM ? cleanText(titleM[1]) : ''),
      carouselExcerpt: carouselSummary.excerpt || (taglineM ? cleanText(taglineM[1]) : ''),
      formDescription: formDescMap[lang]?.[canonVal] || (taglineM ? cleanText(taglineM[1]) : ''),
      tagline: taglineM ? cleanText(taglineM[1]) : '',
      description: descM ? cleanText(descM[1]) : '',
      includedTitle: incLabels[0] ? cleanText(incLabels[0][1]) : '',
      includedCountLabel: incLabels[1] ? cleanText(incLabels[1][1]) : '',
      includedItems: incLis,
      extraNoteTitle: noteTitleM ? cleanText(noteTitleM[1]) : '',
      extraNoteItems: noteLis,
      extraNoteBody: notePM ? cleanText(notePM[1]) : '',
      figCaption: figSpans[0] || '',
      figSub: figSpans[1] || '',
      boxTitle: boxTitleM ? cleanText(boxTitleM[1]) : '',
      boxBody: boxBodyM ? cleanText(boxBodyM[1]) : '',
      boxBadge: boxBadgeM ? cleanText(boxBadgeM[1]) : '',
      ctaText: ctaM ? cleanText(ctaM[2]) : '',
      ctaUrl: ctaM ? getAttr(ctaM[0], 'href') : 'consultation.html',
      imageUrl: imgM ? normImgUrl(getAttr(imgM[0], 'src')) : `/img/service-0${idx + 1}.webp`,
      imageAlt: imgM ? getAttr(imgM[0], 'alt') : '',
      focalPoint: { x: 50, y: 50 },
      objectFit: 'cover'
    };
  });
}

PAGE_SECTIONS_DEFAULTS.push(makeSection('service', 'service_tiers', 'services_list', 'services_list', true, 3, {
  nl: { title: '7 Ontwerpdiensten', subtitle: 'Beheer alle 7 interieurdiensten en de bijbehorende kaarten op Over Ons.' },
  en: { title: '7 Interior Design Services', subtitle: 'Manage all 7 service tiers synced across Services & About pages.' },
  fa: { title: '۷ سطح خدمات طراحی داخلی', subtitle: 'مدیریت ۷ سطح خدمات همگام در صفحات خدمات و درباره ما.' }
}));

for (let i = 0; i < servicesByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.services.push({
    id: `col_service_${i + 1}`,
    collectionKey: 'services',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: servicesByLang.nl[i].imageUrl,
    meta: { canonicalValue: CANONICAL_SERVICE_VALUES[i] },
    i18n: {
      nl: servicesByLang.nl[i],
      en: servicesByLang.en[i] || servicesByLang.nl[i],
      fa: servicesByLang.fa[i] || servicesByLang.nl[i]
    }
  });
}

// Service: Exclusions + Exclusions Collection
const svcExclusionsI18n = {};
const exclusionsByLang = { nl: [], en: [], fa: [] };
for (const lang of LANGS) {
  const html = svcHtmlByLang[lang];
  // Exclusions section immediately follows #services
  const sec = findBlockBySelector(html, 'section', /bg-surface-container-low\/70/i).inner;
  const eyM = sec.match(/<span class="font-label-md[^>]*text-brass">([\s\S]*?)<\/span>/i);
  const h2M = sec.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  const leadM = sec.match(/<p class="font-body-md[^>]*>([\s\S]*?)<\/p>/i);
  const footM = sec.match(/<p class="font-body-sm[^>]*>([\s\S]*?)<\/p>/i);
  const itemGrid = findBlockBySelector(sec, 'div', /class=["']grid grid-cols-1 md:grid-cols-2 gap-4["']/i);
  const items = itemGrid ? [...itemGrid.inner.matchAll(/<span class="font-body-sm[^>]*>([\s\S]*?)<\/span>/gi)].map(m => ({ text: cleanText(m[1]) })) : [];

  svcExclusionsI18n[lang] = {
    eyebrow: eyM ? cleanText(eyM[1]) : '',
    title: h2M ? cleanText(h2M[1]) : '',
    description: leadM ? cleanText(leadM[1]) : '',
    footnote: footM ? cleanText(footM[1]) : ''
  };
  exclusionsByLang[lang] = items;
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('service', 'service_exclusions', 'exclusions', 'exclusions_grid', true, 4, svcExclusionsI18n));
for (let i = 0; i < exclusionsByLang.nl.length; i++) {
  COLLECTIONS_DEFAULTS.exclusions.push({
    id: `col_exclusion_${i + 1}`,
    collectionKey: 'exclusions',
    displayOrder: i + 1,
    isVisible: true,
    mediaUrl: '',
    meta: {},
    i18n: {
      nl: exclusionsByLang.nl[i],
      en: exclusionsByLang.en[i] || exclusionsByLang.nl[i],
      fa: exclusionsByLang.fa[i] || exclusionsByLang.nl[i]
    }
  });
}

// Service: Bottom CTA (#consultation)
const svcCtaI18n = {};
for (const lang of LANGS) {
  const sec = findBlockBySelector(svcHtmlByLang[lang], 'section', /id=["']consultation["']/i).inner;
  const badgeM = sec.match(/<span class="">([\s\S]*?)<\/span>/i);
  const h2M = sec.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  const descM = sec.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const btns = [...sec.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    text: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  }));
  svcCtaI18n[lang] = {
    badge: badgeM ? cleanText(badgeM[1]) : '',
    title: h2M ? cleanText(h2M[1]) : '',
    description: descM ? cleanText(descM[1]) : '',
    primaryCtaText: btns[0]?.text || '',
    primaryCtaUrl: btns[0]?.url || 'mailto:klaproosinterieur@gmail.com',
    secondaryCtaText: btns[1]?.text || '',
    secondaryCtaUrl: btns[1]?.url || 'tel:+31645968633'
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('service', 'service_cta', 'cta_band', 'cta_band', true, 5, svcCtaI18n));

// --- CONSULTATION PAGE SECTION ---
const consI18n = {};
for (const lang of LANGS) {
  const html = readPage(FILES.consultation[lang]);
  const sec = findBlockBySelector(html, 'section', /class=["'][^"']*consultation-section[^"']*["']/i).inner;
  const formBlk = findBlockBySelector(sec, 'form', /id=["']consultationForm["']/i);
  const fHtml = formBlk ? formBlk.inner : '';
  const legends = [...fHtml.matchAll(/<legend class="form-fieldset__legend">([\s\S]*?)<\/legend>/gi)].map(m => cleanText(m[1]));
  const getLabel = (forId) => {
    const m = fHtml.match(new RegExp(`<label[^>]*for=["']${forId}["'][^>]*>([\\s\\S]*?)</label>`, 'i'));
    return m ? cleanText(m[1]) : '';
  };
  const getPlaceholder = (id) => {
    const m = fHtml.match(new RegExp(`<(?:input|textarea)[^>]*id=["']${id}["'][^>]*>`, 'i'));
    return m ? getAttr(m[0], 'placeholder') : '';
  };
  const getSelectOptions = (id) => {
    const blk = findBlockBySelector(fHtml, 'select', new RegExp(`id=["']${id}["']`, 'i'));
    if (!blk) return [];
    return [...blk.inner.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)].map(m => ({
      value: getAttr(m[0], 'value'),
      label: cleanText(m[2])
    }));
  };
  const succBlk = findBlockBySelector(sec, 'div', /id=["']successContainer["']/i);
  const succActs = succBlk ? [...succBlk.inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(m => ({
    text: cleanText(m[2]),
    url: getAttr(m[0], 'href')
  })) : [];

  consI18n[lang] = {
    eyebrow: cleanText((sec.match(/<span class="eyebrow"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    title: cleanText((sec.match(/<h1 class="consultation-title">([\s\S]*?)<\/h1>/i) || [])[1] || ''),
    lead: cleanText((sec.match(/<p class="consultation-lead">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    fieldset1Legend: legends[0] || '',
    fieldset2Legend: legends[1] || '',
    nameLabel: getLabel('cons-name'),
    namePlaceholder: getPlaceholder('cons-name'),
    phoneLabel: getLabel('cons-phone'),
    phonePlaceholder: getPlaceholder('cons-phone'),
    emailLabel: getLabel('cons-email'),
    emailPlaceholder: getPlaceholder('cons-email'),
    serviceLabel: getLabel('cons-service'),
    serviceOptions: getSelectOptions('cons-service'),
    contactMethodLabel: getLabel('cons-contact-method'),
    contactMethodOptions: getSelectOptions('cons-contact-method'),
    descriptionLabel: getLabel('cons-description'),
    descriptionPlaceholder: getPlaceholder('cons-description'),
    budgetLabel: getLabel('cons-budget'),
    budgetOptions: getSelectOptions('cons-budget'),
    timingLabel: getLabel('cons-timing'),
    timingOptions: getSelectOptions('cons-timing'),
    notesLabel: getLabel('cons-notes'),
    notesPlaceholder: getPlaceholder('cons-notes'),
    privacyNotice: cleanText((fHtml.match(/<p class="form-privacy-notice">([\s\S]*?)<\/p>/i) || [])[1] || ''),
    submitText: cleanText((fHtml.match(/<span class="btn-submit__text">([\s\S]*?)<\/span>/i) || [])[1] || ''),
    submitLoadingText: cleanText((fHtml.match(/<span class="btn-submit__loading"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || ''),
    successTitle: succBlk ? cleanText((succBlk.inner.match(/<h2 class="success-title">([\s\S]*?)<\/h2>/i) || [])[1] || '') : '',
    successMessage: succBlk ? cleanText((succBlk.inner.match(/<p class="success-message">([\s\S]*?)<\/p>/i) || [])[1] || '') : '',
    successBtn1Text: succActs[0]?.text || '',
    successBtn1Url: succActs[0]?.url || 'index.html',
    successBtn2Text: succActs[1]?.text || '',
    successBtn2Url: succActs[1]?.url || 'service.html'
  };

  GLOBAL_SETTINGS_DEFAULTS.forms[lang] = {
    contactGatewayCtaText: homeContactI18n[lang].gatewayCtaText,
    contactSubmitText: homeContactI18n[lang].formSubmitText,
    contactSuccessMessage: homeContactI18n[lang].formSuccessMessage,
    consultationSubmitText: consI18n[lang].submitText,
    consultationSuccessTitle: consI18n[lang].successTitle,
    consultationSuccessMessage: consI18n[lang].successMessage,
    consultationPrivacyNotice: consI18n[lang].privacyNotice
  };
}
PAGE_SECTIONS_DEFAULTS.push(makeSection('consultation', 'consultation_main', 'consultation_form', 'consultation_form', true, 1, consI18n));

const SECTION_TEMPLATES = {
  editorial_banner: {
    templateKey: 'editorial_banner',
    sectionType: 'custom_editorial',
    defaultI18n: {
      nl: { eyebrow: 'ATELIER NOTITIE', title: 'Een nieuwe redactiesectie', lead: 'Korte inleidende tekst voor deze sectie.', bodyHtml: '<p>Voeg hier uw volledige redactionele tekst toe.</p>', ctaText: 'Lees meer', ctaUrl: 'consultation.html' },
      en: { eyebrow: 'ATELIER NOTE', title: 'New editorial section', lead: 'Short introductory copy for this section.', bodyHtml: '<p>Add your full editorial copy here.</p>', ctaText: 'Learn more', ctaUrl: '/en/consultation.html' },
      fa: { eyebrow: 'یادداشت آتلیه', title: 'بخش جدید تحریریه', lead: 'متن کوتاه معرفی برای این بخش.', bodyHtml: '<p>متن کامل تحریریه خود را اینجا بنویسید.</p>', ctaText: 'بیشتر بدانید', ctaUrl: '/fa/consultation.html' }
    }
  },
  split_feature: {
    templateKey: 'split_feature',
    sectionType: 'custom_split',
    defaultI18n: {
      nl: { eyebrow: 'UITGELICHT', title: 'Architectuur & Materiaal', bodyHtml: '<p>Beschrijf een bijzonder project, samenwerking of ontwerpprincipe met beeldondersteuning.</p>', quote: '“Vorm volgt leven en licht.”', ctaText: 'Vraag advies aan', ctaUrl: 'consultation.html', imageUrl: '/img/studio.webp', imageAlt: 'Klaproos Interieur studio', focalPoint: { x: 50, y: 50 }, objectFit: 'cover' },
      en: { eyebrow: 'FEATURED', title: 'Architecture & Materiality', bodyHtml: '<p>Highlight a signature project, collaboration, or material philosophy with editorial imagery.</p>', quote: '“Form follows life and light.”', ctaText: 'Request advice', ctaUrl: '/en/consultation.html', imageUrl: '/img/studio.webp', imageAlt: 'Klaproos Interieur studio', focalPoint: { x: 50, y: 50 }, objectFit: 'cover' },
      fa: { eyebrow: 'بخش ویژه', title: 'معماری و متریال', bodyHtml: '<p>توضیحی درباره یک پروژه شاخص، همکاری یا فلسفه متریال همراه با تصویر.</p>', quote: '«فرم پیرو زندگی و نور است.»', ctaText: 'درخواست مشاوره', ctaUrl: '/fa/consultation.html', imageUrl: '/img/studio.webp', imageAlt: 'استودیو کلاپروس اینتریور', focalPoint: { x: 50, y: 50 }, objectFit: 'cover' }
    }
  },
  cta_band: {
    templateKey: 'cta_band',
    sectionType: 'custom_cta',
    defaultI18n: {
      nl: { eyebrow: 'VOLGENDE STAP', title: 'Laten we uw ruimte bespreken', lead: 'Plan een vrijblijvende kennismaking met ons atelier.', primaryCtaText: 'Consultatie aanvragen', primaryCtaUrl: 'consultation.html', secondaryCtaText: 'Bekijk diensten', secondaryCtaUrl: 'service.html' },
      en: { eyebrow: 'NEXT STEP', title: 'Let us discuss your space', lead: 'Schedule an introductory consultation with our studio.', primaryCtaText: 'Request consultation', primaryCtaUrl: '/en/consultation.html', secondaryCtaText: 'Explore services', secondaryCtaUrl: '/en/service.html' },
      fa: { eyebrow: 'گام بعدی', title: 'درباره فضای خود گفتگو کنیم', lead: 'یک جلسه مشاوره اولیه با آتلیه ما هماهنگ کنید.', primaryCtaText: 'درخواست مشاوره', primaryCtaUrl: '/fa/consultation.html', secondaryCtaText: 'مشاهده خدمات', secondaryCtaUrl: '/fa/service.html' }
    }
  },
  faq_block: {
    templateKey: 'faq_block',
    sectionType: 'custom_faq',
    defaultI18n: {
      nl: { eyebrow: 'VEELGESTELDE VRAGEN', title: 'Aanvullende vragen & antwoorden', items: [{ question: 'Hoe start een nieuw interieurtraject?', answerHtml: '<p>We starten met een kennismakingsgesprek waarin we uw wensen, planning en ruimte bespreken.</p>' }] },
      en: { eyebrow: 'QUESTIONS', title: 'Additional questions & answers', items: [{ question: 'How does a new interior project start?', answerHtml: '<p>We begin with an introductory conversation to discuss your goals, timeline, and space.</p>' }] },
      fa: { eyebrow: 'پرسش‌های متداول', title: 'پرسش‌ها و پاسخ‌های تکمیلی', items: [{ question: 'یک پروژه طراحی داخلی چگونه آغاز می‌شود؟', answerHtml: '<p>کار با یک جلسه آشنایی جهت بررسی نیازها، زمان‌بندی و فضای شما آغاز می‌شود.</p>' }] }
    }
  }
};

const output = `// AUTO-GENERATED BASELINE DEFAULTS FROM LIVE KLAPROOS INTERIEUR HTML/JS FILES
// Do not store secrets here. Used as immutable factory-reset & initial database seed.

export const SITE_CMS_SNAPSHOT_VERSION = '2026-full-cms-v1';
export const SUPPORTED_WEBSITE_LANGS = ['nl', 'en', 'fa'];
export const SUPPORTED_PAGE_KEYS = ['home', 'about', 'service', 'consultation'];

export const GLOBAL_SETTINGS_DEFAULTS = ${JSON.stringify(GLOBAL_SETTINGS_DEFAULTS, null, 2)};

export const PAGES_DEFAULTS = ${JSON.stringify(PAGES_DEFAULTS, null, 2)};

export const PAGE_SECTIONS_DEFAULTS = ${JSON.stringify(PAGE_SECTIONS_DEFAULTS, null, 2)};

export const COLLECTIONS_DEFAULTS = ${JSON.stringify(COLLECTIONS_DEFAULTS, null, 2)};

export const SECTION_TEMPLATES = ${JSON.stringify(SECTION_TEMPLATES, null, 2)};
`;

fs.writeFileSync(path.join(ROOT, 'server', 'site-cms-defaults.js'), output, 'utf8');
console.log('Generated server/site-cms-defaults.js successfully!');
console.log('Sections:', PAGE_SECTIONS_DEFAULTS.length);
for (const [k, arr] of Object.entries(COLLECTIONS_DEFAULTS)) {
  console.log(`Collection ${k}: ${arr.length} items`);
}
