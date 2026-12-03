# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| Login Rate-Limiting & Lockout | `server/auth.js` | 12 | Failed login attempts incremented a global account counter on the single admin record, allowing any unauthenticated visitor to lock out legitimate studio administrators. | Medium | Fixed | Replaced account-wide lockout with a per-IP sliding window tracker (`ipAttemptBuckets`) and added password change + active session revocation endpoints that invalidate old sessions. |
| Cross-Origin Mutation Guard | `server/auth.js` | 220 | CSRF verification validated `X-CSRF-Token` without verifying that browser `Origin` or `Referer` headers matched the serving host. | Medium | Fixed | Added timing-safe token comparison alongside `Origin` and `Referer` host verification in `requireCsrf`, paired with `HttpOnly` session cookies and `no-store` headers on admin responses. |
| Review Filter Wildcard & Replay Protection | `server/reviews-router.js` | 22 | Challenge verification and admin search filters needed explicit replay protection and SQL `LIKE` wildcard escaping. | Medium | Fixed | Enforced HMAC-SHA256 challenge signature checks with single-use consumed-nonce tracking (`usedChallengeNonces`), stripped HTML tags from review fields, and escaped `\`, `%`, and `_` in `LIKE` queries. |
| Backup & Restore Path Confinement | `server/backup-manager.js` | 97 | Restore paths and SQLite `VACUUM INTO` paths must never accept arbitrary filesystem paths or unescaped directory strings. | High | Fixed | Enforced strict regex validation (`SAFE_BACKUP_NAME_RE`), `path.resolve` boundary verification (`backupsDir + path.sep`), single-quote SQL escaping in `VACUUM INTO`, and automatic pre-restore safety snapshots. |
| Static Exposure of Data & Server Code | `server.js` | 161 | Serving the workspace root directly without path filtering would expose SQLite databases, server modules, backup directories, and dotfiles over HTTP. | High | Fixed | Added `isBlockedStaticPath` middleware blocking `/data`, `/server`, `/scripts`, `/tests`, `/docs`, dotfiles (except `.well-known`), and `*.db*` / `*.sqlite*` / `*.log` files with HTTP `404`. |
| Stale CMS Save Overwrites | `server/site-cms-router.js` | 249 | Page ordering, SEO metadata, section drafts, globals, and collection updates lacked consistent optimistic concurrency checks on all mutation routes. | Medium | Fixed | Applied `checkExpectedVersion` across section, page order, SEO, global setting, and collection item mutations returning HTTP `409` on version mismatch and logging mutations in `audit_logs`. |

### Safeguards Verified
| Area | File | How It's Protected |
| --- | --- | --- |
| Password Hashing & Secrets | `server/auth.js` | Passwords are hashed with per-user random salt using `crypto.scryptSync` and verified via `crypto.timingSafeEqual`; runtime secrets are read from `process.env` and documented cleanly in `.env.example`. |
| Parameterized Database Access | `server/db.js` | All SQL queries and filters use prepared parameterized bindings via Node built-in `node:sqlite`, eliminating string concatenation of user inputs. |
| Rich HTML & Media URL Hygiene | `server/site-cms-sanitize.js` | Server-side allowlist sanitizer removes `<script>`, `<iframe>`, `<svg>`, inline handlers, and unsafe URI schemes (`javascript:`, `data:`), while permitting only safe formatting tags and verified links. |
| Binary Upload Verification | `server/media-storage.js` | Uploads are buffered in memory (max 10 MB), inspected at pixel/container level via `sharp`, constrained to `webp`/`jpeg`/`png`/`avif`, assigned UUID filenames, and served from `UPLOADS_DIR` under strict `path.resolve` confinement. |
| Public Endpoint Abuse Controls | `server.js` | Consultation (`POST /api/consultation`), newsletter (`POST /api/newsletter`), and reviews (`POST /api/reviews`) enforce honeypot traps, per-IP rate limits, field allowlists, and HTML escaping in notification emails. |

---

## PoC Verification

### 1. Direct Access to SQLite Database or Server Files
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Sensitive File Exposure |
| Impact | High |
| Affected File | `server.js:161` |
| Test Scenario | `GET /data/klaproos.db` and `GET /server/auth.js` |

#### How It Was Fixed
Before static middleware serves any workspace asset, `isBlockedStaticPath` normalizes the request path and immediately rejects restricted directories, dotfiles, and database extensions with HTTP `404`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | `GET /data/klaproos.db` enters the request pipeline in `server.js:244` | Passed to `isBlockedStaticPath(req.path)` |
| 2 | `server.js:164-169` matches `/data` prefix and `.db` extension check | Returns `true` |
| 3 | `server.js:245-246` terminates request before `express.static` | **HTTP 404 (Handled Safely)** |

#### Conclusion
**Fix Verified** - Neither the SQLite database nor server modules can be downloaded over HTTP.

---

### 2. Unauthenticated Access & Missing CSRF on Admin Mutations
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Missing Authentication / Cross-Site Request Forgery |
| Impact | High |
| Affected File | `server/auth.js:207,220` |
| Test Scenario | `POST /api/admin/site-cms/publish-all` without session cookie or with forged `Origin` header |

#### How It Was Fixed
All `/api/admin/*` endpoints execute `requireAdmin` (validating the `HttpOnly` session cookie against SHA-256 hashed tokens in `admin_sessions`) followed by `requireCsrf` (timing-safe `X-CSRF-Token` plus `Origin`/`Referer` host verification).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Request without valid `klaproos_admin_sid` hits `requireAdmin` at `server/auth.js:207` | Session lookup returns `null` -> HTTP `401` |
| 2 | Authenticated request missing `X-CSRF-Token` or carrying mismatched `Origin` reaches `server/auth.js:220-245` | Timing-safe check or host match fails |
| 3 | Mutation blocked before handler executes | **HTTP 403 (Handled Safely)** |

#### Conclusion
**Fix Verified** - Unauthenticated or cross-origin requests cannot trigger administrative CMS mutations.

---

### 3. Path Traversal in Backup Restoration
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Directory Traversal |
| Impact | High |
| Affected File | `server/backup-manager.js:97` |
| Test Scenario | `POST /api/admin/site-cms/backups/..%2F..%2Fetc%2Fpasswd/restore` |

#### How It Was Fixed
`restoreBackup` rejects any backup identifier that fails `SAFE_BACKUP_NAME_RE` and confirms that the resolved folder remains strictly inside `getBackupsDir() + path.sep`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Backup name parameter enters `restoreBackup` at `server/backup-manager.js:97` | Trimmed string tested against `SAFE_BACKUP_NAME_RE` |
| 2 | Traversal sequences fail regex at `server/backup-manager.js:99-101` (and `path.resolve` check at line 104) | Throws `'Invalid backup name.'` |
| 3 | Router catches error and returns HTTP `400` without touching disk | **HTTP 400 (Handled Safely)** |

#### Conclusion
**Fix Verified** - Path traversal inputs cannot read or overwrite files outside the managed backups folder.

---

### 4. Script Injection in CMS Rich HTML Fields
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Unsanitized HTML Rendering |
| Impact | High |
| Affected File | `server/site-cms-sanitize.js:56` |
| Test Scenario | Saving `<p>Studio</p><script>alert(1)</script><a href="javascript:alert(2)" onclick="alert(3)">Link</a>` in a section `bodyHtml` field |

#### How It Was Fixed
Both server persistence (`sanitizeRichHtml`) and frontend hydration (`renderSanitizedRichHtml` in `js/cms-runtime.js`) enforce an explicit element and attribute allowlist.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Payload enters `sanitizeFieldValue` -> `sanitizeRichHtml` at `server/site-cms-sanitize.js:56` | `<script>` blocks are removed completely |
| 2 | `<a>` attributes are stripped except validated `href` (`sanitizeNavUrl` at line 96 replaces `javascript:` with `#`), removing `onclick` | Active code and event handlers stripped |
| 3 | Stored output resolves to safe markup `<p>Studio</p><a href="#">Link</a>` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Embedded scripts, event handlers, and unsafe link schemes are neutralized on save and render.

---

### 5. Challenge Replay & Disguised Image Uploads
#### Summary
| Field | Value |
| --- | --- |
| Issue Type | Replay Abuse & File Upload Spoofing |
| Impact | Medium |
| Affected File | `server/reviews-router.js:73`, `server/media-storage.js:62` |
| Test Scenario | Re-submitting an already used `challengeToken` to `POST /api/reviews`, or uploading an HTML/SVG payload renamed to `photo.webp` to `/api/admin/media/upload` |

#### How It Was Fixed
Math challenges embed a random nonce verified via HMAC-SHA256 and recorded in `usedChallengeNonces` on first verification; image uploads are decoded through `sharp(...).metadata()` rather than trusting MIME headers or filenames.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| --- | --- | --- |
| 1 | Replayed `challengeToken` reaches `verifyMathChallenge` at `server/reviews-router.js:102` | `usedChallengeNonces.has(parsed.nonce)` returns `true` -> HTTP `400` |
| 2 | Non-raster upload reaches `sharp(buffer).metadata()` at `server/media-storage.js:64-72` | Decoder rejects non-image or SVG format -> HTTP `400` |
| 3 | Both invalid submissions are rejected before database or file writes | **HTTP 400 (Handled Safely)** |

#### Conclusion
**Fix Verified** - One-time review challenges cannot be replayed and disguised non-image files are blocked before writing to disk.
