# Development Guide

Guidelines for safely developing, extending, testing, and building the **Klaproos Interieur** application.

---

## Core Engineering Rules

1. **Single-Source Baselines**:
   - Portfolio gallery & Before/After defaults live in `server/cms-defaults.js` and are reconciled non-destructively in `server/cms-seed.js`.
   - Page/section/global/collection defaults live in `server/site-cms-defaults.js` and `server/site-cms-seed.js`.
   - Public interactive widgets consume live database payloads from `/api/cms/public` and `/api/cms/site`, falling back to server-rendered HTML when offline or static.

2. **Safe Rich Content & File Uploads**:
   - All CMS HTML inputs pass through `server/site-cms-sanitize.js` on write and DOM sanitization in `js/cms-runtime.js` on render.
   - Binary uploads must use `multer` + `sharp` verification in `server/media-storage.js` (`/api/media/:filename`). Never serve arbitrary user-supplied files directly from `EXPRESS_STATIC`.

3. **Respect Language & RTL Support (`nl`, `en`, `fa`)**:
   - Every CMS feature must support Dutch (`nl`), English (`en`), and Persian (`fa`, `dir="rtl"`).
   - Check both LTR (`/`, `/nl/`, `/en/`) and RTL (`/fa/`) layouts plus responsive viewports (`375px`, `768px`, `1280px`) after style or markup changes.

4. **Preserve Baseline Version Integrity**:
   - Admin APIs enforce optimistic concurrency (`expectedVersion` -> `409 VERSION_CONFLICT`). Do not bypass version checks on save handlers.

5. **Never Hardcode Credentials or Secrets**:
   - Keep `KLAPROOS_ADMIN_PASSWORD`, `SESSION_SECRET`, `EMAIL_API_KEY`, and `TURNSTILE_SECRET_KEY` out of tracked files.

---

## Development Workflows

### Run Dev Server
```bash
npm run dev
```

### Lint All Modules
```bash
npm run lint
```

### Run Isolated Integration Tests (`node:test`)
```bash
npm test
```
Tests live under `/tests/`:
- `tests/auth.test.js` — setup flow, scrypt login, per-IP lockout, password rotation & session revocation, CSRF/Origin checks, static path isolation
- `tests/reviews.test.js` — public feed, single-use HMAC math challenge, approval moderation, wildcard search escaping, bulk delete
- `tests/cms.test.js` — Before/After `04`/`05`/`07` alignment, optimistic concurrency `409`, Sharp image upload & spoofed SVG rejection, referenced media protection
- `tests/site-cms.test.js` — draft vs published isolation, rich HTML sanitization, custom sections, search, soft-delete/undelete, orphan media scan & cleanup
- `tests/api-leads.test.js` — consultation validation & SQLite lead persistence, newsletter honeypot/validation/signup, audit trail
- `tests/backup-restore.test.js` — snapshot creation, path traversal/invalid-name rejection, full database state restoration

### Build Production Bundle (`dist/`)
```bash
npm run build
```

---

## Common Extension Tasks

- **Adding a Consultation Service Option**: Update `ALLOWED_CONSULTATION_SERVICES` in `server.js` (and `api/consultation.js`), seed defaults in `server/site-cms-defaults.js`, and form options across HTML consultation pages.
- **Adding a Page Section Template**: Register the template definition in `SECTION_TEMPLATES` (`server/site-cms-defaults.js`), ensure any fields route through `server/site-cms-sanitize.js`, and verify rendering in `js/cms-runtime.js` + `admin/admin-site-cms.js`.
- **Database Schema Changes**: Add an additive, idempotent migration step in `server/db.js` (`MIGRATIONS`) and test with `npm run migrate` and `npm test`.
