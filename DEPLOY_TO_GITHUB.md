# 🚀 Deploy to GitHub — Step-by-Step Guide

## دستورالعمل فارسی برای Deploy کردن پروژه روی GitHub

---

## روش 1: استفاده از GitHub Web Interface (ساده‌ترین)

### مرحله 1: ساخت Repository در GitHub

1. برو به: https://github.com/new
2. تنظیمات repository:
   ```
   Repository name: klaproos-org
   Description: Premium Interior Design & Consultation System
   Visibility: Public (یا Private اگر خصوصی می‌خوای)
   
   ❌ DO NOT initialize with:
      - README (چون ما خودمون داریم)
      - .gitignore (چون ما خودمون داریم)
      - License (اختیاری)
   ```
3. کلیک **Create repository**

### مرحله 2: Connect Local Repository to GitHub

بعد از ساخت repository، GitHub یک صفحه با دستورات بهت نشون می‌ده. این دستورات رو در PowerShell اجرا کن:

```powershell
# رفتن به پوشه پروژه
cd "C:\Users\Alibexar\Downloads\klaproos org"

# افزودن GitHub remote
git remote add origin https://github.com/YOUR_USERNAME/klaproos-org.git

# تنظیم branch اصلی
git branch -M main

# Push کردن همه commits
git push -u origin main
```

**⚠️ مهم:** جایگزین کن `YOUR_USERNAME` با username واقعی GitHub خودت!

### مرحله 3: تأیید موفقیت

بعد از اجرا، برو به:
```
https://github.com/YOUR_USERNAME/klaproos-org
```

باید تمام فایل‌ها رو ببینی! 🎉

---

## روش 2: استفاده از GitHub CLI (اگر نصب کردی)

```powershell
# رفتن به پوشه پروژه
cd "C:\Users\Alibexar\Downloads\klaproos org"

# Login به GitHub
gh auth login

# ساخت repository و push
gh repo create klaproos-org --public --source=. --remote=origin --push

# یا برای private repository:
gh repo create klaproos-org --private --source=. --remote=origin --push
```

---

## تست اینکه Successfully Push شده

```powershell
# بررسی remote
git remote -v

# باید ببینی:
# origin  https://github.com/YOUR_USERNAME/klaproos-org.git (fetch)
# origin  https://github.com/YOUR_USERNAME/klaproos-org.git (push)

# بررسی آخرین commit
git log --oneline -5
```

---

## مرحله بعدی: Deploy به Vercel

### روش 1: Vercel Dashboard (ساده)

1. برو به: https://vercel.com/
2. کلیک **Import Project**
3. انتخاب **Import Git Repository**
4. Connect کن GitHub account خودت
5. انتخاب کن `klaproos-org`
6. تنظیمات:
   ```
   Framework Preset: Other
   Build Command: (خالی بذار)
   Output Directory: (خالی بذار)
   Install Command: (خالی بذار)
   ```
7. کلیک **Deploy**

### روش 2: Vercel CLI

```powershell
# نصب Vercel CLI (اگر نصب نیست)
npm install -g vercel

# Login
vercel login

# Link کردن project
vercel link

# Deploy
vercel --prod
```

### تنظیم Environment Variables در Vercel

بعد از اولین deploy، برو به:
```
https://vercel.com/YOUR_USERNAME/klaproos-org/settings/environment-variables
```

و این متغیرها رو اضافه کن:

| Name | Value | Environment |
|------|-------|-------------|
| TURNSTILE_SECRET_KEY | your_turnstile_secret | Production, Preview, Development |
| EMAIL_API_KEY | re_your_resend_api_key | Production, Preview, Development |
| EMAIL_FROM | noreply@klaproosinterieur.nl | Production, Preview, Development |
| CONTACT_TO_EMAIL | klaproosinterieur@gmail.com | Production, Preview, Development |

**⚠️ هشدار امنیتی:**
- هرگز این کلیدها رو توی کد قرار نده
- هرگز توی Git commit نکن
- فقط در Vercel Dashboard تنظیم کن

### Redeploy بعد از تنظیم Variables

```powershell
vercel --prod
```

یا از Vercel Dashboard: **Deployments** → **...** → **Redeploy**

---

## تست نهایی

### 1. بررسی Website

باز کن deployed URL (مثلاً `https://klaproos-org.vercel.app`)

### 2. تست Consultation Form

1. برو به `/consultation.html`
2. فرم رو پر کن
3. Turnstile رو complete کن
4. Submit کن
5. بررسی کن email رسید یا نه

### 3. بررسی Email

برو به `klaproosinterieur@gmail.com` و بررسی کن که:
- ✅ Email با طراحی premium رسیده
- ✅ تمام اطلاعات فرم موجود است
- ✅ Reply-To روی email مشتری set شده
- ✅ Request ID منحصر به فرد است (KL-2026-XXXXXX)

---

## مشکلات متداول

### "fatal: remote origin already exists"

```powershell
# حذف remote قبلی
git remote remove origin

# اضافه کردن remote جدید
git remote add origin https://github.com/YOUR_USERNAME/klaproos-org.git
```

### "error: failed to push some refs"

```powershell
# Pull کردن تغییرات remote (اگر هست)
git pull origin main --allow-unrelated-histories

# سپس push
git push -u origin main
```

### "Permission denied (publickey)"

دو راه حل:
1. استفاده از HTTPS به جای SSH:
   ```powershell
   git remote set-url origin https://github.com/YOUR_USERNAME/klaproos-org.git
   ```

2. یا setup کردن SSH key:
   - Follow: https://docs.github.com/en/authentication/connecting-to-github-with-ssh

### ".env فایل push شده!"

```powershell
# حذف از Git
git rm --cached .env
git rm --cached .env.local

# اطمینان از وجود در .gitignore
echo ".env" >> .gitignore
echo ".env.local" >> .gitignore

# Commit
git add .gitignore
git commit -m "security: remove .env files"
git push
```

**سپس در GitHub:**
- Settings → Security → Secrets → حذف کلیدها از commits قدیمی
- یا اگر expose شده: **تغییر دادن کلیدها** در Cloudflare و Resend

---

## چک‌لیست نهایی

قبل از announce کردن پروژه:

- [ ] Repository روی GitHub موجود است
- [ ] README.md درست نمایش می‌شود
- [ ] هیچ فایل `.env` commit نشده
- [ ] Project روی Vercel deploy شده
- [ ] Environment variables تنظیم شده
- [ ] Domain (اگر داری) connect شده
- [ ] SSL certificate فعال است (Vercel خودکار فعال می‌کنه)
- [ ] Consultation form کار می‌کند
- [ ] Email delivery تست شده
- [ ] Turnstile verification کار می‌کند
- [ ] Mobile responsive است
- [ ] همه لینک‌ها کار می‌کنند

---

## لینک‌های مفید

- **GitHub Repo:** `https://github.com/YOUR_USERNAME/klaproos-org`
- **Vercel Dashboard:** `https://vercel.com/dashboard`
- **Vercel Logs:** `https://vercel.com/YOUR_USERNAME/klaproos-org/logs`
- **Resend Dashboard:** `https://resend.com/dashboard`
- **Cloudflare Dashboard:** `https://dash.cloudflare.com/`

---

## 🎉 تبریک!

پروژه‌ت حالا روی GitHub و Vercel deploy شده!

**Public URL:**
```
https://klaproos-org.vercel.app
یا
https://your-custom-domain.com
```

**بعدی چیه؟**

1. ✅ Monitor email delivery
2. ✅ Collect user feedback
3. ✅ Add Google Analytics (optional)
4. ✅ Setup custom domain
5. ✅ Share with client/team

---

**تاریخ:** 2026-10-04  
**وضعیت:** Ready for Deployment 🚀
