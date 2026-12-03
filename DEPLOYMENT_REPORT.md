# گزارش عیب‌یابی و اصلاح Deployment

## تاریخ: 15 اکتبر 2026

## مشکل اصلی شناسایی شده

دیپلوی اول با دستور `wrangler pages deploy .` انجام شد که **تمام فایل‌های پروژه** شامل:
- `.agents/` (913 فایل)
- `node_modules/`
- `src/`
- فایل‌های توسعه و documentation

را به Production آپلود کرد، در حالی که فقط باید فایل‌های HTML, CSS, JS, تصاویر و فایل‌های استاتیک دیپلوی می‌شدند.

## راه‌حل اعمال شده

### 1. ایجاد پوشه `dist` برای Build
- فقط فایل‌های ضروری را در `dist/` کپی می‌کنیم
- شامل: HTML files, css/, js/, img/, en/, fa/, nl/, _headers, robots.txt, sitemap.xml

### 2. ساخت اسکریپت خودکار `deploy.ps1`
```powershell
# پاک کردن dist
Remove-Item -Path "dist" -Recurse -Force
New-Item -ItemType Directory -Path "dist" -Force

# کپی فایل‌های لازم
Copy-Item "*.html" -Destination "dist/" -Exclude "test-*.html"
Copy-Item "css" -Destination "dist/css" -Recurse
Copy-Item "js" -Destination "dist/js" -Recurse  
Copy-Item "img" -Destination "dist/img" -Recurse
Copy-Item "en" -Destination "dist/en" -Recurse
Copy-Item "fa" -Destination "dist/fa" -Recurse
Copy-Item "nl" -Destination "dist/nl" -Recurse
Copy-Item "_headers" -Destination "dist/"
Copy-Item "robots.txt" -Destination "dist/"
Copy-Item "sitemap.xml" -Destination "dist/"

# دیپلوی
wrangler pages deploy dist --project-name=klaproos-interieur --branch=main
```

### 3. بهبود تنظیمات
- اضافه کردن `.cfignore` برای Cloudflare
- به‌روزرسانی `wrangler.toml` با `pages_build_output_dir = "dist"`
- به‌روزرسانی `.gitignore` برای ignore کردن `dist/`

### 4. اصلاح مسیر تصویر Hero
- تصویر `Serene Curved Mediterranean Living Room.png` را از root به `img/` منتقل کردیم
- مسیرها در `en/about.html`, `fa/about.html`, `nl/about.html` به `../img/...` تغییر یافت

## نتایج Deployment

### دیپلوی اول (مشکل‌دار)
- Deployment ID: `46d1c52a`
- فایل‌های آپلود شده: **912 فایل** ❌
- شامل فایل‌های غیرضروری

### دیپلوی دوم (اصلاح شده) 
- Deployment ID: `26960bdb`
- فایل‌های آپلود شده: **104 فایل** ✅
- فقط فایل‌های استاتیک

### دیپلوی نهایی
- Deployment ID: `b19f8535`
- Commit: `d8a504d`
- وضعیت: Production
- لینک: https://b19f8535.klaproos-interieur.pages.dev

## مشکل باقیمانده

⚠️ **HTML فایل‌های about.html در Production هنوز بخش Hero با تصویر پس‌زمینه را ندارند**

علت احتمالی:
1. Cloudflare Pages از نسخه قدیمی HTML استفاده می‌کند (قبل از تغییرات hero)
2. مشکل Cache در Cloudflare
3. فایل‌های dist در زمان build قدیمی بودند

## اقدامات بعدی مورد نیاز

1. ✅ تأیید محتوای `dist/fa/about.html` - **تأیید شد، فایل صحیح است**
2. ❌ پاک کردن Cache Cloudflare  
3. ❌ Force rebuild تمام فایل‌ها
4. ❌ بررسی اینکه آیا custom domain (klaproosinterieur.nl) به deployment صحیح اشاره دارد

## دستورات مفید

```powershell
# دیپلوی دستی
.\deploy.ps1

# بررسی deployments
wrangler pages deployment list --project-name=klaproos-interieur

# مشاهده لاگ‌ها
wrangler pages deployment tail
```

## فایل‌های تغییر یافته

1. `en/about.html` - اضافه شدن hero section با تصویر تمام صفحه
2. `fa/about.html` - اضافه شدن hero section با تصویر تمام صفحه  
3. `nl/about.html` - اضافه شدن hero section با تصویر تمام صفحه
4. `img/Serene Curved Mediterranean Living Room.png` - تصویر جدید hero
5. `wrangler.toml` - اضافه شدن `pages_build_output_dir`
6. `.cfignore` - فایل جدید برای ignore کردن فایل‌های غیرضروری
7. `deploy.ps1` - اسکریپت خودکار deployment

## Git Commits

- `af9aca5` - اولین commit با تمام فایل‌ها
- `c75e666` - انتقال تصویر به img و اضافه کردن .cfignore  
- `d8a504d` - اضافه کردن deploy.ps1 و تنظیمات build

## وضعیت نهایی

🟡 **نیازمند بررسی بیشتر** - دیپلوی انجام شده اما HTML به‌روز نیست
