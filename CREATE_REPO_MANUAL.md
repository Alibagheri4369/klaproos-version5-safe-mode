# راهنمای ساخت Repository و Push به GitHub

## مرحله 1: ساخت Repository در GitHub

### گزینه A: از طریق مرورگر (آسان‌ترین راه)

1. به این آدرس بروید:
   ```
   https://github.com/new
   ```

2. اطلاعات را وارد کنید:
   - **Repository name:** `klaproosinterieur-ux`
   - **Description:** `Klaproos Interieur - Premium Interior Design Consultation Website`
   - **Visibility:** Public یا Private (انتخاب شما)
   - **⚠️ مهم:** گزینه‌های زیر را انتخاب **نکنید**:
     - ❌ Add a README file
     - ❌ Add .gitignore
     - ❌ Choose a license

3. روی دکمه **"Create repository"** کلیک کنید

4. صفحه جدیدی باز می‌شود. **هیچ دستوری را اجرا نکنید** (چون ما قبلاً repository محلی داریم)

---

### گزینه B: از طریق PowerShell (با GitHub CLI)

اگر GitHub CLI نصب شود، این دستور را اجرا کنید:

```powershell
gh repo create klaproosinterieur-ux --public --source=. --remote=origin --push
```

---

## مرحله 2: Push کردن پروژه

بعد از ساخت repository در GitHub، این دستور را در PowerShell اجرا کنید:

```powershell
cd "c:\Users\Alibexar\Downloads\klaproos org"
git push -u origin main
```

### اگر خطای Authentication گرفتید:

GitHub دیگر از password authentication پشتیبانی نمی‌کند. باید Personal Access Token (PAT) استفاده کنید:

#### ساخت Personal Access Token:

1. به این آدرس بروید:
   ```
   https://github.com/settings/tokens/new
   ```

2. اطلاعات را پر کنید:
   - **Note:** `Kiro Push Access`
   - **Expiration:** `7 days` (یا دلخواه)
   - **Select scopes:** فقط `repo` را تیک بزنید ✓

3. روی **"Generate token"** کلیک کنید

4. Token را کپی کنید (فقط یکبار نمایش داده می‌شود!)

5. هنگام push، به جای password، token را وارد کنید:
   - Username: `Alibagheri4369`
   - Password: `paste-your-token-here`

---

## مرحله 3: تأیید موفقیت

بعد از push موفق، به این آدرس بروید:
```
https://github.com/Alibagheri4369/klaproosinterieur-ux
```

باید تمام فایل‌های پروژه را ببینید (25 commit)

---

## خطاهای رایج و راه حل

### خطا: "repository not found"
- ✅ راه حل: Repository در GitHub ساخته نشده. به مرحله 1 برگردید

### خطا: "support for password authentication was removed"
- ✅ راه حل: از Personal Access Token استفاده کنید (مرحله 2 بخش Authentication)

### خطا: "Updates were rejected because the remote contains work"
- ✅ راه حل: Repository خالی نیست. یا:
  - Repository را delete کنید و دوباره بسازید
  - یا: `git pull origin main --allow-unrelated-histories` سپس push

---

## وضعیت فعلی پروژه

✅ تعداد commits: **25**
✅ Branch: **main**
✅ Remote URL: `https://github.com/Alibagheri4369/klaproosinterieur-ux.git`
✅ فایل‌های آماده: همه

---

## نکات امنیتی

🔒 **Personal Access Token را در جای امن نگه دارید**
- این token مثل password است
- در فایل‌ها کپی نکنید
- در Screenshot قرار ندهید
- بعد از استفاده می‌توانید آن را revoke کنید از:
  https://github.com/settings/tokens

---

## بعد از Push موفق

✅ Repository روی GitHub منتشر شد
✅ آماده deploy به Vercel
✅ آماده فعال‌سازی سیستم ایمیل FormSubmit

مرحله بعدی: Deploy به Vercel
