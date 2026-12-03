import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createIsolatedTestEnv } from './_test_helpers.js';

describe('Database & Media Backup / Restore Workflow', () => {
  let env;
  let admin;

  before(async () => {
    env = await createIsolatedTestEnv('klaproos-backup-');
    admin = await env.setupAndLogin();
  });

  after(async () => {
    await env.cleanup();
  });

  it('creates snapshot backups, rejects path traversal names, and cleanly restores mutated state', async () => {
    // Subscribe a lead prior to backup
    const sub1 = await env.api('/api/newsletter', {
      method: 'POST',
      body: { email: 'before-backup@example.nl', language: 'nl' }
    });
    assert.equal(sub1.status, 201);

    // Create backup snapshot
    const createRes = await env.api('/api/admin/site-cms/backups/create', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: { label: 'testsnap' }
    });
    assert.equal(createRes.status, 201);
    const backupName = createRes.json.backup.name;
    assert.match(backupName, /^klaproos-backup-/);

    // Mutate DB after backup
    const sub2 = await env.api('/api/newsletter', {
      method: 'POST',
      body: { email: 'after-backup-discarded@example.nl', language: 'en' }
    });
    assert.equal(sub2.status, 201);

    // Reject path traversal and malformed backup names
    const traversalRestore = await env.api('/api/admin/site-cms/backups/..%2Fevil/restore', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(traversalRestore.status, 404);

    const invalidNameRestore = await env.api('/api/admin/site-cms/backups/bad!name/restore', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(invalidNameRestore.status, 400);

    // Restore from the valid snapshot
    const restoreRes = await env.api(`/api/admin/site-cms/backups/${encodeURIComponent(backupName)}/restore`, {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.json.restoredName, backupName);

    // Verify DB reflects pre-mutation state
    const leads = await env.api('/api/admin/site-cms/leads', { cookie: admin.cookie });
    assert.equal(leads.status, 200);
    assert.equal(leads.json.newsletter.some((s) => s.email === 'before-backup@example.nl'), true);
    assert.equal(leads.json.newsletter.some((s) => s.email === 'after-backup-discarded@example.nl'), false);
  });
});
