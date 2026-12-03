import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createIsolatedTestEnv } from './_test_helpers.js';

describe('Reviews Public & Admin Moderation API', () => {
  let env;
  let admin;

  before(async () => {
    env = await createIsolatedTestEnv('klaproos-reviews-');
    admin = await env.setupAndLogin();
  });

  after(async () => {
    await env.cleanup();
  });

  it('serves seeded public reviews and enforces single-use HMAC math challenge on submission', async () => {
    const pubNl = await env.api('/api/reviews?lang=nl');
    assert.equal(pubNl.status, 200);
    assert.equal(pubNl.json.success, true);
    assert.ok(pubNl.json.reviews.length >= 1);
    assert.ok(pubNl.json.summary.totalCount >= 1);

    const ch = await env.api('/api/reviews/challenge');
    assert.equal(ch.status, 200);
    assert.ok(ch.json.challengeToken);
    const answer = String(ch.json.a + ch.json.b);

    // Wrong answer rejected
    const badAns = await env.api('/api/reviews', {
      method: 'POST',
      body: {
        rating: 5,
        reviewText: 'Prachtige uitvoering van onze woonkamer en perfecte afwerking.',
        customerName: 'Sofie Vermeer',
        customerCity: 'Utrecht',
        language: 'nl',
        challengeToken: ch.json.challengeToken,
        challengeAnswer: '9999'
      }
    });
    assert.equal(badAns.status, 400);

    // Valid submission enters PENDING
    const okSub = await env.api('/api/reviews', {
      method: 'POST',
      body: {
        rating: 5,
        reviewText: 'Prachtige uitvoering van onze woonkamer en perfecte afwerking.',
        customerName: 'Sofie Vermeer',
        customerCity: 'Utrecht',
        language: 'nl',
        challengeToken: ch.json.challengeToken,
        challengeAnswer: answer
      }
    });
    assert.equal(okSub.status, 201);
    const createdId = okSub.json.review.id;
    assert.equal(okSub.json.review.status, 'PENDING');

    // Replaying the same challenge token fails
    const replay = await env.api('/api/reviews', {
      method: 'POST',
      body: {
        rating: 5,
        reviewText: 'Nog een aanvraag met hetzelfde challenge token proberen.',
        customerName: 'Replay Bot',
        language: 'nl',
        challengeToken: ch.json.challengeToken,
        challengeAnswer: answer
      }
    });
    assert.equal(replay.status, 400);

    // Pending review must not appear on public feed
    const pubBefore = await env.api('/api/reviews/public?lang=nl');
    assert.equal(pubBefore.json.reviews.some((r) => r.id === createdId), false);

    // Approve & Feature via admin API
    const approveRes = await env.api(`/api/admin/reviews/${createdId}/approve`, {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.json.review.status, 'APPROVED');

    const featureRes = await env.api(`/api/admin/reviews/${createdId}/feature`, {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: { isFeatured: true }
    });
    assert.equal(featureRes.status, 200);
    assert.equal(featureRes.json.review.isFeatured, true);

    // Now visible publicly
    const pubAfter = await env.api('/api/reviews/public?lang=nl');
    assert.equal(pubAfter.json.reviews.some((r) => r.id === createdId), true);

    // Search escapes LIKE wildcards (% should NOT match everything)
    const pctSearch = await env.api('/api/admin/reviews?q=%25', { cookie: admin.cookie });
    assert.equal(pctSearch.status, 200);
    assert.equal(pctSearch.json.reviews.length, 0);

    // Bulk delete removes review cleanly
    const bulkDel = await env.api('/api/admin/reviews/bulk', {
      method: 'POST',
      cookie: admin.cookie,
      csrfToken: admin.csrfToken,
      body: { action: 'delete', ids: [createdId] }
    });
    assert.equal(bulkDel.status, 200);
    assert.equal(bulkDel.json.affected, 1);
  });
});
