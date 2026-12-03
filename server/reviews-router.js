import crypto from 'node:crypto';
import express from 'express';
import { getDb, recordAuditLog, withTransaction } from './db.js';
import { requireAdmin, requireCsrf } from './auth.js';

const ALLOWED_LANGS = new Set(['nl', 'en', 'fa']);
const ALLOWED_STATUSES = new Set(['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN']);
const CHALLENGE_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const CHALLENGE_TTL_MS = 15 * 60 * 1000;
const usedChallengeNonces = new Map();
const submitRateBuckets = new Map();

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

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (fwd || req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 80);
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

function createMathChallenge() {
  const a = 2 + crypto.randomInt(8);
  const b = 1 + crypto.randomInt(9);
  const sum = a + b;
  const nonce = crypto.randomBytes(10).toString('hex');
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  const payloadB64 = Buffer.from(JSON.stringify({ sum, nonce, expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', CHALLENGE_SECRET).update(payloadB64).digest('base64url');
  return {
    token: `${payloadB64}.${sig}`,
    a,
    b,
    expiresAt: new Date(expiresAt).toISOString()
  };
}

function verifyMathChallenge(token, answer) {
  pruneUsedNonces();
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, error: 'Security challenge token is missing or invalid.' };
  }
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) {
    return { ok: false, error: 'Security challenge token is malformed.' };
  }
  const expectedSig = crypto.createHmac('sha256', CHALLENGE_SECRET).update(payloadB64).digest('base64url');
  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { ok: false, error: 'Security challenge signature mismatch.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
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
  return {
    totalCount,
    averageRating,
    fiveStarCount: counts[5],
    breakdown: counts
  };
}

export function createReviewsRouter() {
  const router = express.Router();

  // =========================================================================
  // PUBLIC ENDPOINTS
  // =========================================================================
  function handlePublicList(req, res) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const db = getDb();
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : '';
    const lang = ALLOWED_LANGS.has(rawLang) ? rawLang : null;
    const includeAll = req.query.all === '1' || req.query.allLanguages === '1';

    const allApproved = db.prepare(`
      SELECT id, customer_name, customer_city, review_text, rating, language,
             status, is_featured, is_demo, is_verified, created_at, updated_at, published_at
      FROM reviews
      WHERE status = 'APPROVED'
      ORDER BY is_featured DESC, COALESCE(published_at, created_at) DESC, created_at DESC
    `).all();

    let selected = allApproved;
    if (lang && !includeAll) {
      const langRows = allApproved.filter((r) => r.language === lang);
      selected = langRows.length > 0 ? langRows : allApproved;
    }

    const mapped = selected.map(mapReviewRow);
    const summary = buildPublicSummary(allApproved);

    return res.json({
      success: true,
      language: lang || 'all',
      summary,
      reviews: mapped
    });
  }

  router.get('/api/reviews', handlePublicList);
  router.get('/api/reviews/public', handlePublicList);

  router.get('/api/reviews/challenge', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ch = createMathChallenge();
    return res.json({
      success: true,
      challengeToken: ch.token,
      a: ch.a,
      b: ch.b,
      question: `${ch.a} + ${ch.b} = ?`,
      expiresAt: ch.expiresAt,
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || ''
    });
  });

  router.post('/api/reviews', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const body = req.body || {};

    // Silent or explicit honeypot rejection
    if (body.website || body._gotcha) {
      return res.status(400).json({ success: false, error: 'Invalid submission.' });
    }

    if (!checkSubmitRateLimit(ip)) {
      return res.status(429).json({
        success: false,
        error: 'Too many review submissions. Please wait a few minutes before trying again.'
      });
    }

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, error: 'Please select a star rating between 1 and 5.' });
    }

    const reviewText = cleanStr(body.reviewText, 2000);
    if (reviewText.length < 10) {
      return res.status(400).json({ success: false, error: 'Review text must be at least 10 characters long.' });
    }

    const customerName = cleanStr(body.customerName, 100);
    if (customerName.length < 2) {
      return res.status(400).json({ success: false, error: 'Please enter your name (at least 2 characters).' });
    }

    const customerCity = cleanStr(body.customerCity || '', 100);
    const rawLang = typeof body.language === 'string' ? body.language.trim().toLowerCase() : 'nl';
    const language = ALLOWED_LANGS.has(rawLang) ? rawLang : 'nl';

    // Verify Cloudflare Turnstile when configured & token submitted; otherwise verify math challenge
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
    if (turnstileSecret && body.turnstileToken && body.turnstileToken !== 'dev-token') {
      try {
        const tfResp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ secret: turnstileSecret, response: body.turnstileToken, remoteip: ip })
        });
        const tfData = await tfResp.json();
        if (!tfData.success) {
          return res.status(400).json({ success: false, error: 'CAPTCHA verification failed. Please retry.' });
        }
      } catch {
        return res.status(502).json({ success: false, error: 'Unable to verify CAPTCHA at this moment.' });
      }
    } else {
      const challengeCheck = verifyMathChallenge(body.challengeToken, body.challengeAnswer);
      if (!challengeCheck.ok) {
        return res.status(400).json({ success: false, error: challengeCheck.error });
      }
    }

    const db = getDb();
    const id = `rev-${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO reviews (
        id, customer_name, customer_city, review_text, rating, language,
        status, is_featured, is_demo, is_verified, submitter_ip, created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 0, 0, 0, ?, ?, ?, NULL)
    `).run(id, customerName, customerCity, reviewText, rating, language, ip, now, now);

    const created = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
    return res.status(201).json({
      success: true,
      review: mapReviewRow(created)
    });
  });

  // =========================================================================
  // ADMIN ENDPOINTS (All protected by requireAdmin + CSRF on mutations)
  // =========================================================================
  router.get('/api/admin/reviews/stats', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const agg = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN status = 'HIDDEN' THEN 1 ELSE 0 END) AS hidden,
        SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS demoCount,
        SUM(CASE WHEN status = 'APPROVED' AND rating = 5 THEN 1 ELSE 0 END) AS fiveStarTotal,
        AVG(CASE WHEN status = 'APPROVED' THEN rating ELSE NULL END) AS averageRating
      FROM reviews
    `).get();

    const recentSubmissions = db.prepare(`
      SELECT * FROM reviews ORDER BY created_at DESC LIMIT 6
    `).all().map(mapReviewRow);

    return res.json({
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
      recentSubmissions
    });
  });

  router.get('/api/admin/reviews', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();

    const where = [];
    const params = [];

    const q = cleanStr(String(req.query.q || ''), 120);
    if (q) {
      const like = `%${escapeLikePattern(q)}%`;
      where.push("(customer_name LIKE ? ESCAPE '\\' OR customer_city LIKE ? ESCAPE '\\' OR review_text LIKE ? ESCAPE '\\')");
      params.push(like, like, like);
    }

    const rating = Number(req.query.rating);
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
      where.push('rating = ?');
      params.push(rating);
    }

    const lang = cleanStr(String(req.query.language || ''), 10).toLowerCase();
    if (ALLOWED_LANGS.has(lang)) {
      where.push('language = ?');
      params.push(lang);
    }

    const status = cleanStr(String(req.query.status || ''), 20).toUpperCase();
    if (ALLOWED_STATUSES.has(status)) {
      where.push('status = ?');
      params.push(status);
    }

    const isDemo = String(req.query.isDemo || '');
    if (isDemo === '0' || isDemo === '1') {
      where.push('is_demo = ?');
      params.push(Number(isDemo));
    }

    const dateFrom = cleanStr(String(req.query.dateFrom || ''), 20);
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      where.push('substr(created_at, 1, 10) >= ?');
      params.push(dateFrom);
    }

    const dateTo = cleanStr(String(req.query.dateTo || ''), 20);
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
    const orderBy = sortMap[String(req.query.sort || 'newest')] || sortMap.newest;

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));
    const total = Number(db.prepare(`SELECT COUNT(*) AS cnt FROM reviews ${whereSql}`).get(...params)?.cnt || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(totalPages, Math.max(1, Number(req.query.page) || 1));
    const offset = (page - 1) * limit;

    const rows = db.prepare(`
      SELECT * FROM reviews ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    return res.json({
      success: true,
      reviews: rows.map(mapReviewRow),
      pagination: { page, limit, total, totalPages }
    });
  });

  router.get('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ success: false, error: 'Review not found.' });
    return res.json({ success: true, review: mapReviewRow(row) });
  });

  router.patch('/api/admin/reviews/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Review not found.' });

    const body = req.body || {};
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

    if (customerName.length < 2) return res.status(400).json({ success: false, error: 'Customer name must be at least 2 characters.' });
    if (reviewText.length < 5) return res.status(400).json({ success: false, error: 'Review text must be at least 5 characters.' });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, error: 'Rating must be between 1 and 5.' });
    }

    const now = new Date().toISOString();
    const publishedAt = status === 'APPROVED' ? (existing.published_at || now) : existing.published_at;

    db.prepare(`
      UPDATE reviews
      SET customer_name = ?, customer_city = ?, review_text = ?, rating = ?, language = ?,
          status = ?, is_featured = ?, is_verified = ?, updated_at = ?, published_at = ?
      WHERE id = ?
    `).run(customerName, customerCity, reviewText, rating, language, status, isFeatured, isVerified, now, publishedAt, existing.id);

    recordAuditLog({
      actor: req.adminUser?.username || 'admin',
      action: 'review_update',
      entityType: 'review',
      entityId: existing.id,
      details: { status, rating, isFeatured: Boolean(isFeatured) },
      ipAddress: getClientIp(req)
    });

    const updated = db.prepare('SELECT * FROM reviews WHERE id = ?').get(existing.id);
    return res.json({ success: true, review: mapReviewRow(updated) });
  });

  function makeStatusHandler(targetStatus, auditAction) {
    return (req, res) => {
      const db = getDb();
      const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.id);
      if (!existing) return res.status(404).json({ success: false, error: 'Review not found.' });

      const now = new Date().toISOString();
      const publishedAt = targetStatus === 'APPROVED' ? (existing.published_at || now) : existing.published_at;

      db.prepare(`
        UPDATE reviews SET status = ?, updated_at = ?, published_at = ? WHERE id = ?
      `).run(targetStatus, now, publishedAt, existing.id);

      recordAuditLog({
        actor: req.adminUser?.username || 'admin',
        action: auditAction,
        entityType: 'review',
        entityId: existing.id,
        details: { previousStatus: existing.status, newStatus: targetStatus },
        ipAddress: getClientIp(req)
      });

      const updated = db.prepare('SELECT * FROM reviews WHERE id = ?').get(existing.id);
      return res.json({ success: true, review: mapReviewRow(updated) });
    };
  }

  router.post('/api/admin/reviews/:id/approve', requireAdmin, requireCsrf, makeStatusHandler('APPROVED', 'review_approve'));
  router.post('/api/admin/reviews/:id/reject', requireAdmin, requireCsrf, makeStatusHandler('REJECTED', 'review_reject'));
  router.post('/api/admin/reviews/:id/hide', requireAdmin, requireCsrf, makeStatusHandler('HIDDEN', 'review_hide'));

  router.post('/api/admin/reviews/:id/feature', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Review not found.' });

    const nextFeatured = req.body?.isFeatured !== undefined ? (req.body.isFeatured ? 1 : 0) : (existing.is_featured ? 0 : 1);
    const now = new Date().toISOString();

    db.prepare('UPDATE reviews SET is_featured = ?, updated_at = ? WHERE id = ?').run(nextFeatured, now, existing.id);
    recordAuditLog({
      actor: req.adminUser?.username || 'admin',
      action: 'review_feature',
      entityType: 'review',
      entityId: existing.id,
      details: { isFeatured: Boolean(nextFeatured) },
      ipAddress: getClientIp(req)
    });

    const updated = db.prepare('SELECT * FROM reviews WHERE id = ?').get(existing.id);
    return res.json({ success: true, review: mapReviewRow(updated) });
  });

  router.post('/api/admin/reviews/bulk', requireAdmin, requireCsrf, (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => typeof id === 'string').slice(0, 100) : [];
    const action = cleanStr(String(req.body?.action || ''), 24).toLowerCase();
    const allowedActions = new Set(['approve', 'reject', 'hide', 'feature', 'unfeature', 'delete']);
    if (!ids.length || !allowedActions.has(action)) {
      return res.status(400).json({ success: false, error: 'Valid review IDs and bulk action are required.' });
    }

    const db = getDb();
    const now = new Date().toISOString();
    let affected = 0;

    withTransaction(db, () => {
      for (const id of ids) {
        if (action === 'delete') {
          const info = db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
          affected += Number(info.changes || 0);
        } else if (action === 'approve') {
          const info = db.prepare("UPDATE reviews SET status = 'APPROVED', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?").run(now, now, id);
          affected += Number(info.changes || 0);
        } else if (action === 'reject') {
          const info = db.prepare("UPDATE reviews SET status = 'REJECTED', updated_at = ? WHERE id = ?").run(now, id);
          affected += Number(info.changes || 0);
        } else if (action === 'hide') {
          const info = db.prepare("UPDATE reviews SET status = 'HIDDEN', updated_at = ? WHERE id = ?").run(now, id);
          affected += Number(info.changes || 0);
        } else if (action === 'feature') {
          const info = db.prepare('UPDATE reviews SET is_featured = 1, updated_at = ? WHERE id = ?').run(now, id);
          affected += Number(info.changes || 0);
        } else if (action === 'unfeature') {
          const info = db.prepare('UPDATE reviews SET is_featured = 0, updated_at = ? WHERE id = ?').run(now, id);
          affected += Number(info.changes || 0);
        }
      }
    });

    recordAuditLog({
      actor: req.adminUser?.username || 'admin',
      action: `review_bulk_${action}`,
      entityType: 'review',
      entityId: `${affected}-items`,
      details: { count: affected, action },
      ipAddress: getClientIp(req)
    });

    return res.json({ success: true, affected });
  });

  router.delete('/api/admin/reviews/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const existing = db.prepare('SELECT id, customer_name FROM reviews WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Review not found.' });

    db.prepare('DELETE FROM reviews WHERE id = ?').run(existing.id);
    recordAuditLog({
      actor: req.adminUser?.username || 'admin',
      action: 'review_delete',
      entityType: 'review',
      entityId: existing.id,
      details: { customerName: existing.customer_name },
      ipAddress: getClientIp(req)
    });

    return res.json({ success: true, deletedId: existing.id });
  });

  return router;
}
