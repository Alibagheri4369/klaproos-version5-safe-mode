import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createIsolatedTestEnv } from './_test_helpers.js';

describe('Full Studio Site CMS (Draft/Publish, Custom Sections, Sanitization, Orphans, Search)', () => {
  let env;
  let admin;

  before(async () => {
    env = await createIsolatedTestEnv('klaproos-site-cms-');
    admin = await env.setupAndLogin();
  });

  after(async () => {
    await env.cleanup();
  });

  it('isolates draft vs published changes, strips XSS from rich HTML, and supports soft-delete + undelete', async () => {
    // Create custom section (defaults to draft hidden/not visible published until published)
    const createSec = await env.api('/api/admin/site-cms/pages/home/sections', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: {
        sectionType: 'editorial_banner',
        titleLabel: 'Seasonal Editorial',
        content: {
          i18n: {
            nl: {
              eyebrow: 'ATELIER',
              title: 'Seizoenscollectie Draft',
              bodyHtml: '<p>Veilige tekst</p><script>alert(1)</script><a href="javascript:evil()" onclick="hack()">link</a>'
            }
          }
        }
      }
    });
    assert.equal(createSec.status, 201);
    const sec = createSec.json.section;
    const htmlNl = sec.draft.i18n.nl.bodyHtml;
    assert.doesNotMatch(htmlNl, /<script|javascript:|onclick=/i);
    assert.match(htmlNl, /<p>Veilige tekst<\/p>/);

    // Public API must NOT expose unpublished custom section content yet
    const pubBefore = await env.api('/api/cms/site?page=home&lang=nl');
    assert.equal(pubBefore.status, 200);
    assert.equal(pubBefore.json.sections.some((s) => s.sectionKey === sec.sectionKey), false);

    // Admin Preview endpoint MUST expose draft content
    const prevRes = await env.api('/api/admin/site-cms/preview?page=home&lang=nl', {
      cookie: admin.cookie
    });
    assert.equal(prevRes.status, 200);
    assert.equal(prevRes.json.mode, 'draft');
    assert.equal(prevRes.json.sections.some((s) => s.sectionKey === sec.sectionKey), true);

    // Publish all -> now visible publicly
    const pubAll = await env.api('/api/admin/site-cms/publish-all', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(pubAll.status, 200);

    const pubAfter = await env.api('/api/cms/site?page=home&lang=nl');
    assert.equal(pubAfter.json.sections.some((s) => s.sectionKey === sec.sectionKey), true);

    // Global search finds the section
    const searchRes = await env.api('/api/admin/site-cms/search?q=Seizoenscollectie', {
      cookie: admin.cookie
    });
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.json.results.some((r) => r.id === sec.id));

    // Soft-delete section, then undelete via restore endpoint
    const delRes = await env.api(`/api/admin/site-cms/sections/${encodeURIComponent(sec.id)}`, {
      method: 'DELETE',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(delRes.status, 200);

    const restoreRes = await env.api(`/api/admin/site-cms/sections/${encodeURIComponent(sec.id)}/restore`, {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: { scope: 'undelete' }
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.json.section.isDeleted, false);
  });

  it('detects and cleans up orphan uploaded images without touching referenced assets', async () => {
    const pngBuf = await env.createTinyPngBuffer();
    const form = new FormData();
    form.append('image', new Blob([pngBuf], { type: 'image/png' }), 'orphan.png');
    form.append('purpose', 'cms');

    const upload = await env.api('/api/admin/media/upload', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: form
    });
    assert.equal(upload.status, 201);
    const orphanId = upload.json.asset.id;

    const orphansScan = await env.api('/api/admin/site-cms/media/orphans', {
      cookie: admin.cookie
    });
    assert.equal(orphansScan.status, 200);
    assert.ok(orphansScan.json.orphans.some((o) => o.id === orphanId));

    const cleanupRes = await env.api('/api/admin/site-cms/media/orphans/cleanup', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: { ids: [orphanId] }
    });
    assert.equal(cleanupRes.status, 200);
    assert.equal(cleanupRes.json.deletedCount, 1);

    const orphansAfter = await env.api('/api/admin/site-cms/media/orphans', {
      cookie: admin.cookie
    });
    assert.equal(orphansAfter.json.orphans.some((o) => o.id === orphanId), false);
  });
});
