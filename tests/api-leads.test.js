import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createIsolatedTestEnv } from './_test_helpers.js';

describe('Public Consultation & Newsletter Lead Persistence', () => {
  let env;
  let admin;

  before(async () => {
    env = await createIsolatedTestEnv('klaproos-leads-');
    admin = await env.setupAndLogin();
  });

  after(async () => {
    await env.cleanup();
  });

  it('validates and persists consultation requests and records audit trail', async () => {
    const invalid = await env.api('/api/consultation', {
      method: 'POST',
      body: {
        name: 'A',
        phone: '12',
        email: 'not-an-email',
        service: 'Unknown',
        projectDescription: 'short'
      }
    });
    assert.equal(invalid.status, 400);

    const valid = await env.api('/api/consultation', {
      method: 'POST',
      body: {
        name: 'Emma de Vries',
        phone: '+31 6 12345678',
        email: 'emma@example.nl',
        service: 'Complete Room',
        contactMethod: 'email',
        budget: '€5.000 - €10.000',
        timing: 'Binnen 3 maanden',
        projectDescription: 'Volledig interieurontwerp voor onze nieuwe woonkamer in Haarlem.',
        source: 'consultation-page'
      }
    });
    assert.equal(valid.status, 201);
    assert.equal(valid.json.success, true);
    assert.match(valid.json.requestRef, /^KL-\d{4}-[A-F0-9]{6}$/);

    const leads = await env.api('/api/admin/site-cms/leads', { cookie: admin.cookie });
    assert.equal(leads.status, 200);
    assert.ok(leads.json.consultations.some((c) => c.email === 'emma@example.nl' && c.requestRef === valid.json.requestRef));

    const logs = await env.api('/api/admin/site-cms/audit-logs', { cookie: admin.cookie });
    assert.equal(logs.status, 200);
    assert.ok(logs.json.logs.some((l) => l.action === 'consultation_submitted'));
  });

  it('validates honeypot & email on newsletter signup and persists subscribers', async () => {
    const bot = await env.api('/api/newsletter', {
      method: 'POST',
      body: { email: 'bot@example.com', website: 'https://spam.example' }
    });
    assert.equal(bot.status, 400);

    const badEmail = await env.api('/api/newsletter', {
      method: 'POST',
      body: { email: 'invalid-email', language: 'nl' }
    });
    assert.equal(badEmail.status, 400);

    const okSub = await env.api('/api/newsletter', {
      method: 'POST',
      body: { email: 'lezer@klaproos-test.nl', language: 'nl' }
    });
    assert.equal(okSub.status, 201);
    assert.equal(okSub.json.subscribed, true);

    const leads = await env.api('/api/admin/site-cms/leads', { cookie: admin.cookie });
    assert.equal(leads.status, 200);
    assert.ok(leads.json.newsletter.some((s) => s.email === 'lezer@klaproos-test.nl'));
  });
});
