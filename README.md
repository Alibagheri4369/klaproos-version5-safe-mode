# Klaproos Interieur

> Multilingual Interior Design & Bespoke Consultation Platform (NL / EN / FA) with Full Studio CMS & SQLite Persistence

## Overview

Klaproos Interieur is a full-stack Node.js and Express 5 web application combining a trilingual editorial website (Dutch, English, and RTL Persian) with a built-in administrative CMS (`/admin/`) backed by Node's native `node:sqlite` database, automated media processing (`sharp`), review moderation, lead tracking, and atomic snapshot backups.

---

## Key Capabilities

### 1. Multilingual Public Website (`nl`, `en`, `fa` RTL)
- **16 Static/CMS-Hydrated Pages**:
  - Dutch (root default & localized): `/`, `/about.html`, `/service.html`, `/consultation.html` and `/nl/*`
  - English: `/en/`, `/en/about.html`, `/en/service.html`, `/en/consultation.html`
  - Persian (`dir="rtl"`): `/fa/`, `/fa/about.html`, `/fa/service.html`, `/fa/consultation.html`
- **Live CMS Hydration (`/js/cms-runtime.js`)**: Automatically hydrates global settings, header/footer navigation, hero/editorial sections, dynamic collections (services, process steps, milestones, philosophy pillars, exclusions, FAQs), SEO metadata, custom created sections, gallery (`accordion-gallery`), interactive before/after comparisons (`before-after-renderer`), and customer reviews (`js/reviews.js`).
- **Draft Preview Mode**: Supports live draft previews via `/consultation.html?cmsPreview=1` (and other pages) for authenticated studio admins without affecting public visitors.
- **Consultation & Newsletter APIs**: Validated `POST /api/consultation` (with optional Resend transactional emails + SQLite lead persistence) and `POST /api/newsletter` endpoints.

### 2. Full Studio Admin CMS (`/admin/`)
- **Site CMS**: Live dashboard KPIs, global studio/contact/header/footer settings, page SEO + section ordering, custom section builder & rich text editor, dynamic collections management, centralized media library with visual focal-point picker and orphan cleanup, version history with 1-click draft restore, global search, and atomic `Publish All`.
- **Portfolio & Before/After Editors**: Visual editors for the inspiration gallery (`gallery_items`) and interactive Before & After comparison showcase (`before_after_projects` 01–12) with independent before/after/thumbnail image uploads, per-item baseline snapshot restore, and optimistic concurrency (`expectedVersion`).
- **Reviews Moderation**: Public review submissions protected by single-use HMAC math challenge (or Cloudflare Turnstile), searchable/filterable moderation queue (`PENDING`, `APPROVED`, `REJECTED`, `HIDDEN`), featured flags, and bulk moderation actions.
- **Operations & Security**: Leads viewer (consultations & newsletter subscribers), audit log trail, active session management, password rotation, and 1-click database/uploads backup & restore.

---

## Requirements

- **Node.js**: `>= 22.5.0` (uses built-in `node:sqlite` `DatabaseSync` and `node:test`)
- **npm**: `>= 10.x`

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment configuration template (optional overrides)
cp .env.example .env

# 3. Apply SQLite migrations and baseline seed data
npm run migrate

# 4. Start the Express server on port 3000
npm run dev
```

Visit:
- **Website (NL default)**: `http://localhost:3000/`
- **English / Persian**: `http://localhost:3000/en/` · `http://localhost:3000/fa/`
- **Admin Studio CMS**: `http://localhost:3000/admin/` (username: `klaproos0011`)

> On first launch without `KLAPROOS_ADMIN_PASSWORD` configured in the environment, `/admin/` prompts to initialize the administrator password before logging in.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express 5 server on port `3000` (`PORT=3000 node server.js`) |
| `npm start` | Start production server (`node server.js`) |
| `npm run migrate` | Initialize/upgrade SQLite schema migrations (`001`–`004`) and baseline seeds non-destructively |
| `npm run db:seed` | Run idempotent baseline seeding (`server/seed.js`) |
| `npm run lint` | Syntax-check all server, script, frontend JS, admin JS, and test files |
| `npm test` | Run automated integration tests via Node's native `node:test` runner |
| `npm run build` | Lint, minify frontend scripts, and build static/bundle output into `dist/` |
| `npm run backup` | Create an atomic SQLite + uploaded media snapshot in `data/backups/` |
| `npm run restore` | Restore from a named backup snapshot (`node scripts/restore.js <backup-name>`) |

---

## Project Layout

```text
├── server.js                    # Express 5 app, routing, security headers, leads & static serving
├── server/
│   ├── db.js                    # node:sqlite DatabaseSync connection, WAL mode & migrations 001–004
│   ├── auth.js                  # Scrypt auth, HMAC session cookies, per-IP rate limiting, CSRF & sessions
│   ├── cms-router.js            # Gallery, Before/After & /api/media upload/delivery endpoints
│   ├── cms-defaults.js          # Baseline Gallery & Before/After portfolio defaults (NL/EN/FA)
│   ├── cms-seed.js              # Non-destructive baseline & v2 snapshot synchronization
│   ├── site-cms-router.js       # Full Studio CMS API (pages, sections, globals, collections, backups, leads)
│   ├── site-cms-defaults.js     # Full Studio defaults & core section templates
│   ├── site-cms-seed.js         # Page/section/global/collection baseline seeding & disk snapshot export
│   ├── site-cms-sanitize.js     # Strict rich HTML allowlist & URL sanitizer
│   ├── reviews-router.js        # Public review feed, single-use math challenge & moderation CRUD
│   ├── media-storage.js         # Sharp pixel verification, WebP/PNG storage & media reference scanning
│   ├── backup-manager.js        # VACUUM INTO snapshots & path-confined restore manager
│   ├── compression.js           # Response gzip/brotli compression middleware
│   └── seed.js                  # Unified database seed runner
├── admin/                       # Admin Studio CMS SPA (/admin/)
├── js/                          # Public frontend scripts (cms-runtime.js, reviews.js, before-after-renderer.js, ...)
├── css/                         # Design system & layout styles (RTL + responsive)
├── nl/ en/ fa/                  # Localized HTML pages
├── scripts/                     # Lint, migrate, build, backup & restore utilities
├── tests/                       # Isolated Node integration tests (auth, reviews, cms, site-cms, leads, backup)
├── robots.txt & sitemap.xml     # Search crawler directives & multilingual URL index
└── docs/                        # Architecture, Setup, Development & Security documentation
```

---

## Business Contact Information

- **Brand**: Klaproos Interieur (KVK: `42216254`)
- **Email**: `klaproosinterieur@gmail.com`
- **Phone**: `+31 6 45 96 86 33`
- **Response Window**: Within two business days (*binnen twee werkdagen*)
- **Website**: `https://klaproosinterieur.nl`
