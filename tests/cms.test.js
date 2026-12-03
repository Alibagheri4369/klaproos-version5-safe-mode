import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createIsolatedTestEnv } from './_test_helpers.js';

describe('Gallery, Before/After & Media Upload CMS API', () => {
  let env;
  let admin;

  before(async () => {
    env = await createIsolatedTestEnv('klaproos-cms-');
    admin = await env.setupAndLogin();
  });

  after(async () => {
    await env.cleanup();
  });

  it('verifies aligned Before & After projects 04, 05, 07 and optimistic concurrency 409 check', async () => {
    const baAdmin = await env.api('/api/admin/before-after', { cookie: admin.cookie });
    assert.equal(baAdmin.status, 200);
    assert.equal(baAdmin.json.projects.length, 12);

    const p4 = baAdmin.json.projects.find((p) => p.id === 'ba-proj-4');
    const p5 = baAdmin.json.projects.find((p) => p.id === 'ba-proj-5');
    const p7 = baAdmin.json.projects.find((p) => p.id === 'ba-proj-7');

    assert.match(p4.afterImageUrl, /project-4-after\.webp$/);
    assert.equal(p4.i18n.nl.cat, 'EETKAMER');
    assert.equal(p4.i18n.en.cat, 'DINING ROOM');
    assert.match(p5.afterImageUrl, /project-5-after\.webp$/);
    assert.equal(p5.i18n.nl.cat, 'HAL');
    assert.match(p7.afterImageUrl, /project-7-after\.webp$/);
    assert.equal(p7.i18n.nl.cat, 'WOONKAMER');

    // Update p4 once -> succeeds and increments version
    const update1 = await env.api('/api/admin/before-after/projects/ba-proj-4', {
      method: 'PUT',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: {
        expectedVersion: p4.version,
        beforeImageUrl: p4.beforeImageUrl,
        afterImageUrl: p4.afterImageUrl,
        isVisible: true,
        i18n: {
          ...p4.i18n,
          nl: { ...p4.i18n.nl, title: 'Eetkamer Test Edit' }
        }
      }
    });
    assert.equal(update1.status, 200);
    assert.equal(update1.json.project.version, p4.version + 1);

    // Update with stale expectedVersion -> 409 Conflict
    const staleUpdate = await env.api('/api/admin/before-after/projects/ba-proj-4', {
      method: 'PUT',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: {
        expectedVersion: p4.version,
        beforeImageUrl: p4.beforeImageUrl,
        afterImageUrl: p4.afterImageUrl,
        isVisible: true,
        i18n: p4.i18n
      }
    });
    assert.equal(staleUpdate.status, 409);

    // Restore project 04 back to baseline
    const restoreRes = await env.api('/api/admin/before-after/projects/ba-proj-4/restore', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.json.project.i18n.nl.title, p4.i18n.nl.title);
  });

  it('uploads valid raster images via Sharp, rejects spoofed text files, and enforces safe delete rules', async () => {
    // Reject spoofed non-image text buffer
    const fakeForm = new FormData();
    fakeForm.append('image', new Blob(['<svg onload="alert(1)"></svg>'], { type: 'image/png' }), 'spoof.png');
    fakeForm.append('purpose', 'gallery');

    const badUpload = await env.api('/api/admin/media/upload', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: fakeForm
    });
    assert.equal(badUpload.status, 400);

    // Upload genuine PNG
    const pngBuf = await env.createTinyPngBuffer();
    const okForm = new FormData();
    okForm.append('image', new Blob([pngBuf], { type: 'image/png' }), 'sample.png');
    okForm.append('purpose', 'gallery');

    const okUpload = await env.api('/api/admin/media/upload', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: okForm
    });
    assert.equal(okUpload.status, 201);
    const asset = okUpload.json.asset;
    assert.ok(asset.id && asset.url.startsWith('/api/media/'));

    // Public media route serves uploaded image with nosniff
    const mediaFetch = await env.api(asset.url);
    assert.equal(mediaFetch.status, 200);
    assert.equal(mediaFetch.headers.get('x-content-type-options'), 'nosniff');

    // Create gallery item referencing the uploaded asset
    const createItem = await env.api('/api/admin/gallery/items', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: {
        category: 'living',
        imageUrl: asset.url,
        showInAll: true,
        isVisible: true,
        i18n: {
          nl: { label: 'Test Woonkamer' },
          en: { label: 'Test Living Room' },
          fa: { label: 'نشیمن تست' }
        }
      }
    });
    assert.equal(createItem.status, 201);
    const itemId = createItem.json.item.id;

    // Deleting referenced media must fail with 409 Conflict
    const refDel = await env.api(`/api/admin/media/${encodeURIComponent(asset.id)}`, {
      method: 'DELETE',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(refDel.status, 409);

    // Delete gallery item, then delete media asset
    const delItem = await env.api(`/api/admin/gallery/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(delItem.status, 200);

    const delMedia = await env.api(`/api/admin/media/${encodeURIComponent(asset.id)}`, {
      method: 'DELETE',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(delMedia.status, 200);
  });
});
