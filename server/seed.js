import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, withTransaction } from './db.js';
import { ensureCmsSeeded } from './cms-seed.js';
import { ensureSiteCmsSeeded } from './site-cms-seed.js';

const DEMO_REVIEWS_SEED_KEY = 'reviews_demo_v1';

const DEMO_REVIEWS = [
  {
    id: 'demo-rev-nl-01',
    customerName: 'Sophie & Martijn de Vries',
    customerCity: 'Amsterdam',
    rating: 5,
    language: 'nl',
    status: 'APPROVED',
    isFeatured: 1,
    isVerified: 1,
    createdAt: '2026-01-14T11:20:00.000Z',
    reviewText: 'Klaproos Interieur heeft ons herenhuis volledig getransformeerd. De warme kalktinten, het maatwerk notenhout en het lichtplan zorgen elke dag voor rust en verfijning.'
  },
  {
    id: 'demo-rev-nl-02',
    customerName: 'Annelies Vermeulen',
    customerCity: 'Utrecht',
    rating: 5,
    language: 'nl',
    status: 'APPROVED',
    isFeatured: 0,
    isVerified: 1,
    createdAt: '2026-02-02T15:10:00.000Z',
    reviewText: 'Vanaf het eerste keukengesprek tot de eindstyling klopte elk detail. De 3D-visualisaties gaven direct vertrouwen bij het kiezen van travertin en linnen.'
  },
  {
    id: 'demo-rev-nl-03',
    customerName: 'Hendrik & Claire Bakker',
    customerCity: 'Haarlem',
    rating: 5,
    language: 'nl',
    status: 'APPROVED',
    isFeatured: 0,
    isVerified: 1,
    createdAt: '2026-02-19T09:45:00.000Z',
    reviewText: 'Zeer doordacht indelingsadvies voor onze benedenverdieping. De routing tussen eetkamer en woonkamer voelt eindelijk ruimtelijk en logisch.'
  },
  {
    id: 'demo-rev-en-01',
    customerName: 'Oliver & Hannah Bennett',
    customerCity: 'Rotterdam',
    rating: 5,
    language: 'en',
    status: 'APPROVED',
    isFeatured: 1,
    isVerified: 1,
    createdAt: '2026-01-22T14:00:00.000Z',
    reviewText: 'Atelier Klaproos balanced warmth and architectural clarity throughout our canal apartment. Every bespoke cabinet and fabric sample arrived on schedule.'
  },
  {
    id: 'demo-rev-en-02',
    customerName: 'David van der Berg',
    customerCity: 'The Hague',
    rating: 5,
    language: 'en',
    status: 'APPROVED',
    isFeatured: 0,
    isVerified: 1,
    createdAt: '2026-02-11T16:30:00.000Z',
    reviewText: 'The Home Visit Advice alone solved lighting and layout bottlenecks we had struggled with for years. Clear action plan and inspiring material pairing.'
  },
  {
    id: 'demo-rev-fa-01',
    customerName: 'نیلوفر و آرش رضایی',
    customerCity: 'Amstelveen',
    rating: 5,
    language: 'fa',
    status: 'APPROVED',
    isFeatured: 1,
    isVerified: 1,
    createdAt: '2026-01-28T13:15:00.000Z',
    reviewText: 'تیم کلاپروس اینتریور با دقت بی‌نظیر در انتخاب متریال، نورپردازی و رنگ‌های گرم، خانه ما را به فضایی آرامش‌بخش و ماندگار تبدیل کرد.'
  },
  {
    id: 'demo-rev-fa-02',
    customerName: 'سارا کاظمی',
    customerCity: 'Delft',
    rating: 5,
    language: 'fa',
    status: 'APPROVED',
    isFeatured: 0,
    isVerified: 1,
    createdAt: '2026-02-24T17:40:00.000Z',
    reviewText: 'رندرهای سه‌بعدی و راهنمای خرید کاملاً دقیق بودند و کمک کردند بدون سردرگمی کل فضای نشیمن و آشپزخانه را با هماهنگی کامل اجرا کنیم.'
  }
];

export function ensureReviewsSeeded() {
  const db = getDb();
  const alreadySeeded = db.prepare('SELECT 1 FROM seed_meta WHERE seed_key = ?').get(DEMO_REVIEWS_SEED_KEY);
  if (alreadySeeded) return;

  const now = new Date().toISOString();
  withTransaction(db, () => {
    const insertReview = db.prepare(`
      INSERT OR IGNORE INTO reviews (
        id, customer_name, customer_city, review_text, rating, language,
        status, is_featured, is_demo, is_verified, submitter_ip, created_at, updated_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'seed', ?, ?, ?)
    `);

    for (const r of DEMO_REVIEWS) {
      insertReview.run(
        r.id,
        r.customerName,
        r.customerCity,
        r.reviewText,
        r.rating,
        r.language,
        r.status,
        r.isFeatured,
        r.isVerified,
        r.createdAt,
        r.createdAt,
        r.createdAt
      );
    }

    db.prepare('INSERT OR IGNORE INTO seed_meta (seed_key, seeded_at) VALUES (?, ?)').run(
      DEMO_REVIEWS_SEED_KEY,
      now
    );
  });
}

export function ensureAllSeeded() {
  ensureCmsSeeded();
  ensureSiteCmsSeeded();
  ensureReviewsSeeded();
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  ensureAllSeeded();
  console.log('[SEED] Database initialized & all CMS / Reviews defaults seeded.');
}
