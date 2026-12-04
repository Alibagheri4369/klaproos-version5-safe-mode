/* Thin D1 query helpers. All functions are async (D1 is asynchronous). */

function normalizeBinds(binds) {
  return binds.map((v) => {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v === undefined) return null;
    return v;
  });
}

export async function first(env, sql, ...binds) {
  return env.DB.prepare(sql).bind(...normalizeBinds(binds)).first();
}

export async function all(env, sql, ...binds) {
  const res = await env.DB.prepare(sql).bind(...normalizeBinds(binds)).all();
  return res?.results || [];
}

export async function run(env, sql, ...binds) {
  return env.DB.prepare(sql).bind(...normalizeBinds(binds)).run();
}

/**
 * Execute a set of statements atomically.
 * @param {*} env
 * @param {Array<{sql: string, binds?: Array<any>}>} statements
 */
export async function batch(env, statements) {
  if (!statements.length) return [];
  const prepared = statements.map((s) => env.DB.prepare(s.sql).bind(...normalizeBinds(s.binds || [])));
  return env.DB.batch(prepared);
}

export async function recordAuditLog(env, {
  actor = 'admin',
  action = 'unknown',
  entityType = '',
  entityId = '',
  details = {},
  ipAddress = ''
} = {}) {
  try {
    const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    await run(
      env,
      `INSERT INTO audit_logs (id, actor, action, entity_type, entity_id, details_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      String(actor || 'admin').slice(0, 80),
      String(action || 'unknown').slice(0, 80),
      String(entityType || '').slice(0, 60),
      String(entityId || '').slice(0, 120),
      JSON.stringify(details || {}),
      String(ipAddress || '').slice(0, 80),
      now
    );
    return id;
  } catch {
    return null;
  }
}

export function parseJsonSafe(str, fallback = null) {
  if (str === null || str === undefined) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}
