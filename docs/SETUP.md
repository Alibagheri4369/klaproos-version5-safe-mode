# Setup Guide

Step-by-step instructions to configure, initialize, run, and back up the **Klaproos Interieur** full-stack application locally or in production.

---

## Prerequisites

- **Node.js**: `>= 22.5.0` (required for built-in `node:sqlite` and `node:test`)
- **npm**: `>= 10.0.0`
- **Optional External Accounts** (for production email delivery and bot protection):
  - **Resend** (`https://resend.com`) — transactional email delivery for consultation requests
  - **Cloudflare Turnstile** (`https://dash.cloudflare.com/`) — CAPTCHA verification on public consultation and review forms (when omitted locally, review submission falls back to an HMAC-signed math challenge)

---

## 1. Install Dependencies

```bash
npm install
```

Verify your Node version meets the minimum requirement:

```bash
node --version   # Expect v22.5.0+
```

---

## 2. Configure Environment Variables

Copy `.env.example` into `.env` (gitignored):

```bash
cp .env.example .env
```

### Supported Variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `3000` | HTTP port bound by Express (`0.0.0.0`) |
| `NODE_ENV` | No | `development` | Enables `Secure` cookie flag in `production` |
| `DATA_DIR` | No | `data` | Directory holding `klaproos.db`, `uploads/`, `backups/`, and exported published CMS JSON |
| `KLAPROOS_DB_PATH` | No | `<DATA_DIR>/klaproos.db` | Explicit SQLite file path override |
| `KLAPROOS_UPLOADS_DIR` | No | `<DATA_DIR>/uploads` | Explicit uploaded media storage directory |
| `KLAPROOS_ADMIN_PASSWORD` | Prod rec. | *(unset locally)* | Pre-configured administrator password; when unset locally, `/admin/` prompts interactive first-run setup |
| `SESSION_SECRET` | Prod rec. | *(ephemeral fallback)* | Persistent HMAC secret used for session signing and math-challenge nonces across restarts |
| `TURNSTILE_SITE_KEY` | No | `""` | Cloudflare Turnstile public site key |
| `TURNSTILE_SECRET_KEY` | No | `""` | Cloudflare Turnstile private verification secret |
| `EMAIL_API_KEY` | No | `""` | Resend API key; when unset, consultation requests still persist in SQLite (`emailSent: false`) |
| `EMAIL_FROM` | No | `noreply@klaproosinterieur.nl` | Sender address verified in Resend |
| `CONTACT_TO_EMAIL` | No | `klaproosinterieur@gmail.com` | Destination inbox for consultation notifications |

---

## 3. Initialize Database & Seed Baselines

Run schema migrations (`001`–`004`) and populate non-destructive baseline defaults (reviews, 25 gallery items, 12 Before & After projects, 4 CMS pages, 23 core sections, global settings, and collections):

```bash
npm run migrate
```

Re-running `npm run migrate` or `npm run db:seed` preserves user-modified records (`version > 1`) while ensuring newly added baseline tables or defaults exist.

---

## 4. Run Locally

```bash
npm run dev
```

Application endpoints:
- **Default Homepage (NL)**: `http://localhost:3000/`
- **Localized Routes**: `/nl/`, `/en/`, `/fa/` (RTL)
- **Consultation Page**: `/consultation` (or `/en/consultation.html`, `/fa/consultation.html`)
- **Admin Studio CMS**: `http://localhost:3000/admin/` (username: `klaproos0011`)
- **Health Check**: `GET /api/health`

---

## 5. Run Linting, Automated Tests & Production Build

```bash
# Syntax-check all JavaScript modules
npm run lint

# Run isolated integration tests across auth, reviews, CMS, leads & backup/restore
npm test

# Build minified frontend scripts and complete production output into dist/
npm run build
```

All tests create isolated temporary directories via `os.tmpdir()` and leave `data/klaproos.db` untouched.

---

## 6. Database Backups & Restore

Create an atomic SQLite snapshot (`VACUUM INTO`) plus uploaded media files inside `<DATA_DIR>/backups/`:

```bash
npm run backup
```

Restore from an existing snapshot (automatically captures a pre-restore safety backup first):

```bash
npm run restore -- <backup-directory-name>
```

Backups can also be created and restored directly inside `/admin/` under the **Backups & Security** panel.
