/* ==========================================================================
   KLAPROOS INTERIEUR — Full Website CMS Sanitization & Normalization Helpers
   Server-side allowlist HTML sanitization, safe URL checks, and i18n merging.
   ========================================================================== */

export const WEBSITE_LANGS = ['nl', 'en', 'fa'];
export const ALLOWED_OBJECT_FITS = new Set(['cover', 'contain', 'fill', 'scale-down']);

export function cleanPlain(val, maxLen = 600) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMediaUrl(url, fallback = '') {
  const s = cleanPlain(url, 600);
  if (!s) return fallback;
  if (s.includes('..') || s.includes('\\')) return fallback;
  if (/^(javascript|data|vbscript|file):/i.test(s)) return fallback;
  if (s.startsWith('/api/media/') || s.startsWith('/img/') || s.startsWith('img/')) {
    return s.startsWith('img/') ? '/' + s : s;
  }
  if (/^https:\/\//i.test(s)) {
    return s;
  }
  return fallback;
}

export function sanitizeNavUrl(url, fallback = 'consultation.html') {
  const s = cleanPlain(url, 400);
  if (!s) return fallback;
  if (/^(javascript|data|vbscript|file):/i.test(s)) return fallback;
  if (s.startsWith('//') || s.includes('..')) return fallback;
  if (
    s.startsWith('#') ||
    s.startsWith('/') ||
    /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(s) ||
    /^tel:[\d+\-\s()]{5,25}$/i.test(s) ||
    /^https?:\/\//i.test(s) ||
    /^[a-z0-9_.-]+\.html([?#].*)?$/i.test(s)
  ) {
    return s;
  }
  return fallback;
}

/**
 * Strict server-side HTML sanitizer:
 * - Drops <script>, <iframe>, <object>, <embed>, <style>, <svg>, <form>, <input> and their bodies where dangerous
 * - Keeps safe structural typography tags: p, br, strong, b, em, i, u, h3, h4, ul, ol, li, blockquote, a, span
 * - Strips event handlers (on*) and inline style expressions
 * - Validates <a href="..."> and preserves safe dir="ltr"|"rtl"
 */
export function sanitizeRichHtml(html, maxLen = 12000) {
  if (typeof html !== 'string') return '';
  let out = html
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLen * 2);

  // Remove dangerous elements completely (including contents)
  out = out.replace(/<\s*(script|style|iframe|object|embed|svg|math|noscript|template|form)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, '');
  out = out.replace(/<\s*(script|style|iframe|object|embed|svg|input|button|meta|link|base)[^>]*\/?>/gi, '');

  const ALLOWED_TAGS = new Set([
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'span'
  ]);

  out = out.replace(/<\/?([a-z0-9-]+)([^>]*)>/gi, (match, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }
    const isClosing = match.startsWith('</');
    if (isClosing) {
      return tag === 'br' ? '' : `</${tag}>`;
    }
    if (tag === 'br') {
      return '<br>';
    }

    const attrs = [];
    // Extract safe dir attribute
    const dirMatch = rawAttrs.match(/\bdir\s*=\s*(?:"(ltr|rtl|auto)"|'(ltr|rtl|auto)'|(ltr|rtl|auto))/i);
    if (dirMatch) {
      const dirVal = (dirMatch[1] || dirMatch[2] || dirMatch[3] || '').toLowerCase();
      if (dirVal === 'ltr' || dirVal === 'rtl') {
        attrs.push(`dir="${dirVal}"`);
      }
    }

    if (tag === 'a') {
      const hrefMatch = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rawHref = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '') : '';
      const safeHref = sanitizeNavUrl(rawHref, '#');
      attrs.push(`href="${safeHref.replace(/"/g, '&quot;')}"`);
      if (/^https?:\/\//i.test(safeHref)) {
        attrs.push('target="_blank"', 'rel="noopener noreferrer"');
      }
    }

    return attrs.length > 0 ? `<${tag} ${attrs.join(' ')}>` : `<${tag}>`;
  });

  return out.trim().slice(0, maxLen);
}

export function normalizeFocalPoint(fp) {
  const src = fp && typeof fp === 'object' ? fp : {};
  const x = Number.isFinite(Number(src.x)) ? Math.max(0, Math.min(100, Math.round(Number(src.x)))) : 50;
  const y = Number.isFinite(Number(src.y)) ? Math.max(0, Math.min(100, Math.round(Number(src.y)))) : 50;
  return { x, y };
}

export function normalizeObjectFit(fit) {
  const s = String(fit || 'cover').toLowerCase();
  return ALLOWED_OBJECT_FITS.has(s) ? s : 'cover';
}

export function sanitizeFieldValue(key, val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (Array.isArray(val)) {
    return val.slice(0, 60).map((item) => cleanPlain(String(item || ''), 300));
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      const cleanKey = cleanPlain(k, 80);
      if (cleanKey) out[cleanKey] = sanitizeFieldValue(cleanKey, v);
    }
    return out;
  }
  const lower = String(key || '').toLowerCase();
  if (lower.includes('bodyhtml') || lower.endsWith('html')) {
    return sanitizeRichHtml(String(val), 12000);
  }
  if (lower.includes('imageurl') || lower.includes('logourl') || lower.includes('faviconurl')) {
    return sanitizeMediaUrl(String(val), '');
  }
  if (lower.includes('url') || lower.includes('href')) {
    return sanitizeNavUrl(String(val), '');
  }
  const maxLen = lower.includes('desc') || lower.includes('summary') || lower.includes('answer') || lower.includes('lead') || lower.includes('quote')
    ? 2500
    : 500;
  return cleanPlain(String(val), maxLen);
}

/**
 * Merges incoming structured CMS content into existing content WITHOUT
 * clobbering untouched languages!
 */
export function mergeStructuredContent(existingObj, incomingObj) {
  const base = existingObj && typeof existingObj === 'object' ? JSON.parse(JSON.stringify(existingObj)) : {};
  const inc = incomingObj && typeof incomingObj === 'object' ? incomingObj : {};

  for (const [k, v] of Object.entries(inc)) {
    if (k === 'i18n' && v && typeof v === 'object') {
      if (!base.i18n || typeof base.i18n !== 'object') base.i18n = {};
      for (const lang of WEBSITE_LANGS) {
        if (v[lang] && typeof v[lang] === 'object') {
          const prevLang = base.i18n[lang] && typeof base.i18n[lang] === 'object' ? base.i18n[lang] : {};
          const nextLang = { ...prevLang };
          for (const [fk, fv] of Object.entries(v[lang])) {
            nextLang[fk] = sanitizeFieldValue(fk, fv);
          }
          base.i18n[lang] = nextLang;
        }
      }
      continue;
    }

    if (k === 'focalPoint' || k === 'focal_point') {
      base.focalPoint = normalizeFocalPoint(v);
      continue;
    }

    if (k === 'objectFit' || k === 'object_fit') {
      base.objectFit = normalizeObjectFit(v);
      continue;
    }

    base[k] = sanitizeFieldValue(k, v);
  }

  return base;
}

export function sanitizeSeoMap(existingSeo, incomingSeo) {
  const base = existingSeo && typeof existingSeo === 'object' ? JSON.parse(JSON.stringify(existingSeo)) : {};
  const inc = incomingSeo && typeof incomingSeo === 'object' ? incomingSeo : {};

  for (const lang of WEBSITE_LANGS) {
    if (!base[lang]) base[lang] = {};
    if (inc[lang] && typeof inc[lang] === 'object') {
      const s = inc[lang];
      base[lang] = {
        title: s.title !== undefined ? cleanPlain(s.title, 180) : (base[lang].title || ''),
        description: s.description !== undefined ? cleanPlain(s.description, 400) : (base[lang].description || ''),
        ogTitle: s.ogTitle !== undefined ? cleanPlain(s.ogTitle, 180) : (base[lang].ogTitle || ''),
        ogDescription: s.ogDescription !== undefined ? cleanPlain(s.ogDescription, 400) : (base[lang].ogDescription || ''),
        ogImageUrl: s.ogImageUrl !== undefined ? sanitizeMediaUrl(s.ogImageUrl, '') : (base[lang].ogImageUrl || ''),
        canonicalUrl: s.canonicalUrl !== undefined ? sanitizeNavUrl(s.canonicalUrl, '') : (base[lang].canonicalUrl || '')
      };
    }
  }
  return base;
}

export function computeLangCompleteness(i18nMap) {
  const map = i18nMap && typeof i18nMap === 'object' ? i18nMap : {};
  const status = {};
  for (const lang of WEBSITE_LANGS) {
    const obj = map[lang];
    if (!obj || typeof obj !== 'object') {
      status[lang] = 'missing';
      continue;
    }
    const vals = Object.values(obj).filter((v) => typeof v === 'string');
    if (vals.length === 0) {
      status[lang] = 'missing';
      continue;
    }
    const filled = vals.filter((v) => v.trim().length > 0).length;
    if (filled === 0) status[lang] = 'missing';
    else if (filled < vals.length) status[lang] = 'partial';
    else status[lang] = 'complete';
  }
  return status;
}

export function parseJsonSafe(str, fallback) {
  if (!str || typeof str !== 'string') return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}
