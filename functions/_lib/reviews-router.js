/* Customer reviews API for Pages Functions (D1).
 * Async port of server/reviews-router.js using WebCrypto helpers. */

import { json, noStore, errorJson, getClientIp } from './http.js';
import { first, all, run, batch, recordAuditLog } from './db.js';
import { requireAdmin, requireCsrf } from './auth.js';
import { hmacSha256Base64Url, base64UrlToText, textToBase64Url, randomHex, randomIntInclusive, timingSafeTextEqual } from './crypto.js';

const ALLOWED_LANGS = new Set(['nl', 'en', 'fa']);
const ALLOWED_STATUSES = new Set(['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN']);
const CHALLENGE_TTL_MS = 15 * 60 * 1000;

// Best-effort per-isolate replay/rate tracking (Workers isolates are ephemeral).
const usedChallengeNonces = new Map();
const submitRateBuckets = new Map();

function challengeSecret(env) {
  const s = env?.SESSION_SECRET || env?.KLAPROOS_ADMIN_PASSWORD;
  return typeof s === 'string' && s.trim().length > 0 ? s : 'klaproos-review-challenge-v1';
}

function cleanStr(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, maxLen);
}

function escapeLikePattern(str) {
  return String(str || '').replace(/[\\%_]/g, '\\$&');
}

function checkSubmitRateLimit(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 6;
  const list = (submitRateBuckets.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxAttempts) {
    submitRateBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  submitRateBuckets.set(ip, list);
  if (submitRateBuckets.size > 2000) {
    for (const [k, v] of submitRateBuckets.entries()) {
      if (!v.some((ts) => now - ts < windowMs)) submitRateBuckets.delete(k);
    }
  }
  return true;
}

function pruneUsedNonces() {
  const now = Date.now();
  for (const [nonce, exp] of usedChallengeNonces.entries()) {
    if (exp <= now) usedChallengeNonces.delete(nonce);
  }
}

async function createMathChallenge(env) {
  const a = 2 + randomIntInclusive(0, 7);
  const b = 1 + randomIntInclusive(0, 8);
  const sum = a + b;
  const nonce = randomHex(10);
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  const payloadB64 = textToBase64Url(JSON.stringify({ sum, nonce, expiresAt }));
  const sig = await hmacSha256Base64Url(payloadB64, challengeSecret(env));
  return {
    token: `${payloadB64}.${sig}`,
    a,
    b,
    expiresAt: new Date(expiresAt).toISOString()
  };
}

async function verifyMathChallenge(env, token, answer) {
  pruneUsedNonces();
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, error: 'Security challenge token is missing or invalid.' };
  }
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) {
    return { ok: false, error: 'Security challenge token is malformed.' };
  }
  const expectedSig = await hmacSha256Base64Url(payloadB64, challengeSecret(env));
  if (!(await timingSafeTextEqual(sig, expectedSig))) {
    return { ok: false, error: 'Security challenge signature mismatch.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(base64UrlToText(payloadB64));
  } catch {
    return { ok: false, error: 'Security challenge token cannot be parsed.' };
  }

  if (!parsed || typeof parsed.sum !== 'number' || !parsed.nonce || !parsed.expiresAt) {
    return { ok: false, error: 'Security challenge payload is invalid.' };
  }
  if (Date.now() > Number(parsed.expiresAt)) {
    return { ok: false, error: 'Security challenge expired. Please request a new question.' };
  }
  if (usedChallengeNonces.has(parsed.nonce)) {
    return { ok: false, error: 'Security challenge has already been used. Please refresh.' };
  }

  const normalized = String(answer ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .trim();
  const numAnswer = Number(normalized);
  if (!Number.isInteger(numAnswer) || numAnswer !== parsed.sum) {
    return { ok: false, error: 'Incorrect security answer. Please try again.' };
  }

  usedChallengeNonces.set(parsed.nonce, Number(parsed.expiresAt));
  return { ok: true };
}

function mapReviewRow(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    customerCity: row.customer_city || '',
    reviewText: row.review_text,
    rating: Number(row.rating),
    language: row.language || 'nl',
    status: row.status || 'PENDING',
    isFeatured: Boolean(row.is_featured),
    isDemo: Boolean(row.is_demo),
    isVerified: Boolean(row.is_verified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at || null
  };
}

function buildPublicSummary(rows) {
  const totalCount = rows.length;
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  for (const r of rows) {
    const val = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
    counts[val] = (counts[val] || 0) + 1;
    sum += val;
  }
  const averageRating = totalCount > 0 ? Number((sum / totalCount).toFixed(2)) : 0;
  return { totalCount, averageRating, fiveStarCount: counts[5], breakdown: counts };
}

function changesOf(res) {
  return Number(res?.meta?.changes || res?.changes || 0);
}

// ─── Handlers ────────────────────────────────────────────────────────────────

async function handlePublicList(ctx) {
  const rawLang = cleanStr(String(ctx.url.searchParams.get('lang') || ''), 10).toLowerCase();
  const lang = ALLOWED_LANGS.has(rawLang) ? rawLang : null;
  const includeAll = ctx.url.searchParams.get('all') === '1' || ctx.url.searchParams.get('allLanguages') === '1';

  const allApproved = await all(
    ctx.env,
    `SELECT id, customer_name, customer_city, review_text, rating, language,
            status, is_featured, is_demo, is_verified, created_at, updated_at, published_at
     FROM reviews
     WHERE status = 'APPROVED'
     ORDER BY is_featured DESC, COALESCE(published_at, created_at) DESC, created_at DESC`
  );

  let selected = allApproved;
  if (lang && !includeAll) {
    const langRows = allApproved.filter((r) => r.language === lang);
    selected = langRows.length > 0 ? langRows : allApproved;
  }

  return noStore(json({
    success: true,
    language: lang || 'all',
    summary: buildPublicSummary(allApproved),
    reviews: selected.map(mapReviewRow)
  }));
}

async function handleChallenge(ctx) {
  const ch = await createMathChallenge(ctx.env);
  return noStore(json({
    success: true,
    challengeToken: ch.token,
    a: ch.a,
    b: ch.b,
    question: `${ch.a} + ${ch.b} = ?`,
    expiresAt: ch.expiresAt,
    turnstileSiteKey: ctx.env.TURNSTILE_SITE_KEY || ''
  }));
}

async function handleSubmit(ctx) {
  const ip = getClientIp(ctx.request);
  const body = ctx.body || {};

  if (body.website || body._gotcha) {
    return noStore(errorJson('Invalid submission.', 400));
  }

  if (!checkSubmitRateLimit(ip)) {
    return noStore(errorJson('Too many review submissions. Please wait a few minutes before trying again.', 429));
  }

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return noStore(errorJson('Please select a star rating between 1 and 5.', 400));
  }

  const reviewText = cleanStr(body.reviewText, 2000);
  if (reviewText.length < 10) {
    return noStore(errorJson('Review text must be at least 10 characters long.', 400));
  }

  const customerName = cleanStr(body.customerName, 100);
  if (customerName.length < 2) {
    return noStore(errorJson('Please enter your name (at least 2 characters).', 400));
  }

  const customerCity = cleanStr(body.customerCity || '', 100);
  const rawLang = typeof body.language === 'string' ? body.language.trim().toLowerCase() : 'nl';
  const language = ALLOWED_LANGS.has(rawLang) ? rawLang : 'nl';

  const turnstileSecret = ctx.env.TURNSTILE_SECRET_KEY;
  if (turnstileSecret && body.turnstileToken && body.turnstileToken !== 'dev-token') {
    try {
      const tfResp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: turnstileSecret, response: body.turnstileToken, remoteip: ip })
      });
      const tfData = await tfResp.json();
      if (!tfData.success) {
        return noStore(errorJson('CAPTCHA verification failed. Please retry.', 400));
      }
    } catch {
      return noStore(errorJson('Unable to verify CAPTCHA at this moment.', 502));
    }
  } else {
    const challengeCheck = await verifyMathChallenge(ctx.env, body.challengeToken, body.challengeAnswer);
    if (!challengeCheck.ok) {
      return noStore(errorJson(challengeCheck.error, 400));
    }
  }

  const id = `rev-${randomHex(6)}`;
  const now = new Date().toISOString();

  await run(
    ctx.env,
    `INSERT INTO reviews (
       id, customer_name, customer_city, review_text, rating, language,
       status, is_featured, is_demo, is_verified, submitter_ip, created_at, updated_at, published_at
     ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 0, 0, 0, ?, ?, ?, NULL)`,
    id, customerName, customerCity, reviewText, rating, language, ip, now, now
  );

  const created = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', id);
  return noStore(json({ success: true, review: mapReviewRow(created) }, { status: 201 }));
}

async function handleAdminStats(ctx) {
  const agg = await first(
    ctx.env,
    `SELECT
       COUNT(*) AS total,
       SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) AS published,
       SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected,
       SUM(CASE WHEN status = 'HIDDEN' THEN 1 ELSE 0 END) AS hidden,
       SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS demoCount,
       SUM(CASE WHEN status = 'APPROVED' AND rating = 5 THEN 1 ELSE 0 END) AS fiveStarTotal,
       AVG(CASE WHEN status = 'APPROVED' THEN rating ELSE NULL END) AS averageRating
     FROM reviews`
  );

  const recent = await all(ctx.env, 'SELECT * FROM reviews ORDER BY created_at DESC LIMIT 6');

  return noStore(json({
    success: true,
    stats: {
      total: Number(agg?.total || 0),
      published: Number(agg?.published || 0),
      pending: Number(agg?.pending || 0),
      rejected: Number(agg?.rejected || 0),
      hidden: Number(agg?.hidden || 0),
      demoCount: Number(agg?.demoCount || 0),
      fiveStarTotal: Number(agg?.fiveStarTotal || 0),
      averageRating: agg?.averageRating ? Number(Number(agg.averageRating).toFixed(2)) : 0
    },
    recentSubmissions: recent.map(mapReviewRow)
  }));
}

async function handleAdminList(ctx) {
  const where = [];
  const params = [];

  const q = cleanStr(String(ctx.url.searchParams.get('q') || ''), 120);
  if (q) {
    const like = `%${escapeLikePattern(q)}%`;
    where.push("(customer_name LIKE ? ESCAPE '\\' OR customer_city LIKE ? ESCAPE '\\' OR review_text LIKE ? ESCAPE '\\')");
    params.push(like, like, like);
  }

  const rating = Number(ctx.url.searchParams.get('rating'));
  if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
    where.push('rating = ?');
    params.push(rating);
  }

  const lang = cleanStr(String(ctx.url.searchParams.get('language') || ''), 10).toLowerCase();
  if (ALLOWED_LANGS.has(lang)) {
    where.push('language = ?');
    params.push(lang);
  }

  const status = cleanStr(String(ctx.url.searchParams.get('status') || ''), 20).toUpperCase();
  if (ALLOWED_STATUSES.has(status)) {
    where.push('status = ?');
    params.push(status);
  }

  const isDemo = String(ctx.url.searchParams.get('isDemo') || '');
  if (isDemo === '0' || isDemo === '1') {
    where.push('is_demo = ?');
    params.push(Number(isDemo));
  }

  const dateFrom = cleanStr(String(ctx.url.searchParams.get('dateFrom') || ''), 20);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    where.push('substr(created_at, 1, 10) >= ?');
    params.push(dateFrom);
  }

  const dateTo = cleanStr(String(ctx.url.searchParams.get('dateTo') || ''), 20);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    where.push('substr(created_at, 1, 10) <= ?');
    params.push(dateTo);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const sortMap = {
    newest: 'created_at DESC',
    oldest: 'created_at ASC',
    highest: 'rating DESC, created_at DESC',
    lowest: 'rating ASC, created_at DESC'
  };
  const orderBy = sortMap[String(ctx.url.searchParams.get('sort') || 'newest')] || sortMap.newest;

  const limit = Math.min(100, Math.max(1, Number(ctx.url.searchParams.get('limit')) || 12));
  const totalRow = await first(ctx.env, `SELECT COUNT(*) AS cnt FROM reviews ${whereSql}`, ...params);
  const total = Number(totalRow?.cnt || 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, Number(ctx.url.searchParams.get('page')) || 1));
  const offset = (page - 1) * limit;

  const rows = await all(
    ctx.env,
    `SELECT * FROM reviews ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    ...params, limit, offset
  );

  return noStore(json({
    success: true,
    reviews: rows.map(mapReviewRow),
    pagination: { page, limit, total, totalPages }
  }));
}

async function handleAdminGet(ctx, match) {
  const row = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', decodeURIComponent(match[1]));
  if (!row) return errorJson('Review not found.', 404);
  return noStore(json({ success: true, review: mapReviewRow(row) }));
}

async function handleAdminPatch(ctx, match) {
  const id = decodeURIComponent(match[1]);
  const existing = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', id);
  if (!existing) return errorJson('Review not found.', 404);

  const body = ctx.body || {};
  const customerName = body.customerName !== undefined ? cleanStr(body.customerName, 100) : existing.customer_name;
  const customerCity = body.customerCity !== undefined ? cleanStr(body.customerCity, 100) : existing.customer_city;
  const reviewText = body.reviewText !== undefined ? cleanStr(body.reviewText, 2000) : existing.review_text;
  const rating = body.rating !== undefined ? Number(body.rating) : Number(existing.rating);
  const language = body.language !== undefined && ALLOWED_LANGS.has(String(body.language).toLowerCase())
    ? String(body.language).toLowerCase()
    : existing.language;
  const status = body.status !== undefined && ALLOWED_STATUSES.has(String(body.status).toUpperCase())
    ? String(body.status).toUpperCase()
    : existing.status;
  const isFeatured = body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : existing.is_featured;
  const isVerified = body.isVerified !== undefined ? (body.isVerified ? 1 : 0) : existing.is_verified;

  if (customerName.length < 2) return errorJson('Customer name must be at least 2 characters.', 400);
  if (reviewText.length < 5) return errorJson('Review text must be at least 5 characters.', 400);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return errorJson('Rating must be between 1 and 5.', 400);
  }

  const now = new Date().toISOString();
  const publishedAt = status === 'APPROVED' ? (existing.published_at || now) : existing.published_at;

  await run(
    ctx.env,
    `UPDATE reviews
     SET customer_name = ?, customer_city = ?, review_text = ?, rating = ?, language = ?,
         status = ?, is_featured = ?, is_verified = ?, updated_at = ?, published_at = ?
     WHERE id = ?`,
    customerName, customerCity, reviewText, rating, language, status, isFeatured, isVerified, now, publishedAt, existing.id
  );

  await recordAuditLog(ctx.env, {
    actor: ctx.adminUser?.username || 'admin',
    action: 'review_update',
    entityType: 'review',
    entityId: existing.id,
    details: { status, rating, isFeatured: Boolean(isFeatured) },
    ipAddress: getClientIp(ctx.request)
  });

  const updated = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', existing.id);
  return noStore(json({ success: true, review: mapReviewRow(updated) }));
}

function makeStatusHandler(targetStatus, auditAction) {
  return async (ctx, match) => {
    const id = decodeURIComponent(match[1]);
    const existing = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', id);
    if (!existing) return errorJson('Review not found.', 404);

    const now = new Date().toISOString();
    const publishedAt = targetStatus === 'APPROVED' ? (existing.published_at || now) : existing.published_at;

    await run(
      ctx.env,
      'UPDATE reviews SET status = ?, updated_at = ?, published_at = ? WHERE id = ?',
      targetStatus, now, publishedAt, existing.id
    );

    await recordAuditLog(ctx.env, {
      actor: ctx.adminUser?.username || 'admin',
      action: auditAction,
      entityType: 'review',
      entityId: existing.id,
      details: { previousStatus: existing.status, newStatus: targetStatus },
      ipAddress: getClientIp(ctx.request)
    });

    const updated = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', existing.id);
    return noStore(json({ success: true, review: mapReviewRow(updated) }));
  };
}

async function handleAdminFeature(ctx, match) {
  const id = decodeURIComponent(match[1]);
  const existing = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', id);
  if (!existing) return errorJson('Review not found.', 404);

  const body = ctx.body || {};
  const nextFeatured = body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : (existing.is_featured ? 0 : 1);
  const now = new Date().toISOString();

  await run(ctx.env, 'UPDATE reviews SET is_featured = ?, updated_at = ? WHERE id = ?', nextFeatured, now, existing.id);
  await recordAuditLog(ctx.env, {
    actor: ctx.adminUser?.username || 'admin',
    action: 'review_feature',
    entityType: 'review',
    entityId: existing.id,
    details: { isFeatured: Boolean(nextFeatured) },
    ipAddress: getClientIp(ctx.request)
  });

  const updated = await first(ctx.env, 'SELECT * FROM reviews WHERE id = ?', existing.id);
  return noStore(json({ success: true, review: mapReviewRow(updated) }));
}

async function handleAdminBulk(ctx) {
  const body = ctx.body || {};
  const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === 'string').slice(0, 100) : [];
  const action = cleanStr(String(body.action || ''), 24).toLowerCase();
  const allowedActions = new Set(['approve', 'reject', 'hide', 'feature', 'unfeature', 'delete']);
  if (!ids.length || !allowedActions.has(action)) {
    return errorJson('Valid review IDs and bulk action are required.', 400);
  }

  const now = new Date().toISOString();
  const statements = [];
  for (const id of ids) {
    if (action === 'delete') {
      statements.push({ sql: 'DELETE FROM reviews WHERE id = ?', binds: [id] });
    } else if (action === 'approve') {
      statements.push({ sql: "UPDATE reviews SET status = 'APPROVED', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?", binds: [now, now, id] });
    } else if (action === 'reject') {
      statements.push({ sql: "UPDATE reviews SET status = 'REJECTED', updated_at = ? WHERE id = ?", binds: [now, id] });
    } else if (action === 'hide') {
      statements.push({ sql: "UPDATE reviews SET status = 'HIDDEN', updated_at = ? WHERE id = ?", binds: [now, id] });
    } else if (action === 'feature') {
      statements.push({ sql: 'UPDATE reviews SET is_featured = 1, updated_at = ? WHERE id = ?', binds: [now, id] });
    } else if (action === 'unfeature') {
      statements.push({ sql: 'UPDATE reviews SET is_featured = 0, updated_at = ? WHERE id = ?', binds: [now, id] });
    }
  }

  const results = await batch(ctx.env, statements);
  const affected = results.reduce((sum, r) => sum + changesOf(r), 0);

  await recordAuditLog(ctx.env, {
    actor: ctx.adminUser?.username || 'admin',
    action: `review_bulk_${action}`,
    entityType: 'review',
    entityId: `${affected}-items`,
    details: { count: affected, action },
    ipAddress: getClientIp(ctx.request)
  });

  return json({ success: true, affected });
}

async function handleAdminDelete(ctx, match) {
  const id = decodeURIComponent(match[1]);
  const existing = await first(ctx.env, 'SELECT id, customer_name FROM reviews WHERE id = ?', id);
  if (!existing) return errorJson('Review not found.', 404);

  await run(ctx.env, 'DELETE FROM reviews WHERE id = ?', existing.id);
  await recordAuditLog(ctx.env, {
    actor: ctx.adminUser?.username || 'admin',
    action: 'review_delete',
    entityType: 'review',
    entityId: existing.id,
    details: { customerName: existing.customer_name },
    ipAddress: getClientIp(ctx.request)
  });

  return json({ success: true, deletedId: existing.id });
}

// ─── Route table ───────────────────────────────────────────────────────────

const ROUTES = [
  { method: 'GET', re: /^\/api\/reviews$/, handler: handlePublicList },
  { method: 'GET', re: /^\/api\/reviews\/public$/, handler: handlePublicList },
  { method: 'GET', re: /^\/api\/reviews\/challenge$/, handler: handleChallenge },
  { method: 'POST', re: /^\/api\/reviews$/, handler: handleSubmit },

  { method: 'GET', re: /^\/api\/admin\/reviews\/stats$/, admin: true, handler: handleAdminStats },
  { method: 'POST', re: /^\/api\/admin\/reviews\/bulk$/, admin: true, csrf: true, handler: handleAdminBulk },
  { method: 'GET', re: /^\/api\/admin\/reviews$/, admin: true, handler: handleAdminList },
  { method: 'GET', re: /^\/api\/admin\/reviews\/([^/]+)$/, admin: true, handler: handleAdminGet },
  { method: 'PATCH', re: /^\/api\/admin\/reviews\/([^/]+)$/, admin: true, csrf: true, handler: handleAdminPatch },
  { method: 'POST', re: /^\/api\/admin\/reviews\/([^/]+)\/approve$/, admin: true, csrf: true, handler: makeStatusHandler('APPROVED', 'review_approve') },
  { method: 'POST', re: /^\/api\/admin\/reviews\/([^/]+)\/reject$/, admin: true, csrf: true, handler: makeStatusHandler('REJECTED', 'review_reject') },
  { method: 'POST', re: /^\/api\/admin\/reviews\/([^/]+)\/hide$/, admin: true, csrf: true, handler: makeStatusHandler('HIDDEN', 'review_hide') },
  { method: 'POST', re: /^\/api\/admin\/reviews\/([^/]+)\/feature$/, admin: true, csrf: true, handler: handleAdminFeature },
  { method: 'DELETE', re: /^\/api\/admin\/reviews\/([^/]+)$/, admin: true, csrf: true, handler: handleAdminDelete }
];

/** Handle any reviews route. Returns a Response, or null if no route matches. */
export async function handleReviews(ctx) {
  for (const route of ROUTES) {
    if (route.method !== ctx.method) continue;
    const match = route.re.exec(ctx.path);
    if (!match) continue;

    if (route.admin) {
      const auth = await requireAdmin(ctx);
      if (auth instanceof Response) return auth;
      if (route.csrf) {
        const csrfErr = await requireCsrf(ctx);
        if (csrfErr) return csrfErr;
      }
    }

    try {
      return await route.handler(ctx, match);
    } catch (err) {
      return errorJson('Internal reviews error.', 500, { detail: String(err?.message || err) });
    }
  }
  return null;
}
