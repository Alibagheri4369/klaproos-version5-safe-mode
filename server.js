import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { closeDb, getDb, recordAuditLog } from './server/db.js';
import { ensureAllSeeded } from './server/seed.js';
import { createAuthRouter } from './server/auth.js';
import { createReviewsRouter } from './server/reviews-router.js';
import { createCmsRouter } from './server/cms-router.js';
import { createSiteCmsRouter } from './server/site-cms-router.js';
import { createCompressionMiddleware } from './server/compression.js';

const ROOT_DIR = process.cwd();
const ALLOWED_CONSULTATION_SERVICES = new Set([
  'Online Interior Advice',
  'Home Visit Advice',
  'Room Refresh',
  'Complete Room',
  'Whole Home',
  'Design & Shop',
  'Signature Home'
]);
const ALLOWED_CONTACT_METHODS = new Set(['email', 'phone', 'whatsapp']);
const ALLOWED_SOURCES = new Set(['floating-widget', 'consultation-page', 'contact-form', 'website']);

const consultRateBuckets = new Map();
const newsletterRateBuckets = new Map();

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (fwd || req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 80);
}

function checkRateBucket(map, ip, maxRequests, windowMs) {
  const now = Date.now();
  const list = (map.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    map.set(ip, list);
    return false;
  }
  list.push(now);
  map.set(ip, list);
  if (map.size > 2000) {
    for (const [k, v] of map.entries()) {
      if (!v.some((ts) => now - ts < windowMs)) map.delete(k);
    }
  }
  return true;
}

function cleanStr(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeEmailHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function generateRequestRef() {
  const year = new Date().getFullYear();
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `KL-${year}-${code}`;
}

function buildConsultationEmailHtml(data, requestRef) {
  const safe = {
    name: sanitizeEmailHtml(data.name),
    phone: sanitizeEmailHtml(data.phone),
    email: sanitizeEmailHtml(data.email),
    service: sanitizeEmailHtml(data.service),
    contactMethod: sanitizeEmailHtml(data.contactMethod || 'Not provided'),
    budget: sanitizeEmailHtml(data.budget || 'Not provided'),
    timing: sanitizeEmailHtml(data.timing || 'Not provided'),
    projectDescription: sanitizeEmailHtml(data.projectDescription),
    notes: sanitizeEmailHtml(data.notes || 'None provided'),
    source: sanitizeEmailHtml(data.source || 'website'),
    requestRef: sanitizeEmailHtml(requestRef),
    date: sanitizeEmailHtml(new Date().toLocaleString('en-NL', { timeZone: 'Europe/Amsterdam' }))
  };

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>New Consultation — Klaproos Interieur</title></head>
<body style="margin:0;padding:24px;background:#FAF8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#2B211C;">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #DCD5CC;">
    <tr>
      <td style="background:#E9E2D7;padding:28px 24px;text-align:center;border-bottom:3px solid #C6A56A;">
        <h1 style="margin:0;font-size:26px;font-weight:400;font-family:Georgia,serif;">Klaproos Interieur</h1>
        <p style="margin:6px 0 0;font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:#7A7465;">New Consultation Request · ${safe.requestRef}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 8px;"><strong>Client:</strong> ${safe.name}</p>
        <p style="margin:0 0 8px;"><strong>Email:</strong> ${safe.email}</p>
        <p style="margin:0 0 8px;"><strong>Phone:</strong> ${safe.phone}</p>
        <p style="margin:0 0 8px;"><strong>Service:</strong> ${safe.service}</p>
        <p style="margin:0 0 8px;"><strong>Preferred Contact:</strong> ${safe.contactMethod}</p>
        <p style="margin:0 0 8px;"><strong>Budget:</strong> ${safe.budget}</p>
        <p style="margin:0 0 16px;"><strong>Timeline:</strong> ${safe.timing}</p>
        <p style="margin:0 0 6px;"><strong>Project Description:</strong></p>
        <div style="background:#F9F7F4;border-left:3px solid #C6A56A;padding:12px 16px;white-space:pre-wrap;">${safe.projectDescription}</div>
        ${data.notes ? `<p style="margin:16px 0 6px;"><strong>Additional Notes:</strong></p><div style="background:#F9F7F4;padding:12px 16px;white-space:pre-wrap;">${safe.notes}</div>` : ''}
      </td>
    </tr>
    <tr>
      <td style="background:#EFECE6;padding:18px 24px;text-align:center;font-size:12px;color:#7A7465;">
        Source: ${safe.source} · ${safe.date} · <a href="tel:+31645968633" style="color:#3B342E;">+31 6 45 96 86 33</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function verifyTurnstileIfConfigured(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { skipped: true, success: true };
  if (!token || typeof token !== 'string') {
    return { skipped: false, success: false, error: 'CAPTCHA verification is required.' };
  }
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip })
    });
    const data = await response.json();
    return { skipped: false, success: Boolean(data?.success) };
  } catch {
    return { skipped: false, success: false, error: 'Unable to verify CAPTCHA at this moment.' };
  }
}

const RESTRICTED_PREFIXES = [
  '/data',
  '/server',
  '/scripts',
  '/tests',
  '/docs',
  '/node_modules',
  '/.git',
  '/.env',
  '/package.json',
  '/package-lock.json',
  '/tsconfig.json',
  '/vite.config',
  '/minify-assets',
  '/minify-js',
  '/walkthrough.md',
  '/README.md'
];

function isBlockedStaticPath(reqPath) {
  const decoded = decodeURIComponent(reqPath || '/').replace(/\\/g, '/').toLowerCase();
  if (decoded.includes('..')) return true;
  for (const prefix of RESTRICTED_PREFIXES) {
    if (decoded === prefix || decoded.startsWith(prefix + '/') || decoded.startsWith(prefix + '.')) {
      return true;
    }
  }
  if (/\.(db|db-wal|db-shm|sqlite|sqlite3|log)$/i.test(decoded)) return true;
  if (/\/\.[^/]+/.test(decoded) && !decoded.startsWith('/.well-known/')) return true;
  return false;
}

function sendNotFoundPage(req, res) {
  const url = String(req.originalUrl || '');
  const isFa = url.startsWith('/fa');
  const isEn = url.startsWith('/en');
  const title = isFa ? 'صفحه پیدا نشد — کلاپروس اینتریور' : isEn ? 'Page Not Found — Klaproos Interieur' : 'Pagina niet gevonden — Klaproos Interieur';
  const msg = isFa
    ? 'صفحه مورد نظر شما یافت نشد.'
    : isEn
      ? 'The page you requested could not be found.'
      : 'De opgevraagde pagina kon niet worden gevonden.';
  const backLabel = isFa ? 'بازگشت به صفحه اصلی' : isEn ? 'Return to Homepage' : 'Terug naar de homepagina';
  const backHref = isFa ? '/fa/' : isEn ? '/en/' : '/';

  return res.status(404).type('html').send(`<!doctype html>
<html lang="${isFa ? 'fa' : isEn ? 'en' : 'nl'}" dir="${isFa ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/css/style.min.css">
</head>
<body style="margin:0;background:#F4EDE2;color:#2B211C;font-family:system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;padding:2rem;text-align:center;">
  <main style="max-width:480px;background:#FCF9F4;border:1px solid #D3CBBB;border-radius:16px;padding:2.5rem 2rem;box-shadow:0 18px 40px -20px rgba(43,33,28,0.2);">
    <p style="margin:0 0 .5rem;font-size:.75rem;letter-spacing:.2em;text-transform:uppercase;color:#7A7465;">404</p>
    <h1 style="margin:0 0 .75rem;font-family:Georgia,serif;font-size:1.9rem;">Klaproos Interieur</h1>
    <p style="margin:0 0 1.5rem;color:#5E564C;line-height:1.6;">${msg}</p>
    <a href="${backHref}" style="display:inline-block;padding:.75rem 1.6rem;border-radius:999px;background:#534B31;color:#FAF6EE;text-decoration:none;font-weight:600;">${backLabel}</a>
  </main>
</body>
</html>`);
}

export function createApp() {
  ensureAllSeeded();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security & preview-friendly headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://challenges.cloudflare.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data: https://fonts.gstatic.com",
        "connect-src 'self' https://challenges.cloudflare.com",
        "frame-src 'self' https://challenges.cloudflare.com",
        "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com",
        "base-uri 'self'",
        "form-action 'self'"
      ].join('; ')
    );
    if (req.path.startsWith('/api/admin') || req.path.startsWith('/admin')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
    next();
  });

  app.use(createCompressionMiddleware());
  app.use(express.json({ limit: '512kb' }));
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));

  // Block direct static exposure of server source, sqlite files, tests, docs & dotfiles
  app.use((req, res, next) => {
    if (isBlockedStaticPath(req.path)) {
      return res.status(404).end();
    }
    return next();
  });

  // =========================================================================
  // HEALTH CHECK
  // =========================================================================
  app.get('/api/health', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const db = getDb();
      const row = db.prepare('SELECT 1 AS ok').get();
      return res.json({
        ok: Boolean(row?.ok === 1),
        status: 'healthy',
        db: 'sqlite',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      return res.status(503).json({
        ok: false,
        status: 'degraded',
        error: 'Database unavailable'
      });
    }
  });

  // =========================================================================
  // CONSULTATION REQUEST SUBMISSION (Persists in SQLite + Resend when configured)
  // =========================================================================
  app.post('/api/consultation', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const body = req.body || {};

    if (body.website || body._gotcha) {
      return res.status(400).json({ success: false, error: 'Invalid submission.' });
    }

    if (!checkRateBucket(consultRateBuckets, ip, 6, 60 * 1000)) {
      return res.status(429).json({
        success: false,
        error: 'Too many consultation requests. Please try again in a minute.'
      });
    }

    const name = cleanStr(body.name, 100);
    const phone = cleanStr(body.phone, 24);
    const email = cleanStr(body.email, 254).toLowerCase();
    const service = cleanStr(body.service, 80);
    const projectDescription = cleanStr(body.projectDescription, 3000);
    const contactMethod = cleanStr(body.contactMethod || '', 30).toLowerCase();
    const budget = cleanStr(body.budget || '', 100);
    const timing = cleanStr(body.timing || '', 100);
    const notes = cleanStr(body.notes || '', 3000);
    const source = cleanStr(body.source || 'website', 40);

    const errors = [];
    if (name.length < 2) errors.push('Name must be at least 2 characters');
    if (!/^[\d\s+\-()]{7,20}$/.test(phone)) errors.push('Phone number format is invalid');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Email format is invalid');
    if (!ALLOWED_CONSULTATION_SERVICES.has(service)) errors.push('Invalid service selection');
    if (projectDescription.length < 10) errors.push('Project description must be at least 10 characters');
    if (contactMethod && !ALLOWED_CONTACT_METHODS.has(contactMethod)) errors.push('Invalid contact method');
    if (source && !ALLOWED_SOURCES.has(source)) errors.push('Invalid request source');

    if (errors.length > 0) {
      return res.status(400).json({ success: false, error: errors[0], errors });
    }

    const tf = await verifyTurnstileIfConfigured(body.turnstileToken, ip);
    if (!tf.success) {
      return res.status(400).json({ success: false, error: tf.error || 'CAPTCHA verification failed.' });
    }

    const id = `con-${crypto.randomUUID().slice(0, 12)}`;
    const requestRef = generateRequestRef();
    const now = new Date().toISOString();
    let emailSent = 0;

    if (process.env.EMAIL_API_KEY) {
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.EMAIL_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || 'noreply@klaproosinterieur.nl',
            to: process.env.CONTACT_TO_EMAIL || 'klaproosinterieur@gmail.com',
            reply_to: email,
            subject: `New Interior Design Consultation — ${service} — ${name}`,
            html: buildConsultationEmailHtml(
              { name, phone, email, service, contactMethod, budget, timing, projectDescription, notes, source },
              requestRef
            )
          })
        });
        if (resp.ok) emailSent = 1;
      } catch (err) {
        console.warn('[CONSULTATION] Resend delivery failed, stored in SQLite:', err?.message);
      }
    }

    const db = getDb();
    db.prepare(`
      INSERT INTO consultation_requests (
        id, request_ref, name, email, phone, service, contact_method, budget, timing,
        project_description, notes, source, status, email_sent, submitter_ip, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', ?, ?, ?)
    `).run(
      id,
      requestRef,
      name,
      email,
      phone,
      service,
      contactMethod,
      budget,
      timing,
      projectDescription,
      notes,
      source || 'website',
      emailSent,
      ip,
      now
    );

    recordAuditLog({
      actor: 'public',
      action: 'consultation_submitted',
      entityType: 'consultation_request',
      entityId: id,
      details: { requestRef, service, source: source || 'website', emailSent: Boolean(emailSent) },
      ipAddress: ip
    });

    return res.status(201).json({
      success: true,
      requestRef,
      emailDelivered: Boolean(emailSent),
      message: 'Your consultation request has been received. We will be in touch within two business days.'
    });
  });

  // =========================================================================
  // NEWSLETTER SUBSCRIPTION
  // =========================================================================
  app.post('/api/newsletter', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const body = req.body || {};

    if (body.website || body._gotcha) {
      return res.status(400).json({ success: false, error: 'Invalid submission.' });
    }

    if (!checkRateBucket(newsletterRateBuckets, ip, 10, 60 * 1000)) {
      return res.status(429).json({
        success: false,
        error: 'Too many requests. Please try again later.'
      });
    }

    const email = cleanStr(body.email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }

    const rawLang = cleanStr(String(body.language || 'nl'), 10).toLowerCase();
    const language = ['nl', 'en', 'fa'].includes(rawLang) ? rawLang : 'nl';
    const id = `sub-${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();

    const db = getDb();
    db.prepare(`
      INSERT INTO newsletter_subscribers (id, email, language, status, submitter_ip, created_at)
      VALUES (?, ?, ?, 'ACTIVE', ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        language = excluded.language,
        status = 'ACTIVE'
    `).run(id, email, language, ip, now);

    return res.status(201).json({
      success: true,
      subscribed: true,
      email
    });
  });

  // =========================================================================
  // CORE APPLICATION ROUTERS
  // =========================================================================
  app.use(createAuthRouter());
  app.use(createReviewsRouter());
  app.use(createCmsRouter());
  app.use(createSiteCmsRouter());

  // Unmatched /api/* always returns clean JSON 404
  app.use('/api', (_req, res) => {
    return res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  // =========================================================================
  // CLEAN URL REWRITES & STATIC SERVING
  // =========================================================================
  const cleanHtmlMap = new Map([
    ['/', 'index.html'],
    ['/nl', 'nl/index.html'],
    ['/nl/', 'nl/index.html'],
    ['/en', 'en/index.html'],
    ['/en/', 'en/index.html'],
    ['/fa', 'fa/index.html'],
    ['/fa/', 'fa/index.html'],
    ['/admin', 'admin/index.html'],
    ['/admin/', 'admin/index.html'],
    ['/about', 'about.html'],
    ['/service', 'service.html'],
    ['/consultation', 'consultation.html'],
    ['/nl/about', 'nl/about.html'],
    ['/nl/service', 'nl/service.html'],
    ['/nl/consultation', 'nl/consultation.html'],
    ['/en/about', 'en/about.html'],
    ['/en/service', 'en/service.html'],
    ['/en/consultation', 'en/consultation.html'],
    ['/fa/about', 'fa/about.html'],
    ['/fa/service', 'fa/service.html'],
    ['/fa/consultation', 'fa/consultation.html']
  ]);

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const cleanPath = req.path.length > 1 && req.path.endsWith('/') ? req.path.slice(0, -1) : req.path;
    const mapped = cleanHtmlMap.get(req.path) || cleanHtmlMap.get(cleanPath);
    if (mapped) {
      const target = path.resolve(ROOT_DIR, mapped);
      if (target.startsWith(ROOT_DIR + path.sep) && fs.existsSync(target)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        return res.sendFile(target);
      }
    }
    return next();
  });

  app.use(express.static(ROOT_DIR, {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res, filePath) => {
      const lower = filePath.toLowerCase();
      if (lower.endsWith('.html') || filePath.includes(`${path.sep}admin${path.sep}`)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      } else if (/\.(webp|png|jpe?g|avif|woff2?|svg|ico)$/i.test(lower)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/\.(css|js)$/i.test(lower)) {
        res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
      }
    }
  }));

  app.use((req, res) => {
    return sendNotFoundPage(req, res);
  });

  // Global error handler (including Multer upload size/filter errors)
  app.use((err, req, res, _next) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ success: false, error: 'Uploaded file exceeds the 10 MB size limit.' });
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ success: false, error: 'Malformed JSON request body.' });
    }
    console.error('[SERVER] Unhandled error:', err);
    if (req.path.startsWith('/api/')) {
      return res.status(500).json({ success: false, error: 'Internal server error.' });
    }
    return res.status(500).type('text/plain').send('Internal Server Error');
  });

  return app;
}

export function startServer(portOverride) {
  const port = Number(portOverride || process.env.PORT || 3000);
  const app = createApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[KLAPROOS] Server listening on http://0.0.0.0:${port}`);
  });

  const shutdown = (signal) => {
    console.log(`[KLAPROOS] Received ${signal}, shutting down cleanly...`);
    server.close(() => {
      closeDb();
      process.exit(0);
    });
    setTimeout(() => {
      closeDb();
      process.exit(0);
    }, 5000).unref();
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  startServer();
}
