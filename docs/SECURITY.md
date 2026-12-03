# Security Documentation

## Overview

This document describes the concrete security controls implemented across **Klaproos Interieur** (`server.js` and `server/*`) covering administrative authentication, session management, request integrity, input validation, binary media handling, static file isolation, and database backups.

---

## 1. Authentication & Session Controls (`server/auth.js`)

- **Password Storage**: Administrator credentials in `admin_users` use unique per-record cryptographic salts with `crypto.scryptSync` and constant-time digest comparison via `crypto.timingSafeEqual`. No plaintext default admin passwords are stored in the repository.
- **Session Cookies**: Authenticated sessions issue random 32-byte tokens stored as SHA-256 digests in `admin_sessions`. Cookies are flagged `HttpOnly`, `SameSite=Lax`, and `Secure` in production (`NODE_ENV=production`).
- **Per-IP Rate Limiting & Lockout**: Failed login attempts are tracked per client IP via a sliding window (`ipAttemptBuckets`) rather than an account-wide lock counter, blocking brute-force attempts with HTTP `429` without allowing unauthenticated visitors to lock out legitimate administrators.
- **Password Rotation & Session Revocation**: `POST /api/admin/auth/change-password` enforces minimum complexity, re-hashes the new secret, and invalidates existing sessions. Active sessions can also be inspected and revoked via `GET /api/admin/auth/sessions` and `DELETE /api/admin/auth/sessions/:id`.

---

## 2. CSRF & Cross-Origin Protection (`server/auth.js`)

- All state-changing `/api/admin/*` endpoints execute `requireAdmin` followed by `requireCsrf`.
- `requireCsrf` checks:
  1. Browser `Origin` (or `Referer` fallback) host equality against the request host (`X-Forwarded-Host` / `Host`), rejecting mismatched cross-origin callers with HTTP `403`.
  2. Timing-safe equality between the per-session CSRF token and the `X-CSRF-Token` request header.

---

## 3. Static Exposure & HTTP Headers (`server.js`)

- **`isBlockedStaticPath` Middleware**: Before serving static assets, incoming paths are normalized and URL-decoded; requests targeting `..`, `/data`, `/server`, `/scripts`, `/tests`, `/docs`, `/node_modules`, dotfiles (other than `.well-known`), or `*.db*` / `*.sqlite*` / `*.log` files terminate immediately with HTTP `404`.
- **Response Security Headers**:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - Strict `Content-Security-Policy` (`default-src 'self'`, `base-uri 'self'`, `form-action 'self'`, controlled `frame-ancestors`)
  - `Cache-Control: no-store, no-cache, must-revalidate` on `/admin` and `/api/admin/*` routes.

---

## 4. Input Validation, Rich HTML & Database Safety

- **Parameterized Queries**: Every database query in `server/db.js`, `server/auth.js`, `server/reviews-router.js`, `server/cms-router.js`, `server/site-cms-router.js`, and `server.js` uses prepared statements (`node:sqlite`) with positional parameter bindings. Admin search filters escape `%`, `_`, and `\` before `LIKE ... ESCAPE '\'`.
- **Strict Rich HTML Sanitization (`server/site-cms-sanitize.js`)**:
  - CMS fields containing HTML pass through an explicit tag/attribute allowlist that strips `<script>`, `<iframe>`, `<svg>`, `<object>`, event attributes (`on*`), inline styles, and unsafe link schemes (`javascript:`, `data:`, `vbscript:`).
  - Public hydration in `js/cms-runtime.js` re-sanitizes rich HTML through a live DOM node filter before DOM insertion.
- **Email HTML Escaping (`server.js`)**: Notification emails generated for `POST /api/consultation` escape all HTML special characters before formatting.
- **Optimistic Concurrency**: Admin CMS updates validate `expectedVersion` and reject conflicting stale edits with HTTP `409 VERSION_CONFLICT`.

---

## 5. Binary Upload Verification & Reference Safety (`server/media-storage.js`)

- Image uploads (`POST /api/admin/media/upload`) are buffered in memory (`multer`, max `10 MB`, 1 file per request) and inspected at pixel/container level via `sharp(...).metadata()`.
- Non-raster payloads (HTML, text, SVG, executable files disguised with image extensions) are rejected with HTTP `400` prior to any disk write.
- Accepted formats (`jpeg`, `png`, `webp`, `avif`) are stored under generated UUID filenames inside `UPLOADS_DIR`, served with `X-Content-Type-Options: nosniff`, and prevented from deletion (`409`) while still referenced by gallery, Before/After, or Site CMS records.

---

## 6. Anti-Abuse & Operational Safeguards

- **Single-Use Math Challenge & Turnstile (`server/reviews-router.js`, `server.js`)**: Public review submissions verify either Cloudflare Turnstile or a single-use HMAC-SHA256 signed math challenge whose nonce is recorded (`usedChallengeNonces`) on verification to prevent token replay. Public consultation, newsletter, and review routes also enforce honeypot fields and per-IP sliding rate limits.
- **Backup & Restore Confinement (`server/backup-manager.js`)**: Backup snapshot identifiers are checked against `SAFE_BACKUP_NAME_RE` and verified with `path.resolve` inside `getBackupsDir()`. `VACUUM INTO` escapes target file paths safely and restores always capture a pre-restore safety snapshot first.
- **Audit Logging**: Login events, password rotations, session revocations, leads, review moderation, CMS edits/publishes, orphan media cleanups, and backup operations are recorded in `audit_logs`.
