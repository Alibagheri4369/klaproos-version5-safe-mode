/* Cloudflare Pages Function — central API router for klaproosinterieur.nl */

import { json, errorJson, noStore, readJsonBody, getClientIp, cleanStr } from '../_lib/http.js';
import { handleAuth } from '../_lib/auth.js';
import { handleSiteCms } from '../_lib/site-cms-router.js';
import { handleCms } from '../_lib/cms-router.js';
import { handleReviews } from '../_lib/reviews-router.js';
import { first, run } from '../_lib/db.js';

const newsletterRateBuckets = new Map();

function checkRateBucket(map, ip, maxRequests, windowMs) {
  const now = Date.now();
  const list = (map.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    map.set(ip, list);
    return false;
  }
  list.push(now);
  map.set(ip, list);
  return true;
}

async function handleHealth(env) {
  try {
    const row = await first(env, 'SELECT 1 AS ok');
    return noStore(json({ ok: Boolean(row?.ok === 1), status: 'healthy', db: 'd1', timestamp: new Date().toISOString() }));
  } catch {
    return noStore(json({ ok: false, status: 'degraded', error: 'Database unavailable' }, { status: 503 }));
  }
}

async function handleNewsletter(ctx) {
  const ip = getClientIp(ctx.request);
  const body = ctx.body || {};
  if (body.website || body._gotcha) return errorJson('Invalid submission.', 400);
  if (!checkRateBucket(newsletterRateBuckets, ip, 10, 60 * 1000)) {
    return errorJson('Too many requests. Please try again later.', 429);
  }
  const email = cleanStr(body.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return errorJson('Please provide a valid email address.', 400);
  }
  const rawLang = cleanStr(String(body.language || 'nl'), 10).toLowerCase();
  const language = ['nl', 'en', 'fa'].includes(rawLang) ? rawLang : 'nl';
  const id = `sub-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  await run(
    ctx.env,
    `INSERT INTO newsletter_subscribers (id, email, language, status, submitter_ip, created_at)
     VALUES (?, ?, ?, 'ACTIVE', ?, ?)
     ON CONFLICT(email) DO UPDATE SET language = excluded.language, status = 'ACTIVE'`,
    id,
    email,
    language,
    ip,
    now
  );
  return noStore(json({ success: true, subscribed: true, email }, { status: 201 }));
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const ctx = { request, env, url, path, method, params: {}, body: null };

  try {
    const contentType = String(request.headers.get('content-type') || '').toLowerCase();
    const hasBody = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
    if (hasBody && !contentType.includes('multipart/form-data')) {
      ctx.body = await readJsonBody(request);
    }

    if (path === '/api/health' && method === 'GET') {
      return await handleHealth(env);
    }

    if (path === '/api/newsletter' && method === 'POST') {
      return await handleNewsletter(ctx);
    }

    const authRes = await handleAuth(ctx);
    if (authRes) return authRes;

    const cmsRes = await handleSiteCms(ctx);
    if (cmsRes) return cmsRes;

    const mediaRes = await handleCms(ctx);
    if (mediaRes) return mediaRes;

    const reviewsRes = await handleReviews(ctx);
    if (reviewsRes) return reviewsRes;

    if (path.startsWith('/api/')) {
      return json({ success: false, error: 'API endpoint not found.' }, { status: 404 });
    }

    return new Response('Not found', { status: 404 });
  } catch (err) {
    if (path.startsWith('/api/')) {
      return json({ success: false, error: 'Internal server error.', detail: String(err?.message || err) }, { status: 500 });
    }
    return new Response('Internal Server Error', { status: 500 });
  }
}
