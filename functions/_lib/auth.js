/* Admin authentication for Pages Functions — async port of server/auth.js using D1. */

import { json, errorJson, noStore, parseCookies, getClientIp, isHttpsRequest } from './http.js';
import { sha256HexAsync, timingSafeTextEqual, hashPassword, verifyPassword, randomBytesBase64Url, randomUuid } from './crypto.js';
import { first, all, run, recordAuditLog } from './db.js';

export const ADMIN_USERNAME = 'klaproos0011';
export const SESSION_COOKIE_NAME = 'klaproos_admin_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_LOCKOUT_THRESHOLD = 10;

// Best-effort per-isolate brute-force tracking (Workers isolates are ephemeral).
const ipAttemptBuckets = new Map();

function envAdminPassword(env) {
  const val = env?.KLAPROOS_ADMIN_PASSWORD;
  return typeof val === 'string' && val.trim().length > 0 ? val : '';
}

function getIpAuthState(ip) {
  const now = Date.now();
  const entry = ipAttemptBuckets.get(ip);
  if (!entry) return { attempts: 0, lockedUntil: 0 };
  if (entry.windowStart + IP_WINDOW_MS <= now) {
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
  ipAttemptBuckets.set(ip, { attempts, windowStart: cur.windowStart || now, lockedUntil });
  return { attempts, lockedUntil };
}

function clearIpFailedAttempts(ip) {
  ipAttemptBuckets.delete(ip);
}

export function serializeSessionCookie(request, value, maxAgeSeconds) {
  const https = isHttpsRequest(request);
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

async function ensureAdminRecord(env) {
  let admin = await first(env, 'SELECT * FROM admins WHERE username = ?', ADMIN_USERNAME);
  if (!admin) {
    const now = new Date().toISOString();
    const id = `adm-${randomUuid().slice(0, 8)}`;
    await run(
      env,
      `INSERT INTO admins (id, username, password_hash, role, is_active, failed_attempts, created_at, updated_at)
       VALUES (?, ?, NULL, 'super_admin', 1, 0, ?, ?)`,
      id,
      ADMIN_USERNAME,
      now,
      now
    );
    admin = await first(env, 'SELECT * FROM admins WHERE username = ?', ADMIN_USERNAME);
  }
  return admin;
}

async function createAdminSession(env, admin, request) {
  const rawToken = randomBytesBase64Url(32);
  const tokenHash = await sha256HexAsync(rawToken);
  const csrfToken = randomBytesBase64Url(24);
  const sessionId = `ses-${randomUuid()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const ipAddress = getClientIp(request);
  const userAgent = String(request.headers.get('user-agent') || '').slice(0, 240);

  await run(env, 'DELETE FROM admin_sessions WHERE expires_at <= ?', now.toISOString());
  await run(
    env,
    `INSERT INTO admin_sessions (id, admin_id, token_hash, csrf_token, ip_address, user_agent, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    sessionId,
    admin.id,
    tokenHash,
    csrfToken,
    ipAddress,
    userAgent,
    expiresAt,
    now.toISOString()
  );

  return { id: sessionId, rawToken, csrfToken, expiresAt };
}

export async function lookupActiveSession(env, request) {
  const cookies = parseCookies(request);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = await sha256HexAsync(rawToken);
  const nowIso = new Date().toISOString();

  const row = await first(
    env,
    `SELECT
       s.id AS session_id,
       s.csrf_token,
       s.expires_at,
       a.id AS admin_id,
       a.username,
       a.role,
       a.is_active
     FROM admin_sessions s
     JOIN admins a ON a.id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND a.is_active = 1`,
    tokenHash,
    nowIso
  );

  if (!row) return null;
  return {
    admin: { id: row.admin_id, username: row.username, role: row.role },
    session: { id: row.session_id, csrfToken: row.csrf_token, expiresAt: row.expires_at }
  };
}

/**
 * Returns { admin, session } or a Response (401). Usage: const auth = await requireAdmin(ctx); if (auth instanceof Response) return auth;
 */
export async function requireAdmin(ctx) {
  const auth = await lookupActiveSession(ctx.env, ctx.request);
  if (!auth) {
    return errorJson('Authentication required. Please sign in.', 401);
  }
  ctx.adminUser = auth.admin;
  ctx.adminSession = auth.session;
  return auth;
}

export async function requireCsrf(ctx) {
  const expected = ctx.adminSession?.csrfToken;
  const provided = String(ctx.request.headers.get('x-csrf-token') || '');
  if (!expected || !provided || !(await timingSafeTextEqual(provided, expected))) {
    return errorJson('Invalid or missing security token. Please refresh the page.', 403);
  }

  const host = String(ctx.request.headers.get('x-forwarded-host') || ctx.request.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const origin = ctx.request.headers.get('origin');
  const referer = ctx.request.headers.get('referer');

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (host && originHost !== host) return errorJson('Cross-origin mutation rejected.', 403);
    } catch {
      return errorJson('Invalid request origin.', 403);
    }
  } else if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (host && refererHost !== host) return errorJson('Cross-origin referer rejected.', 403);
    } catch {
      return errorJson('Invalid referer header.', 403);
    }
  }
  return null;
}

/** Handle all /api/admin/auth/* endpoints. Returns Response, or null if the path is not an auth route. */
export async function handleAuth(ctx) {
  const { env, request, method, path, url } = ctx;

  if (path === '/api/admin/auth/status' && method === 'GET') {
    const auth = await lookupActiveSession(env, request);
    const hasEnvPassword = Boolean(envAdminPassword(env));
    if (auth) {
      return noStore(json({
        success: true,
        authenticated: true,
        admin: auth.admin,
        csrfToken: auth.session.csrfToken,
        passwordManagedByEnv: hasEnvPassword
      }));
    }
    const admin = await ensureAdminRecord(env);
    const needsInitialSetup = !hasEnvPassword && !admin.password_hash;
    return noStore(json({ success: true, authenticated: false, needsInitialSetup }));
  }

  if (path === '/api/admin/auth/setup' && method === 'POST') {
    const ip = getClientIp(request);
    const admin = await ensureAdminRecord(env);
    if (envAdminPassword(env) || admin.password_hash) {
      return noStore(errorJson('Administrator password is already configured.', 403));
    }
    const password = typeof ctx.body?.password === 'string' ? ctx.body.password : '';
    if (password.length < 10 || password.length > 200) {
      return noStore(errorJson('Password must be between 10 and 200 characters long.', 400));
    }
    const hash = await hashPassword(password);
    const now = new Date().toISOString();
    await run(env, 'UPDATE admins SET password_hash = ?, failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?', hash, now, now, admin.id);
    const session = await createAdminSession(env, admin, request);
    await recordAuditLog(env, { actor: admin.username, action: 'admin_initial_setup', entityType: 'admin', entityId: admin.id, ipAddress: ip });
    const res = json({ success: true, admin: { id: admin.id, username: admin.username, role: admin.role }, csrfToken: session.csrfToken });
    res.headers.append('Set-Cookie', serializeSessionCookie(request, session.rawToken, SESSION_TTL_MS / 1000));
    return noStore(res);
  }

  if (path === '/api/admin/auth/login' && method === 'POST') {
    const ip = getClientIp(request);
    const ipState = getIpAuthState(ip);
    if (ipState.lockedUntil && ipState.lockedUntil > Date.now()) {
      return noStore(errorJson('Too many failed login attempts from this address. Please try again in 15 minutes.', 429));
    }
    const admin = await ensureAdminRecord(env);
    const username = String(ctx.body?.username || '').trim();
    const password = typeof ctx.body?.password === 'string' ? ctx.body.password : '';

    const envPassword = envAdminPassword(env);
    if (!envPassword && !admin.password_hash) {
      return noStore(errorJson('Administrator account requires initial password setup.', 403, { needsInitialSetup: true }));
    }

    const usernameMatch = await timingSafeTextEqual(username, ADMIN_USERNAME);
    const passwordMatch = envPassword
      ? await timingSafeTextEqual(password, envPassword)
      : await verifyPassword(password, admin.password_hash);

    if (!usernameMatch || !passwordMatch || !admin.is_active) {
      const nextIpState = recordIpFailedAttempt(ip);
      await run(env, 'UPDATE admins SET failed_attempts = failed_attempts + 1, updated_at = ? WHERE id = ?', new Date().toISOString(), admin.id);
      await recordAuditLog(env, { actor: username || 'anonymous', action: 'admin_login_failed', entityType: 'admin', entityId: admin.id, details: { ipAttempts: nextIpState.attempts }, ipAddress: ip });
      if (nextIpState.lockedUntil > Date.now()) {
        return noStore(errorJson('Too many failed login attempts. Please try again in 15 minutes.', 429));
      }
      return noStore(errorJson('Invalid username or password.', 401));
    }

    clearIpFailedAttempts(ip);
    const now = new Date().toISOString();
    await run(env, 'UPDATE admins SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?', now, now, admin.id);
    const session = await createAdminSession(env, admin, request);
    await recordAuditLog(env, { actor: admin.username, action: 'admin_login', entityType: 'session', entityId: session.id, ipAddress: ip });
    const res = json({
      success: true,
      admin: { id: admin.id, username: admin.username, role: admin.role },
      csrfToken: session.csrfToken,
      passwordManagedByEnv: Boolean(envPassword)
    });
    res.headers.append('Set-Cookie', serializeSessionCookie(request, session.rawToken, SESSION_TTL_MS / 1000));
    return noStore(res);
  }

  if (path === '/api/admin/auth/change-password' && method === 'POST') {
    const auth = await requireAdmin(ctx);
    if (auth instanceof Response) return auth;
    if (envAdminPassword(env)) {
      return noStore(errorJson('Password is managed by KLAPROOS_ADMIN_PASSWORD. Update the environment secret instead.', 400));
    }
    const csrfErr = await requireCsrf(ctx);
    if (csrfErr) return csrfErr;

    const currentPassword = typeof ctx.body?.currentPassword === 'string' ? ctx.body.currentPassword : '';
    const newPassword = typeof ctx.body?.newPassword === 'string' ? ctx.body.newPassword : '';
    if (newPassword.length < 10 || newPassword.length > 200) {
      return noStore(errorJson('New password must be between 10 and 200 characters long.', 400));
    }
    const admin = await first(env, 'SELECT * FROM admins WHERE id = ?', ctx.adminUser.id);
    if (!admin || !(await verifyPassword(currentPassword, admin.password_hash))) {
      return noStore(errorJson('Current password is incorrect.', 401));
    }
    const nextHash = await hashPassword(newPassword);
    const now = new Date().toISOString();
    await run(env, 'UPDATE admins SET password_hash = ?, updated_at = ? WHERE id = ?', nextHash, now, admin.id);
    await run(env, 'DELETE FROM admin_sessions WHERE admin_id = ?', admin.id);
    const newSession = await createAdminSession(env, admin, request);
    await recordAuditLog(env, { actor: admin.username, action: 'admin_password_changed', entityType: 'admin', entityId: admin.id, ipAddress: getClientIp(request) });
    const res = json({ success: true, csrfToken: newSession.csrfToken });
    res.headers.append('Set-Cookie', serializeSessionCookie(request, newSession.rawToken, SESSION_TTL_MS / 1000));
    return noStore(res);
  }

  if (path === '/api/admin/auth/sessions' && method === 'GET') {
    const auth = await requireAdmin(ctx);
    if (auth instanceof Response) return auth;
    const nowIso = new Date().toISOString();
    const rows = await all(
      env,
      `SELECT id, ip_address, user_agent, expires_at, created_at
       FROM admin_sessions
       WHERE admin_id = ? AND expires_at > ?
       ORDER BY created_at DESC`,
      ctx.adminUser.id,
      nowIso
    );
    return noStore(json({
      success: true,
      sessions: rows.map((r) => ({
        id: r.id,
        ipAddress: r.ip_address || '',
        userAgent: r.user_agent || '',
        expiresAt: r.expires_at,
        createdAt: r.created_at,
        isCurrent: r.id === ctx.adminSession.id
      }))
    }));
  }

  const sessionMatch = path.match(/^\/api\/admin\/auth\/sessions\/([^/]+)$/);
  if (sessionMatch && method === 'DELETE') {
    const auth = await requireAdmin(ctx);
    if (auth instanceof Response) return auth;
    const csrfErr = await requireCsrf(ctx);
    if (csrfErr) return csrfErr;
    const targetId = decodeURIComponent(sessionMatch[1]);
    const row = await first(env, 'SELECT id FROM admin_sessions WHERE id = ? AND admin_id = ?', targetId, ctx.adminUser.id);
    if (!row) return errorJson('Session not found.', 404);
    await run(env, 'DELETE FROM admin_sessions WHERE id = ?', row.id);
    await recordAuditLog(env, { actor: ctx.adminUser.username, action: 'admin_session_revoked', entityType: 'session', entityId: row.id, ipAddress: getClientIp(request) });
    const revokedCurrent = row.id === ctx.adminSession.id;
    const res = json({ success: true, revokedCurrent });
    if (revokedCurrent) res.headers.append('Set-Cookie', serializeSessionCookie(request, '', 0));
    return res;
  }

  if (path === '/api/admin/auth/logout' && method === 'POST') {
    const cookies = parseCookies(request);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      try {
        await run(env, 'DELETE FROM admin_sessions WHERE token_hash = ?', await sha256HexAsync(rawToken));
      } catch {
        /* ignore */
      }
    }
    const res = json({ success: true });
    res.headers.append('Set-Cookie', serializeSessionCookie(request, '', 0));
    return noStore(res);
  }

  return null;
}
