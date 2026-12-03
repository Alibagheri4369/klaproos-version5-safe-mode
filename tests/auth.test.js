import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createIsolatedTestEnv } from './_test_helpers.js';

describe('Authentication, Sessions, CSRF & Path Security', () => {
  let env;

  before(async () => {
    env = await createIsolatedTestEnv('klaproos-auth-');
  });

  after(async () => {
    await env.cleanup();
  });

  it('requires initial setup on fresh DB, enforces scrypt setup + login, and rotates password revoking prior sessions', async () => {
    const st = await env.api('/api/admin/auth/status');
    assert.equal(st.status, 200);
    assert.equal(st.json.authenticated, false);
    assert.equal(st.json.needsInitialSetup, true);

    // Reject too-short password
    const badSetup = await env.api('/api/admin/auth/setup', {
      method: 'POST',
      body: { password: 'short' }
    });
    assert.equal(badSetup.status, 400);

    // Complete initial setup
    const setupRes = await env.api('/api/admin/auth/setup', {
      method: 'POST',
      body: { password: 'InitialAdminPass!2026' }
    });
    assert.equal(setupRes.status, 200);
    assert.equal(setupRes.json.success, true);
    assert.ok(setupRes.json.csrfToken);

    const session1Cookie = env.extractCookiePair(setupRes.setCookie);
    assert.ok(session1Cookie);

    // Second setup attempt must be blocked
    const replaySetup = await env.api('/api/admin/auth/setup', {
      method: 'POST',
      body: { password: 'AnotherPassword!2026' }
    });
    assert.equal(replaySetup.status, 403);

    // Login as second session
    const login2 = await env.api('/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'klaproos0011', password: 'InitialAdminPass!2026' }
    });
    assert.equal(login2.status, 200);
    const session2Cookie = env.extractCookiePair(login2.setCookie);
    const session2Csrf = login2.json.csrfToken;
    assert.ok(session2Cookie && session2Csrf);

    // Sessions list should show 2 active sessions
    const sessionsRes = await env.api('/api/admin/auth/sessions', {
      cookie: session2Cookie
    });
    assert.equal(sessionsRes.status, 200);
    assert.equal(sessionsRes.json.sessions.length, 2);

    // Change password from session 2 -> invalidates session 1 & rotates session 2
    const changeRes = await env.api('/api/admin/auth/change-password', {
      method: 'POST',
      cookie: session2Cookie,
      csrfToken: session2Csrf,
      body: {
        currentPassword: 'InitialAdminPass!2026',
        newPassword: 'RotatedAdminPass!2026'
      }
    });
    assert.equal(changeRes.status, 200);
    const rotatedCookie = env.extractCookiePair(changeRes.setCookie);
    const rotatedCsrf = changeRes.json.csrfToken;
    assert.ok(rotatedCookie && rotatedCsrf);

    // Session 1 must now be unauthorized
    const s1Check = await env.api('/api/admin/site-cms/dashboard', {
      cookie: session1Cookie
    });
    assert.equal(s1Check.status, 401);

    // Old password login fails; new password login succeeds and can revoke session
    const oldLogin = await env.api('/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'klaproos0011', password: 'InitialAdminPass!2026' }
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await env.api('/api/admin/auth/login', {
      method: 'POST',
      body: { username: 'klaproos0011', password: 'RotatedAdminPass!2026' }
    });
    assert.equal(newLogin.status, 200);
    const thirdCookie = env.extractCookiePair(newLogin.setCookie);

    const sessionsAfter = await env.api('/api/admin/auth/sessions', { cookie: rotatedCookie });
    const thirdSessionObj = sessionsAfter.json.sessions.find((s) => !s.isCurrent);
    assert.ok(thirdSessionObj);

    const revokeRes = await env.api(`/api/admin/auth/sessions/${encodeURIComponent(thirdSessionObj.id)}`, {
      method: 'DELETE',
      cookie: rotatedCookie,
      csrfToken: rotatedCsrf
    });
    assert.equal(revokeRes.status, 200);

    const thirdAfterRevoke = await env.api('/api/admin/reviews/stats', { cookie: thirdCookie });
    assert.equal(thirdAfterRevoke.status, 401);
  });

  it('isolates failed login lockout per IP and enforces CSRF + Origin + blocked static paths', async () => {
    const auth = await env.setupAndLogin('RotatedAdminPass!2026');

    // Attacker IP hits 10 bad attempts and gets locked (429)
    for (let i = 0; i < 10; i++) {
      const bad = await env.api('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'X-Forwarded-For': '203.0.113.55' },
        body: { username: 'klaproos0011', password: `WrongPass#${i}` }
      });
      if (i < 9) assert.equal(bad.status, 401);
      else assert.equal(bad.status, 429);
    }

    // Legitimate IP can still log in without lockout DoS
    const good = await env.api('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.12' },
      body: { username: 'klaproos0011', password: 'RotatedAdminPass!2026' }
    });
    assert.equal(good.status, 200);

    // Missing CSRF rejected
    const noCsrf = await env.api('/api/admin/site-cms/publish-all', {
      method: 'POST',
      cookie: auth.cookie
    });
    assert.equal(noCsrf.status, 403);

    // Cross-origin Origin header rejected even with valid CSRF
    const crossOrigin = await env.api('/api/admin/site-cms/publish-all', {
      method: 'POST',
      cookie: auth.cookie,
      csrfToken: auth.csrfToken,
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.equal(crossOrigin.status, 403);

    // Sensitive backend/db/docs files must return 404 via static server
    for (const sensitivePath of ['/server.js', '/data/klaproos.db', '/walkthrough.md', '/.env.example']) {
      const r = await env.api(sensitivePath);
      assert.equal(r.status, 404, `Expected 404 for ${sensitivePath}`);
    }

    // Large static HTML routes must stream completely under gzip compression
    for (const pagePath of ['/', '/fa/', '/admin/']) {
      const r = await env.api(pagePath, { headers: { 'Accept-Encoding': 'gzip, deflate' } });
      assert.equal(r.status, 200);
      assert.match(r.text, /<\/html>/i);
    }
  });
});
