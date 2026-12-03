import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

export async function createIsolatedTestEnv(prefix = 'klaproos-test-') {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dataDir = path.join(tempRoot, 'data');
  const uploadsDir = path.join(tempRoot, 'uploads', 'cms');
  const dbPath = path.join(dataDir, 'klaproos.db');

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  process.env.NODE_ENV = 'test';
  process.env.DATA_DIR = dataDir;
  process.env.KLAPROOS_DB_PATH = dbPath;
  process.env.KLAPROOS_UPLOADS_DIR = uploadsDir;
  delete process.env.KLAPROOS_ADMIN_PASSWORD;
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.EMAIL_API_KEY;

  const [{ createApp }, { closeDb, getDb }] = await Promise.all([
    import('../server.js'),
    import('../server/db.js')
  ]);

  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  async function api(urlPath, { method = 'GET', body, cookie = '', csrfToken = '', headers = {} } = {}) {
    const reqHeaders = { ...headers };
    if (cookie) reqHeaders.Cookie = cookie;
    if (csrfToken) reqHeaders['X-CSRF-Token'] = csrfToken;

    let payload = body;
    if (body && !(body instanceof FormData) && typeof body === 'object' && !Buffer.isBuffer(body)) {
      reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json';
      payload = JSON.stringify(body);
    }

    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: reqHeaders,
      body: payload
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    const setCookie = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);

    return { status: res.status, headers: res.headers, setCookie, text, json };
  }

  function extractCookiePair(setCookieList = []) {
    for (const raw of setCookieList) {
      const m = String(raw || '').match(/klaproos_admin_sid=([^;]+)/);
      if (m) return `klaproos_admin_sid=${m[1]}`;
    }
    return '';
  }

  async function setupAndLogin(password = 'KlaproosTestPass!2026') {
    const statusRes = await api('/api/admin/auth/status');
    let cookie = '';
    let csrfToken = '';
    if (statusRes.json?.needsInitialSetup) {
      const setupRes = await api('/api/admin/auth/setup', {
        method: 'POST',
        body: { password }
      });
      if (setupRes.status !== 200 || !setupRes.json?.success) {
        throw new Error(`Admin setup failed: ${setupRes.status} ${setupRes.text}`);
      }
      cookie = extractCookiePair(setupRes.setCookie);
      csrfToken = setupRes.json.csrfToken;
    } else {
      const loginRes = await api('/api/admin/auth/login', {
        method: 'POST',
        body: { username: 'klaproos0011', password }
      });
      if (loginRes.status !== 200 || !loginRes.json?.success) {
        throw new Error(`Admin login failed: ${loginRes.status} ${loginRes.text}`);
      }
      cookie = extractCookiePair(loginRes.setCookie);
      csrfToken = loginRes.json.csrfToken;
    }
    return { cookie, csrfToken, password };
  }

  async function createTinyPngBuffer() {
    return sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 198, g: 165, b: 106 }
      }
    }).png().toBuffer();
  }

  async function cleanup() {
    await new Promise((resolve) => server.close(() => resolve()));
    closeDb();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }

  return {
    tempRoot,
    dataDir,
    uploadsDir,
    dbPath,
    baseUrl,
    getDb,
    api,
    extractCookiePair,
    setupAndLogin,
    createTinyPngBuffer,
    cleanup
  };
}
