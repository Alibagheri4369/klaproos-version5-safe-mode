import crypto from 'node:crypto';
import express from 'express';
import { getDb, recordAuditLog, withTransaction } from './db.js';

export const ADMIN_USERNAME = 'klaproos0011';
const SESSION_COOKIE_NAME = 'klaproos_admin_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_LOCKOUT_THRESHOLD = 10;

// Track failed attempts per source IP so external brute-force cannot lock out legitimate admins
const ipAttemptBuckets = new Map();

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (fwd || req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 80);
}

function getIpAuthState(ip) {
  const now = Date.now();
  const entry = ipAttemptBuckets.get(ip);
  if (!entry) return { attempts: 0, lockedUntil: 0 };
  if (entry.lockedUntil && entry.lockedUntil <= now && entry.windowStart + IP_WINDOW_MS <= now) {
    ipAttemptBuckets.delete(ip);
    return { attempts: 0, lockedUntil: 0 };
  }
  if (entry.windowStart + IP_WINDOW_MS <= now && (!entry.lockedUntil || entry.lockedUntil <= now)) {
    ipAttemptBuckets.delete(ip);
    return { attempts: 0, lockedUntil: 0 };
  }
  return entry;
}

function recordIpFailedAttempt(ip) {
  const now = Date.now();
  const cur = getIpAuthState(ip);
  const attempts = (cur.attempts || 0) + 1;
  const lockedUntil = attempts >= IP_LOCKOUT_THRESHOLD ? now + IP_WINDOW_MS : 0;
  ipAttemptBuckets.set(ip, {
    attempts,
    windowStart: cur.windowStart || now,
    lockedUntil
  });
  if (ipAttemptBuckets.size > 2000) {
    for (const [k, v] of ipAttemptBuckets.entries()) {
      if (v.windowStart + IP_WINDOW_MS <= now && (!v.lockedUntil || v.lockedUntil <= now)) {
        ipAttemptBuckets.delete(k);
      }
    }
  }
  return { attempts, lockedUntil };
}

function clearIpFailedAttempts(ip) {
  ipAttemptBuckets.delete(ip);
}

function getEnvAdminPassword() {
  const val = process.env.KLAPROOS_ADMIN_PASSWORD;
  return typeof val === 'string' && val.trim().length > 0 ? val : '';
}

function sha256Hex(input) {
  return crypto.createHash('sha256').update(String(input || '')).digest('hex');
}

function timingSafeTextEqual(a, b) {
  const bufA = crypto.createHash('sha256').update(String(a || '')).digest();
  const bufB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashScryptPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyScryptPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function parseCookies(req) {
  const header = String(req.headers.cookie || '');
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req) {
  const proto = String(req.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  return Boolean(req.secure || proto === 'https');
}

function serializeSessionCookie(req, value, maxAgeSeconds) {
  const https = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];
  if (https) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

function ensureAdminRecord(db) {
  let admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(ADMIN_USERNAME);
  if (!admin) {
    const now = new Date().toISOString();
    const id = `adm-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(`
      INSERT INTO admins (id, username, password_hash, role, is_active, failed_attempts, created_at, updated_at)
      VALUES (?, ?, NULL, 'super_admin', 1, 0, ?, ?)
    `).run(id, ADMIN_USERNAME, now, now);
    admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(ADMIN_USERNAME);
  }
  return admin;
}

function createAdminSession(db, admin, req) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(rawToken);
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  const sessionId = `ses-${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const ipAddress = getClientIp(req);
  const userAgent = String(req.get('user-agent') || '').slice(0, 240);

  withTransaction(db, () => {
    db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(now.toISOString());
    db.prepare(`
      INSERT INTO admin_sessions (id, admin_id, token_hash, csrf_token, ip_address, user_agent, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(sessionId, admin.id, tokenHash, csrfToken, ipAddress, userAgent, expiresAt, now.toISOString());
  });

  return { id: sessionId, rawToken, csrfToken, expiresAt };
}

function lookupActiveSession(req) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const db = getDb();
  const nowIso = new Date().toISOString();

  const row = db.prepare(`
    SELECT
      s.id AS session_id,
      s.csrf_token,
      s.expires_at,
      a.id AS admin_id,
      a.username,
      a.role,
      a.is_active
    FROM admin_sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND a.is_active = 1
  `).get(tokenHash, nowIso);

  if (!row) return null;
  return {
    admin: {
      id: row.admin_id,
      username: row.username,
      role: row.role
    },
    session: {
      id: row.session_id,
      csrfToken: row.csrf_token,
      expiresAt: row.expires_at
    }
  };
}

export function requireAdmin(req, res, next) {
  const auth = lookupActiveSession(req);
  if (!auth) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in.'
    });
  }
  req.adminUser = auth.admin;
  req.adminSession = auth.session;
  return next();
}

export function requireCsrf(req, res, next) {
  const expected = req.adminSession?.csrfToken;
  const provided = String(req.get('X-CSRF-Token') || '');
  if (!expected || !provided || !timingSafeTextEqual(provided, expected)) {
    return res.status(403).json({
      success: false,
      error: 'Invalid or missing security token. Please refresh the page.'
    });
  }

  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim().toLowerCase();
  const origin = req.get('origin');
  const referer = req.get('referer');

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (host && originHost !== host) {
        return res.status(403).json({
          success: false,
          error: 'Cross-origin mutation rejected.'
        });
      }
    } catch {
      return res.status(403).json({ success: false, error: 'Invalid request origin.' });
    }
  } else if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (host && refererHost !== host) {
        return res.status(403).json({
          success: false,
          error: 'Cross-origin referer rejected.'
        });
      }
    } catch {
      return res.status(403).json({ success: false, error: 'Invalid referer header.' });
    }
  }

  return next();
}

export function createAuthRouter() {
  const router = express.Router();

  router.get('/api/admin/auth/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = lookupActiveSession(req);
    const hasEnvPassword = Boolean(getEnvAdminPassword());
    if (auth) {
      return res.json({
        success: true,
        authenticated: true,
        admin: auth.admin,
        csrfToken: auth.session.csrfToken,
        passwordManagedByEnv: hasEnvPassword
      });
    }

    const db = getDb();
    const admin = ensureAdminRecord(db);
    const needsInitialSetup = !hasEnvPassword && !admin.password_hash;

    return res.json({
      success: true,
      authenticated: false,
      needsInitialSetup
    });
  });

  router.post('/api/admin/auth/setup', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const db = getDb();
    const admin = ensureAdminRecord(db);

    if (getEnvAdminPassword() || admin.password_hash) {
      return res.status(403).json({
        success: false,
        error: 'Administrator password is already configured.'
      });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 10 || password.length > 200) {
      return res.status(400).json({
        success: false,
        error: 'Password must be between 10 and 200 characters long.'
      });
    }

    const hash = hashScryptPassword(password);
    const now = new Date().toISOString();

    withTransaction(db, () => {
      db.prepare(`
        UPDATE admins
        SET password_hash = ?, failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ?
        WHERE id = ?
      `).run(hash, now, now, admin.id);
    });

    const session = createAdminSession(db, admin, req);
    recordAuditLog({
      actor: admin.username,
      action: 'admin_initial_setup',
      entityType: 'admin',
      entityId: admin.id,
      ipAddress: ip
    });

    res.setHeader('Set-Cookie', serializeSessionCookie(req, session.rawToken, SESSION_TTL_MS / 1000));
    return res.json({
      success: true,
      admin: { id: admin.id, username: admin.username, role: admin.role },
      csrfToken: session.csrfToken
    });
  });

  router.post('/api/admin/auth/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req);
    const ipState = getIpAuthState(ip);
    if (ipState.lockedUntil && ipState.lockedUntil > Date.now()) {
      return res.status(429).json({
        success: false,
        error: 'Too many failed login attempts from this address. Please try again in 15 minutes.'
      });
    }

    const db = getDb();
    const admin = ensureAdminRecord(db);

    const username = String(req.body?.username || '').trim();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const envPassword = getEnvAdminPassword();
    if (!envPassword && !admin.password_hash) {
      return res.status(403).json({
        success: false,
        needsInitialSetup: true,
        error: 'Administrator account requires initial password setup.'
      });
    }

    const usernameMatch = timingSafeTextEqual(username, ADMIN_USERNAME);
    const passwordMatch = envPassword
      ? timingSafeTextEqual(password, envPassword)
      : verifyScryptPassword(password, admin.password_hash);

    if (!usernameMatch || !passwordMatch || !admin.is_active) {
      const nextIpState = recordIpFailedAttempt(ip);
      db.prepare(`
        UPDATE admins SET failed_attempts = failed_attempts + 1, updated_at = ? WHERE id = ?
      `).run(new Date().toISOString(), admin.id);

      recordAuditLog({
        actor: username || 'anonymous',
        action: 'admin_login_failed',
        entityType: 'admin',
        entityId: admin.id,
        details: { ipAttempts: nextIpState.attempts },
        ipAddress: ip
      });

      if (nextIpState.lockedUntil > Date.now()) {
        return res.status(429).json({
          success: false,
          error: 'Too many failed login attempts. Please try again in 15 minutes.'
        });
      }

      return res.status(401).json({
        success: false,
        error: 'Invalid username or password.'
      });
    }

    clearIpFailedAttempts(ip);
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE admins SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?
    `).run(now, now, admin.id);

    const session = createAdminSession(db, admin, req);
    recordAuditLog({
      actor: admin.username,
      action: 'admin_login',
      entityType: 'session',
      entityId: session.id,
      ipAddress: ip
    });

    res.setHeader('Set-Cookie', serializeSessionCookie(req, session.rawToken, SESSION_TTL_MS / 1000));
    return res.json({
      success: true,
      admin: { id: admin.id, username: admin.username, role: admin.role },
      csrfToken: session.csrfToken,
      passwordManagedByEnv: Boolean(envPassword)
    });
  });

  router.post('/api/admin/auth/change-password', requireAdmin, requireCsrf, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (getEnvAdminPassword()) {
      return res.status(400).json({
        success: false,
        error: 'Password is managed by KLAPROOS_ADMIN_PASSWORD in server secrets. Update the environment secret instead.'
      });
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 10 || newPassword.length > 200) {
      return res.status(400).json({
        success: false,
        error: 'New password must be between 10 and 200 characters long.'
      });
    }

    const db = getDb();
    const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.adminUser.id);
    if (!admin || !verifyScryptPassword(currentPassword, admin.password_hash)) {
      return res.status(401).json({
        success: false,
        error: 'Current password is incorrect.'
      });
    }

    const nextHash = hashScryptPassword(newPassword);
    const now = new Date().toISOString();
    withTransaction(db, () => {
      db.prepare('UPDATE admins SET password_hash = ?, updated_at = ? WHERE id = ?').run(nextHash, now, admin.id);
      db.prepare('DELETE FROM admin_sessions WHERE admin_id = ?').run(admin.id);
    });

    const newSession = createAdminSession(db, admin, req);
    recordAuditLog({
      actor: admin.username,
      action: 'admin_password_changed',
      entityType: 'admin',
      entityId: admin.id,
      ipAddress: getClientIp(req)
    });

    res.setHeader('Set-Cookie', serializeSessionCookie(req, newSession.rawToken, SESSION_TTL_MS / 1000));
    return res.json({
      success: true,
      csrfToken: newSession.csrfToken
    });
  });

  router.get('/api/admin/auth/sessions', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const db = getDb();
    const nowIso = new Date().toISOString();
    const rows = db.prepare(`
      SELECT id, ip_address, user_agent, expires_at, created_at
      FROM admin_sessions
      WHERE admin_id = ? AND expires_at > ?
      ORDER BY created_at DESC
    `).all(req.adminUser.id, nowIso);

    return res.json({
      success: true,
      sessions: rows.map((r) => ({
        id: r.id,
        ipAddress: r.ip_address || '',
        userAgent: r.user_agent || '',
        expiresAt: r.expires_at,
        createdAt: r.created_at,
        isCurrent: r.id === req.adminSession.id
      }))
    });
  });

  router.delete('/api/admin/auth/sessions/:id', requireAdmin, requireCsrf, (req, res) => {
    const db = getDb();
    const targetId = String(req.params.id || '');
    const row = db.prepare('SELECT id FROM admin_sessions WHERE id = ? AND admin_id = ?').get(targetId, req.adminUser.id);
    if (!row) {
      return res.status(404).json({ success: false, error: 'Session not found.' });
    }
    db.prepare('DELETE FROM admin_sessions WHERE id = ?').run(row.id);
    recordAuditLog({
      actor: req.adminUser.username,
      action: 'admin_session_revoked',
      entityType: 'session',
      entityId: row.id,
      ipAddress: getClientIp(req)
    });
    const revokedCurrent = row.id === req.adminSession.id;
    if (revokedCurrent) {
      res.setHeader('Set-Cookie', serializeSessionCookie(req, '', 0));
    }
    return res.json({ success: true, revokedCurrent });
  });

  router.post('/api/admin/auth/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = parseCookies(req);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      try {
        const db = getDb();
        db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(sha256Hex(rawToken));
      } catch (_) {}
    }
    res.setHeader('Set-Cookie', serializeSessionCookie(req, '', 0));
    return res.json({ success: true });
  });

  return router;
}
