# System Architecture Documentation

## Overview

Klaproos Interieur runs as a self-contained **Express 5 + Node.js (`>=22.5.0`)** full-stack application backed by built-in **`node:sqlite` (`DatabaseSync`)** storage, serving both a progressive multilingual static frontend (NL / EN / FA RTL) and a full-featured single-page **Studio CMS** under `/admin/`.

```text
Browser Client (Public Site / Admin Studio SPA)
        │
        ├── Public Pages (/index.html, /nl/*, /en/*, /fa/*, robots.txt, sitemap.xml)
        │     ├── Core static CSS & progressive JS (accordion-gallery, before-after-renderer, reviews)
        │     └── Live CMS hydration via js/cms-runtime.js -> GET /api/cms/site & /api/cms/public
        │
        ├── Express 5 App (server.js)
        │     ├── Static Asset Blocker (404 on /data, /server, /scripts, /tests, /docs, dotfiles, *.db)
        │     ├── Compression & Security Headers (CSP, X-Content-Type-Options, Referrer-Policy)
        │     ├── Clean URL Routing (/, /nl/, /en/, /fa/, /about, /service, /consultation, /admin/)
        │     ├── Public Lead APIs (POST /api/consultation, POST /api/newsletter)
        │     ├── Reviews Router (server/reviews-router.js)
        │     ├── Media & Portfolio CMS Router (server/cms-router.js)
        │     ├── Full Studio Site CMS & Backups Router (server/site-cms-router.js)
        │     └── Admin Authentication & Sessions Router (server/auth.js)
        │
        └── Persistence Layer (DATA_DIR)
              ├── klaproos.db (SQLite WAL mode: schema migrations 001–004)
              ├── uploads/ (Sharp-verified raster images served via /api/media/:filename)
              ├── backups/ (VACUUM INTO snapshots + uploaded media copies)
              └── cms-published.json (exported published site snapshot)
```

---

## Frontend Architecture

### 1. Public Website (16 HTML Pages)
- **Dutch (default)**: `/index.html`, `/about.html`, `/service.html`, `/consultation.html` and `/nl/*`
- **English**: `/en/{index,about,service,consultation}.html`
- **Persian (RTL `dir="rtl"`)**: `/fa/{index,about,service,consultation}.html`
- **SEO & Discovery**: `/robots.txt` (allows public pages, disallows `/admin/` and `/api/admin/`) and `/sitemap.xml` (lists all 16 multilingual URLs).

### 2. Progressive Hydration & Interactive Widgets
- **`js/cms-runtime.js`**:
  - Loads published configuration from `/api/cms/site?page=<key>&lang=<lang>` (or `?cmsPreview=1` using `/api/admin/site-cms/preview` when an authenticated admin opens a preview).
  - Updates SEO `<title>`, `<meta name="description">`, and OpenGraph tags.
  - Hydrates global navigation links/buttons, footer copy & links, hero/about/editorial sections, dynamic collections (`services`, `exclusions`, `process_steps`, `approach_slides`, `journey_milestones`, `philosophy_pillars`, `faqs`), focal points / `object-fit` rules, and renders any custom CMS sections.
  - Binds `#newsForm` newsletter submission to `POST /api/newsletter`.
- **`js/before-after-renderer.js` (`before-after-renderer.min.js`)**: Shared interactive Before/After drag-and-keyboard comparison slider populated dynamically from `/api/cms/public`.
- **`js/accordion-gallery.js` (`accordion-gallery.min.js`)**: Interactive category-filtered interior inspiration gallery hydrated from `/api/cms/public`.
- **`js/reviews.js` (`reviews.min.js`)**: Public client testimonials showcase, rating summary, and review submission modal integrated with `/api/reviews` and `/api/reviews/challenge`.

### 3. Studio CMS Admin Application (`/admin/`)
- **`admin/index.html` & `admin/admin.css`**: Self-contained responsive admin workspace with UI language switcher (`nl`, `en`, `fa`).
- **`admin/admin.js`**: Authentication gate (setup/login/logout), session state, CSRF header management, unsaved-change tracking, shared image uploader (`uploadImageWithProgress`), and navigation across modules.
- **`admin/admin-site-cms.js`**: Controllers for Dashboard KPIs, Page Editor & SEO/Order, Section Builder & Rich Text Editor, Dynamic Collections, Global Settings, Media Library & Focal Point Picker, Version History & Restore, Search, Leads Viewer (Consultations & Newsletter), Audit Logs, Active Sessions, Password Change, and Backup/Restore.
- **`admin/admin-gallery.js` & `admin/admin-before-after.js`**: Dedicated visual editors for gallery items and Before/After projects `01`–`12`.

---

## Backend Modules & Database Schema (`server/`)

### Database Migrations (`server/db.js`)
1. **`001_init_reviews`**: `reviews` moderation table (`PENDING`/`APPROVED`/`REJECTED`/`HIDDEN`, rating, featured/verified/demo flags), `admin_users`, `admin_sessions`, and `seed_meta`.
2. **`002_cms_gallery_before_after`**: `cms_sections`, `gallery_items`, `before_after_projects`, `media_assets`, and `cms_default_snapshots`.
3. **`003_full_site_cms`**: `cms_pages`, `cms_page_sections` (dual draft/published JSON + soft-delete + versioning), `cms_global_settings`, `cms_collections`, `cms_versions`, and `cms_media_overrides`.
4. **`004_audit_leads_extensions`**: `audit_logs`, `consultation_requests`, and `newsletter_subscribers`.

### API Endpoint Groups
- **Public Health & Leads**: `GET /api/health`, `POST /api/consultation`, `POST /api/newsletter`
- **Public CMS & Media**: `GET /api/cms/public`, `GET /api/cms/site`, `GET /api/media/:filename`
- **Public & Admin Reviews**: `GET /api/reviews`, `GET /api/reviews/challenge`, `POST /api/reviews`, `/api/admin/reviews/*`
- **Admin Auth & Sessions**: `GET /api/admin/auth/status`, `POST /api/admin/auth/setup`, `POST /api/admin/auth/login`, `POST /api/admin/auth/logout`, `POST /api/admin/auth/change-password`, `GET /api/admin/auth/sessions`, `DELETE /api/admin/auth/sessions/:id`
- **Admin Portfolio CMS**: `/api/admin/gallery/*`, `/api/admin/before-after/*`, `/api/admin/media/*`
- **Admin Full Studio CMS**: `/api/admin/site-cms/{dashboard,preview,pages,sections,globals,collections,versions,media/orphans,search,audit-logs,leads,backups,publish-all,export-published}`

---

## Build & Deployment Output

Running `npm run build`:
1. Validates syntax across all 45 JS files (`scripts/lint.js`).
2. Minifies progressive frontend modules (`js/reviews.js`, `js/before-after-renderer.js`, `js/accordion-gallery.js`) into `.min.js` counterparts.
3. Assembles clean production website assets (HTML, CSS, minified JS, `img/`, `robots.txt`, `sitemap.xml`) into `dist/` while excluding internal server source, database files, tests, and local scratch artifacts.
