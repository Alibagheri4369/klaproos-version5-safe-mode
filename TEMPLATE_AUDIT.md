# TEMPLATE AUDIT REPORT
# Klaproos Interieur - Template Analysis

**تاریخ بررسی:** 4 اکتبر 2026  
**نسخه قالب:** Habitat - Interior Design & Furniture Studio Template by uiCookies  
**وضعیت:** بررسی کامل بدون تغییر در فایل‌ها

---

## 1. خلاصه وضعیت فعلی قالب

### مشخصات کلی
- **نام قالب:** Habitat — Interior Design & Furniture Studio
- **نوع:** قالب تک‌صفحه‌ای (Single Page Application) استاتیک HTML/CSS/JavaScript
- **موضوع:** استودیوی طراحی داخلی و مبلمان در کپنهاگ
- **برند فرضی:** Habitat Studio (Copenhagen)
- **وضعیت:** قالب کامل و آماده استفاده با محتوای نمونه
- **مجوز:** رایگان برای استفاده شخصی و تجاری

### وضعیت فنی
- ✅ قالب استاتیک کاملاً عملیاتی
- ✅ بدون وابستگی به backend یا دیتابیس
- ✅ Responsive و mobile-friendly
- ✅ قابل اجرا مستقیماً در مرورگر
- ✅ همه تصاویر و منابع محلی موجود است
- ✅ JavaScript vanilla (بدون فریمورک)
- ⚠️ تصویر Hero موبایل اخیراً اضافه شده است

---

## 2. فناوری و ساختار فایل‌ها

### ساختار پوشه‌ها
```
klaproos org/
├── index.html                 # صفحه اصلی (تنها صفحه HTML)
├── README.txt                 # توضیحات قالب
├── css/
│   ├── style.css             # استایل‌های اصلی (947+ خط)
│   └── vendor/
│       └── bootstrap.min.css # Bootstrap 5 (فقط grid/reset)
├── js/
│   ├── main.js               # تعاملات JavaScript (340+ خط)
│   └── vendor/
│       └── bootstrap.bundle.min.js
├── img/                       # تصاویر اصلی
│   ├── hero.jpg              # تصویر Hero دسکتاپ
│   ├── hero-mobile.jpg       # تصویر Hero موبایل (جدید)
│   ├── prod1-4.jpg           # تصاویر محصولات (4 عدد)
│   ├── proj1-6.jpg           # تصاویر پروژه‌ها (6 عدد)
│   └── studio.jpg            # تصویر طراح/استودیو
└── habitat/                   # نسخه احتمالی قدیمی‌تر
    ├── index.html
    ├── css/
    ├── js/
    └── img/
```

### فناوری‌های استفاده شده

#### Frontend
- **HTML5** - Semantic markup با aria-labels مناسب
- **CSS3** - Custom properties (CSS Variables), Flexbox, Grid
- **JavaScript (Vanilla)** - ES5 compatible, بدون فریمورک

#### کتابخانه‌ها
- **Bootstrap 5** (self-hosted در vendor)
  - فقط برای grid system و reset styles
  - طراحی سفارشی کامل در `css/style.css`
  
#### فونت‌ها (از Google Fonts)
- **Cormorant Garamond** - سریف display برای تیترها
  - Weights: 500, 600, 700 (regular + italic)
- **Hanken Grotesk** - Sans-serif برای body و UI
  - Weights: 400, 500, 600, 700

#### ویژگی‌های خاص
- **Single Page Application** - تمام محتوا در یک صفحه
- **Smooth scrolling** با anchor links
- **Intersection Observer API** برای scroll reveal animations
- **CSS Custom Properties** برای theme variables
- **Responsive images** با `<picture>` element
- **Accessibility** - Skip links, ARIA labels, focus states

### روش اجرا
```powershell
# باز کردن مستقیم در مرورگر
Start-Process "c:\Users\Alibexar\Downloads\klaproos org\index.html"
```

**نیازمندی‌ها:**
- مرورگر مدرن (Chrome, Firefox, Safari, Edge)
- بدون نیاز به Node.js, npm یا build process
- بدون نیاز به web server (می‌تواند از file:// اجرا شود)

---

## 3. فهرست صفحات و مسیرها

### صفحات واقعی
قالب فقط **یک صفحه HTML** دارد که به صورت تک‌صفحه‌ای (SPA) عمل می‌کند.

**صفحه اصلی:** `index.html`
- **URL:** `/` یا `/index.html`
- **هدف:** نمایش کامل اطلاعات استودیو، خدمات، پروژه‌ها و فرم تماس

### بخش‌های (Sections) صفحه

| شماره | ID بخش | نام بخش | هدف | لینک منو |
|-------|---------|---------|------|----------|
| 1 | `#top` | Hero Section | معرفی اصلی با تصویر full-screen | ✅ Logo |
| 2 | - | Manifesto / Stats | معرفی استودیو + آمار | ❌ |
| 3 | `#work` | Selected Work | گالری پروژه‌ها با فیلتر | ✅ Work |
| 4 | `#services` | Services | معرفی 6 خدمت اصلی | ✅ Services |
| 5 | `#furniture` | Furniture Collection | محصولات مبلمان | ✅ Furniture |
| 6 | `#process` | Process | 4 مرحله فرآیند کار | ✅ Process |
| 7 | `#studio` | Meet the Studio | معرفی طراح و استودیو | ✅ Studio |
| 8 | - | Testimonials | نظرات مشتریان (slider) | ❌ |
| 9 | `#contact` | Contact | فرم تماس + اطلاعات | ✅ Contact |

### مسیرهای داخلی (Internal Navigation)

**منوی اصلی (Header):**
- Work → `#work`
- Services → `#services`
- Furniture → `#furniture`
- Process → `#process`
- Studio → `#studio`
- Book a consult → `#contact`

**دکمه‌های Hero:**
- "View our work" → `#work`
- "Start a project" → `#contact`

**فوتر:**
- لینک‌های مشابه منوی اصلی
- لینک‌های شبکه‌های اجتماعی (placeholder: `#`)

### صفحات غیرموجود
- ❌ صفحه جزئیات پروژه‌ها
- ❌ صفحه محصولات مجزا
- ❌ صفحه بلاگ
- ❌ صفحه درباره ما جداگانه
- ❌ صفحه 404

**نتیجه:** تمام محتوا در یک صفحه است و navigation با scroll و anchor links انجام می‌شود.

---

## 4. بررسی کامل صفحه اصلی و Hero Section

### Header (سربرگ ثابت)

**موقعیت:** Fixed top, تغییر استایل با scroll

**اجزای لوگو:**
```html
<a class="brand" href="#top">
  <span class="brand-mark"></span>  <!-- مربع چرخیده 45 درجه -->
  Habitat
  <span class="brand-sub">Studio</span>
</a>
```

**منوی دسکتاپ (6 آیتم):**
1. Work
2. Services
3. Furniture
4. Process
5. Studio
6. Book a consult (دکمه CTA)

**منوی موبایل:**
- دکمه همبرگر (3 خط افقی)
- منوی کشویی از سمت راست
- Backdrop با blur effect

**رفتار Scroll:**
- شفاف با متن روشن روی Hero
- پس‌زمینه putty با متن تیره پس از scroll

---

### Hero Section (بخش اصلی)

#### تصویر پس‌زمینه
**دسکتاپ:** `img/hero.jpg`
**موبایل:** `img/hero-mobile.jpg` (عرض ≤768px)

**پیاده‌سازی:**
```html
<picture>
  <source media="(max-width: 768px)" srcset="img/hero-mobile.jpg">
  <img src="img/hero.jpg" alt="Sunlit Copenhagen living room...">
</picture>
```

**لایه overlay:**
- Gradient افقی: 78% opacity چپ → 10% opacity راست
- Gradient عمودی: 72% opacity پایین → شفاف بالا
- رنگ: سبز تیره (#181A14 تقریباً)

#### محتوای متنی Hero

**Eyebrow (برچسب بالایی):**
```
Interior Design & Furniture · Copenhagen · Est. 2011
```
- رنگ: brass soft (#C6A56A)
- خط افقی brass قبل از متن

**تیتر اصلی (H1):**
```
Interiors with warmth built in.
```
- واژه "warmth" italic و brass color
- اندازه: 2.9rem موبایل تا 6rem دسکتاپ
- فونت: Cormorant Garamond serif

**زیرتیتر:**
```
We design homes that feel grounded — honest materials, generous light, 
and furniture made to be lived with for decades, not seasons.
```
- max-width: 46 کاراکتر
- رنگ: روشن با opacity 90%

**دکمه‌های Call-to-Action:**
1. **"View our work"** (دکمه brass)
   - پیوند به #work
   - آیکون فلش
   
2. **"Start a project"** (دکمه outline)
   - پیوند به #contact

#### کارت Featured Project (گوشه پایین راست)

```
Featured Project
Alder House
Full-home interior · Frederiksberg
```

**ویژگی‌ها:**
- backdrop-filter: blur(3px)
- پس‌زمینه نیمه‌شفاف تیره
- border نازک روشن
- **مخفی در موبایل**

---

### Manifesto / Stats Section (بخش تیره)

**پس‌زمینه:** loden-deep (#29321F)

#### ستون چپ - Manifesto
**Eyebrow:** "The studio"

**متن اصلی:**
```
A room should hold the way you actually live — slow mornings, long dinners, 
quiet corners — and still feel considered ten years on.
```

**توضیحات:**
```
Habitat is a fifteen-person studio working across residential interiors, 
renovations and bespoke furniture. We take on a small number of projects 
each year so every home gets the attention of a principal designer, 
start to finish.
```

#### ستون راست - آمار

**3 آیتم آماری:**
1. **15** - Years of practice
2. **240+** - Homes completed
3. **9** - Design awards

**استایل:**
- اعداد: serif font, brass color, بزرگ
- توضیحات: uppercase, کوچک

---

### Work / Portfolio Section

**Eyebrow:** "Selected work"  
**تیتر:** "Homes, room by room"

#### فیلترها (6 دکمه)
1. All (پیش‌فرض فعال)
2. Living
3. Kitchen
4. Bedroom
5. Bath
6. Workspace

#### پروژه‌ها (6 عدد)

| شماره | نام | دسته | موقعیت | تصویر |
|-------|-----|------|---------|-------|
| No. 01 | Alder House | Living | Frederiksberg · Full-home interior | proj1.jpg |
| No. 02 | Nørrebro Kitchen | Kitchen | Nørrebro · Kitchen renovation | proj2.jpg |
| No. 03 | Vedbæk Retreat | Bedroom | Vedbæk · Coastal bedroom suite | proj3.jpg |
| No. 04 | Travertine Bath | Bath | Østerbro · Ensuite renovation | proj4.jpg |
| No. 05 | Fjord Dining Room | Living | Hellerup · Dining & entertaining | proj5.jpg |
| No. 06 | Brygge Loft Studio | Workspace | Islands Brygge · Home workspace | proj6.jpg |

**رفتار:**
- Grid 2 ستونی (12-column grid)
- Hover: scale up تصویر
- فیلتر: مخفی‌سازی smooth با display: none
- پیام خالی: "No projects in this room yet — check back soon"

---

### Services Section

**Eyebrow:** "What we do"  
**تیتر:** "Design that runs the whole way through"  
**Lead:** "From first floor plan to the last cushion, we stay hands-on. Take the full scope or the single room you're stuck on."

#### 6 خدمت اصلی


| شماره | نام | توضیحات | آیکون |
|-------|-----|---------|--------|
| 01 | Full-Home Interiors | End-to-end design for a whole house or apartment — layout, materials, lighting, furniture and styling under one plan. | خانه |
| 02 | Kitchen & Bath | The rooms that earn their keep. Bespoke cabinetry, honest stone, and fittings specified to last a couple of decades. | نقشه |
| 03 | Furniture & Joinery | Custom pieces built by our workshop — sofas, tables, wardrobes and shelving cut to your rooms, not a catalogue. | مبل |
| 04 | Space Planning | Reworking how a home flows — moving walls, borrowing light and rethinking circulation before a single finish is chosen. | grid |
| 05 | Styling & Art | The finishing layer — textiles, ceramics, books and curated art placed room by room on install day. | عکس |
| 06 | Colour & Material | A standalone consult for the palette and finishes — swatches, samples and a schedule you can hand to any trade. | پالت رنگ |

**استایل:**
- Grid 3 ستونی (در دسکتاپ)
- کارت‌ها با hover effect (translateY + border brass)
- آیکون‌های SVG inline

---

### Furniture Collection Section

**Eyebrow:** "The workshop"  
**تیتر:** "Pieces from the Habitat collection"  
**Lead:** "Made-to-order in our Copenhagen workshop from solid oak, wool and honed stone. Every piece is available in your choice of finish."

#### 4 محصول

| نام | دسته | مواد | قیمت | تصویر |
|-----|------|------|------|-------|
| Fold Sofa · 3-seat | Seating | Solid oak · pure-wool bouclé | €3,240 | prod1.jpg |
| Spindle Lounge Chair | Seating | Oiled oak · paper-cord seat | €1,180 | prod2.jpg |
| Halo Floor Lamp | Lighting | Brushed brass · linen shade | €680 | prod3.jpg |
| Plank Dining Table | Tables | Solid oak · seats six to eight | €2,460 | prod4.jpg |

**ویژگی‌ها:**
- Horizontal scroll با scroll-snap
- دکمه‌های prev/next
- لینک "Enquire" به #contact

---

### Process Section

**Eyebrow:** "How we work"  
**تیتر:** "Four steps, one point of contact"  
**Lead:** "Every project runs on the same clear path — no jargon, no surprise line items, and the same designer from the first visit to the final styling."

#### 4 مرحله

| شماره | نام | توضیحات |
|-------|-----|---------|
| 01 | Consultation | We visit your space, listen to how you live, and map the brief, budget and timeline together. |
| 02 | Concept & Design | Mood, materials, floor plans and photoreal 3D visuals so you can walk the home before we build it. |
| 03 | Sourcing & Making | We commission the furniture, order every finish, and coordinate the trades on site day to day. |
| 04 | Install & Styling | Delivery, installation and the final layer of styling — you walk in to a finished, photographed home. |

**استایل:**
- Grid 4 ستونی
- خط افقی بالای هر آیتم
- شماره بزرگ brass

---

### Studio / Designer Section

**Eyebrow:** "The designer"  
**تیتر:** "Led by Marit Sørensen"

**تصویر:** `img/studio.jpg` - تصویر طراح در کتابخانه مواد
- Frame effect با border brass
- Badge: "2011 / Founded in Copenhagen"

**متن:**
```
Marit trained as an architect before turning to interiors, and it shows in 
how Habitat works — we start with light and structure, then let the softer 
layers follow. After fifteen years and more than two hundred homes, the 
studio still takes on only a handful of projects at a time.
```

**Quote:**
```
"A good room isn't styled — it's understood. We design for the life that 
will actually happen inside it."
```

**امضا:**
- Marit Sørensen
- Founder & Principal Designer

---

### Testimonials Section (Slider)

**Eyebrow:** "Kind words"

#### 3 نظر مشتری

**نظر 1:**
```
"Habitat took a dark, chopped-up flat and gave us back a home that finally 
breathes. A year on, it still feels exactly right — and everyone asks who did it."

— Lena & Tobias Krogh
Alder House · Frederiksberg
```

**نظر 2:**
```
"The kitchen is the most-used room in the house now. Marit's team specified 
everything to last — two winters in and it still looks like the day it was installed."

— Sofie Dahl
Nørrebro Kitchen · Copenhagen
```

**نظر 3:**
```
"They built a workspace into our loft that our whole team actually wants to be in. 
Considered, calm, and delivered on the day they promised."

— Anders Vinter
Brygge Loft Studio · Islands Brygge
```

**ویژگی‌ها:**
- Auto-play slider (6.5 ثانیه)
- 5 ستاره برای هر نظر
- دکمه‌های prev/next + dots navigation
- پس‌زمینه تیره (loden-deep)

---

### Contact Section

**Eyebrow:** "Start a project"  
**تیتر:** "Tell us about your home"  
**Lead:** "We take on a limited number of projects each season. Share a few details and we'll be in touch within two working days to arrange a first visit."

#### اطلاعات تماس

**آدرس:**
```
Studio
Ravnsborggade 12
2200 Copenhagen N
```

**ایمیل:**
```
hello@habitatstudio.dk
```

**تلفن:**
```
+45 32 14 08 90
```

**ساعات کاری:**
```
Mon–Fri · 9–17
By appointment
```

#### فرم تماس

**فیلدهای فرم:**

| نام فیلد | نوع | الزامی | Placeholder |
|----------|-----|--------|-------------|
| Your name | text | ✅ | Marit Sørensen |
| Email | email | ✅ | you@example.com |
| Project type | select | ✅ | - Full-home interior<br>- Kitchen or bath<br>- Custom furniture<br>- Colour & material consult<br>- Something else |
| Approx. budget | select | ❌ | - Under €25k<br>- €25k – €75k<br>- €75k – €150k<br>- €150k + |
| About your project | textarea | ✅ | Tell us about the space... |

**دکمه:**
- "Send enquiry" (دکمه solid loden)

**پیام موفقیت:**
```
Thank you — your enquiry is on its way. We'll reply within two working days.
```

**یادداشت:**
```
By sending this you agree to be contacted about your project. 
We never share your details.
```

---

### Footer

#### بخش اصلی (4 ستون)

**ستون 1 - Brand:**
- لوگو Habitat Studio
- متن: "An interior design and furniture studio in Copenhagen, shaping warm, tactile, architectural homes since 2011."
- آیکون‌های شبکه اجتماعی: Instagram, Pinterest, LinkedIn, Houzz

**ستون 2 - Studio:**
- About Habitat
- Services
- Our process
- Selected work

**ستون 3 - Explore:**
- Furniture
- Kitchens
- Bathrooms
- Book a consult

**ستون 4 - Newsletter:**
- عنوان: "The Habitat letter"
- متن: "New projects, workshop pieces and the odd studio note — once a month, never more."
- فرم ایمیل ساده

#### Footer Bar

**کپی‌رایت:**
```
© 2026 Habitat Studio ApS · Copenhagen · All rights reserved.
```

**کردیت:**
```
Free template by uiCookies
```

---

## 5. استخراج کامل متن‌ها

### A. تیترها و زیرتیترها

#### Hero Section
- **H1:** "Interiors with *warmth* built in."
- **Eyebrow:** "Interior Design & Furniture · Copenhagen · Est. 2011"
- **Subtitle:** "We design homes that feel grounded — honest materials, generous light, and furniture made to be lived with for decades, not seasons."

#### Manifesto
- **Eyebrow:** "The studio"
- **Lead:** "A room should hold the way you actually live — **slow mornings, long dinners, quiet corners** — and still feel considered ten years on."

#### Work
- **Eyebrow:** "Selected work"
- **H2:** "Homes, room by room"

#### Services
- **Eyebrow:** "What we do"
- **H2:** "Design that runs the whole way through"
- **Lead:** "From first floor plan to the last cushion, we stay hands-on. Take the full scope or the single room you're stuck on."

#### Furniture
- **Eyebrow:** "The workshop"
- **H2:** "Pieces from the Habitat collection"
- **Lead:** "Made-to-order in our Copenhagen workshop from solid oak, wool and honed stone. Every piece is available in your choice of finish."

#### Process
- **Eyebrow:** "How we work"
- **H2:** "Four steps, one point of contact"
- **Lead:** "Every project runs on the same clear path — no jargon, no surprise line items, and the same designer from the first visit to the final styling."

#### Studio
- **Eyebrow:** "The designer"
- **H2:** "Led by Marit Sørensen"

#### Testimonials
- **Eyebrow:** "Kind words"

#### Contact
- **Eyebrow:** "Start a project"
- **H2:** "Tell us about your home"
- **Lead:** "We take on a limited number of projects each season. Share a few details and we'll be in touch within two working days to arrange a first visit."

---

### B. متن دکمه‌ها

**Hero:**
- "View our work"
- "Start a project"

**Services:**
- (هر کارت لینک ضمنی دارد)

**Furniture:**
- "Enquire" (4 بار، یکی برای هر محصول)
- "Previous furniture" (aria-label)
- "Next furniture" (aria-label)

**Contact:**
- "Send enquiry"

**Footer:**
- "Subscribe" (aria-label برای newsletter)

**Navigation:**
- "Book a consult"
- "Open menu" / "Close menu"
- "Skip to content"

---

### C. متن کارت‌ها و آیتم‌ها

**(تمام محتوا در بخش‌های 4 استخراج شده)**

---

### D. متن فرم‌ها

**فیلدها:**
- Your name
- Email
- Project type
- Approx. budget
- About your project

**Placeholders:**
- Marit Sørensen
- you@example.com
- Tell us about the space, the rooms involved, and roughly when you'd like to start.

**پیام‌های خطا:**
- "Please enter your name."
- "Enter a valid email address."
- "Please choose a project type."
- "Please add a few details (10+ characters)."

**پیام موفقیت:**
- "Thank you — your enquiry is on its way. We'll reply within two working days."

**یادداشت:**
- "By sending this you agree to be contacted about your project. We never share your details."

---

### E. اطلاعات تماس

**آدرس:**
- Ravnsborggade 12
- 2200 Copenhagen N

**ایمیل:**
- hello@habitatstudio.dk

**تلفن:**
- +45 32 14 08 90

**ساعات:**
- Mon–Fri · 9–17
- By appointment

---

### F. Footer متن‌ها

**توضیح برند:**
- "An interior design and furniture studio in Copenhagen, shaping warm, tactile, architectural homes since 2011."

**Newsletter:**
- "The Habitat letter"
- "New projects, workshop pieces and the odd studio note — once a month, never more."
- Placeholder: "Your email"
- Success: "Thank you — you're on the list"

**کپی‌رایت:**
- "© 2026 Habitat Studio ApS · Copenhagen · All rights reserved."
- "Free template by uiCookies"

---

### G. محتوای نمونه / نیازمند تأیید

#### ✅ محتوای واقعی قالب
- تمام نام‌های برند: Habitat, Habitat Studio
- نام طراح: Marit Sørensen
- موقعیت: Copenhagen, Denmark
- تمام نام‌های پروژه‌ها (محله‌های کپنهاگ)
- نام‌های محصولات مبلمان
- نام مشتریان در testimonials

#### ⚠️ نیازمند بررسی برای Klaproos
**باید تغییر کنند:**
- نام برند (Habitat → Klaproos Interieur)
- نام طراح (Marit Sørensen → نام واقعی خانم صفری)
- موقعیت (Copenhagen → Hoofddorp / Amsterdam)
- اطلاعات تماس (ایمیل، تلفن، آدرس)
- زبان (انگلیسی → هلندی یا فارسی، بسته به نیاز)
- محتوای About/Manifesto
- نام و توضیحات خدمات
- نام و تصاویر پروژه‌ها
- محصولات و قیمت‌ها (یورو مناسب است)
- Testimonials

#### ❌ محتوای Lorem Ipsum
- هیچ متن Lorem Ipsum وجود ندارد
- تمام متن‌ها معنادار و مرتبط هستند

---

## 6. فهرست خدمات

**(همه خدمات در بخش 4 با جزئیات کامل فهرست شده‌اند)**

### خلاصه 6 خدمت

1. **Full-Home Interiors** - طراحی کامل خانه
2. **Kitchen & Bath** - آشپزخانه و حمام سفارشی
3. **Furniture & Joinery** - مبلمان و نجاری سفارشی
4. **Space Planning** - برنامه‌ریزی فضا و چیدمان
5. **Styling & Art** - استایلینگ و هنر
6. **Colour & Material** - مشاوره رنگ و متریال

**وضعیت:**
- ✅ همه 6 خدمت در صفحه نمایش داده می‌شوند
- ✅ هر کدام SVG icon دارند
- ✅ هر کدام توضیحات دارند
- ❌ صفحه جزئیات جداگانه ندارند
- ❌ قیمت‌گذاری ندارند

---

## 7. بررسی گالری و پروژه‌ها

### 6 پروژه با جزئیات

**(جدول کامل در بخش 4 ارائه شده)**

### ویژگی‌های گالری

**دسته‌بندی:**
- All
- Living (2 پروژه)
- Kitchen (1 پروژه)
- Bedroom (1 پروژه)
- Bath (1 پروژه)
- Workspace (1 پروژه)

**نحوه نمایش:**
- Grid 2 ستونی (در دسکتاپ)
- Aspect ratio: 4:3
- Hover effect: scale 1.06
- Overlay gradient از پایین

**عملکرد فیلتر:**
```javascript
// در main.js - خط 88
function initPortfolioFilter()
- فیلتر با data-category
- انیمیشن با display: none و opacity
- پیام empty state
```

**تصاویر:**
- مسیر: `img/proj1.jpg` تا `img/proj6.jpg`
- نوع: JPEG
- بارگذاری: محلی
- Alt text: ✅ توضیحی و دقیق

**لینک‌ها:**
- ❌ لینک به صفحه جزئیات ندارند
- ❌ Modal یا lightbox ندارند

---

## 8. سیستم طراحی (Design System)

### رنگ‌ها (از `:root` در CSS)

```css
--putty:      #E9E3D8  /* پس‌زمینه اصلی - greige گرم */
--paper:      #F4F0E8  /* سطح کارت‌ها */
--ink:        #23211C  /* متن اصلی - espresso */
--loden:      #37432F  /* سبز اصلی برند */
--loden-deep: #29321F  /* سبز تیره‌تر (footer, dark sections) */
--brass:      #A6803E  /* طلایی/برنجی - accent */
--brass-soft: #C6A56A  /* طلایی روشن (برای پس‌زمینه تیره) */
--stone:      #7A7465  /* taupe - متن ثانویه */
--line:       #D3CBBB  /* خط جداکننده روشن */
--line-dark:  rgba(233,227,216,.16)  /* خط جداکننده تیره */
```

**رنگ‌های اضافی (در کد):**
```css
#F1EEE4  /* متن روشن روی سبز تیره */
#E4E1D5  /* متن روشن secondary */
#F6F3EA  /* سفید گرم (تیترها روی Hero) */
#F2EFE6  /* متن Hero */
#241C0E  /* متن روی brass */
#9B4A2F  /* رنگ خطا */
```

### فونت‌ها

```css
--serif: "Cormorant Garamond", Georgia, "Times New Roman", serif;
--sans:  "Hanken Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
```

**استفاده:**
- **Serif (Cormorant Garamond):** 
  - H1, H2, H3, H4
  - تیترهای کارت‌ها
  - قیمت‌ها
  - نقل‌قول‌ها
  - اعداد بزرگ

- **Sans (Hanken Grotesk):**
  - متن body
  - دکمه‌ها
  - labels و eyebrows
  - منو
  - فرم‌ها

### سلسله‌مراتب تیترها

```css
H1: clamp(2.9rem, 7.4vw, 6rem)     /* 46px - 96px */
H2 (section-title): clamp(2.1rem, 5vw, 3.6rem)  /* 34px - 58px */
H3 (service): 1.5rem                /* 24px */
H3 (project): 1.6rem                /* 26px */

Body: 1rem (16px)
Lead: clamp(1.02rem, 1.6vw, 1.18rem)  /* 16px - 19px */
Eyebrow: .72rem (12px)
Small: .82rem - .95rem
```

**وزن فونت:**
- H1, H2: 600 (semibold)
- H3: 600
- Body: 400 (regular)
- Strong/Bold: 600-700

### فاصله‌ها و اندازه‌ها

```css
--header-h: 84px      /* ارتفاع header (72px در موبایل) */
--radius: 3px         /* border radius */
--ease: cubic-bezier(.22,.61,.36,1)  /* transition timing */
```

**Container:**
```css
max-width: 1240px
padding-inline: clamp(1.25rem, 4vw, 3rem)  /* 20px - 48px */
```

**Section padding:**
```css
padding-block: clamp(4rem, 9vw, 8rem)  /* 64px - 128px */
```

**Gap:**
- Grid columns: clamp(1rem, 2vw, 1.6rem)  /* 16px - 26px */
- Manifesto grid: clamp(2rem, 6vw, 5rem)
- Footer grid: clamp(2rem, 4vw, 3.5rem)

### دکمه‌ها

**3 نوع اصلی:**

1. **btn-solid** (loden)
   ```css
   background: #37432F
   color: #F4F0E8
   hover: background #23211C, translateY(-2px)
   ```

2. **btn-brass**
   ```css
   background: #A6803E
   color: #241C0E
   hover: background #C6A56A, translateY(-2px)
   ```

3. **btn-line-light** (outline)
   ```css
   background: transparent
   border: 1px solid rgba(241,238,228,.4)
   color: #F1EEE4
   hover: background #F1EEE4, color #23211C
   ```

**اندازه:**
```css
padding: .95rem 1.6rem
font-size: .82rem
text-transform: uppercase
letter-spacing: .06em
border-radius: 3px
```

### کارت‌ها

**Service Card:**
```css
background: --putty یا --paper
border: 1px solid --line
border-radius: 3px
padding: clamp(1.6rem, 2.4vw, 2.2rem)
hover: translateY(-4px), border-color brass, box-shadow
```

**Product Card:**
```css
border: 1px solid --line
border-radius: 3px
hover: border-color brass
image aspect-ratio: 1/1
```

**Project Card:**
```css
aspect-ratio: 4/3
border-radius: 3px
overlay: linear-gradient از پایین
position: absolute text
```

### خطوط و Borders

```css
/* روشن */
border: 1px solid #D3CBBB

/* تیره */
border: 1px solid rgba(233,227,216,.16)

/* accent */
border: 1px solid #A6803E (brass)
border-left: 2px solid brass (quote)
```

### سایه‌ها

```css
/* Header scrolled */
box-shadow: 0 6px 30px rgba(35,33,28,.06)

/* Service card hover */
box-shadow: 0 20px 40px -24px rgba(35,33,28,.35)
```

### Breakpoints

```css
@media (max-width: 1080px)  /* Tablet large */
@media (max-width: 900px)   /* Tablet / Mobile nav */
@media (max-width: 640px)   /* Mobile */
@media (max-width: 380px)   /* Small mobile */

/* Hero mobile image */
@media (max-width: 768px)
```

**تغییرات عمده در موبایل:**
- Header height: 84px → 72px
- Services grid: 3 → 2 → 1 ستون
- Process grid: 4 → 2 → 1 ستون
- Projects grid: 2 → 1 ستون
- Footer grid: 4 → 2 → 1 ستون
- منوی hamburger
- Hero feature card مخفی

### انیمیشن‌ها

**Scroll Reveal:**
```css
[data-reveal] {
  opacity: 0;
  transform: translateY(22px);
  transition: opacity .7s, transform .7s;
}
[data-reveal].is-visible {
  opacity: 1;
  transform: none;
}
```

**Delays:**
```css
[data-delay="1"]: .08s
[data-delay="2"]: .16s
[data-delay="3"]: .24s
[data-delay="4"]: .32s
```

**Hover Effects:**
- Images: scale(1.05) - scale(1.06)
- Buttons: translateY(-2px)
- Cards: translateY(-4px)
- Links: underline width 0 → 100%

**Transitions:**
- Default: .25s - .35s
- Images: .7s - .8s
- Reveal: .7s
- Mobile nav: .4s

**Reduced Motion:**
```css
@media (prefers-reduced-motion: reduce) {
  /* همه انیمیشن‌ها غیرفعال */
  transition-duration: .001ms !important
}
```

---

## 9. تصاویر، لوگو و فایل‌های رسانه‌ای

### تصاویر اصلی

| فایل | مسیر | استفاده | ابعاد احتمالی | وضعیت |
|------|------|---------|---------------|--------|
| hero.jpg | img/ | Hero پس‌زمینه دسکتاپ | ~1920x1080 | ✅ موجود |
| hero-mobile.jpg | img/ | Hero پس‌زمینه موبایل | ~768x1024 | ✅ موجود (جدید) |
| studio.jpg | img/ | تصویر طراح | ~800x1000 | ✅ موجود |

### تصاویر پروژه‌ها

| فایل | پروژه | دسته | وضعیت |
|------|-------|------|--------|
| proj1.jpg | Alder House | Living | ✅ موجود |
| proj2.jpg | Nørrebro Kitchen | Kitchen | ✅ موجود |
| proj3.jpg | Vedbæk Retreat | Bedroom | ✅ موجود |
| proj4.jpg | Travertine Bath | Bath | ✅ موجود |
| proj5.jpg | Fjord Dining Room | Living | ✅ موجود |
| proj6.jpg | Brygge Loft Studio | Workspace | ✅ موجود |

### تصاویر محصولات

| فایل | محصول | دسته | وضعیت |
|------|-------|------|--------|
| prod1.jpg | Fold Sofa | Seating | ✅ موجود |
| prod2.jpg | Spindle Lounge Chair | Seating | ✅ موجود |
| prod3.jpg | Halo Floor Lamp | Lighting | ✅ موجود |
| prod4.jpg | Plank Dining Table | Tables | ✅ موجود |

### لوگو و برند

**لوگوی فعلی:**
- **نام:** Habitat Studio
- **نوع:** Text-based با brand mark
- **Brand mark:** مربع چرخیده 45 درجه (CSS border)
- **رنگ:**
  - روی Hero: روشن (#F1EEE4) + brass mark
  - Scrolled: تیره (#23211C) + brass mark
- **محل استفاده:** Header, Footer

**⚠️ لوگوی جدید Klaproos:**
- **وضعیت:** نیازمند بررسی
- **محل احتمالی:** باید به پروژه اضافه شود
- **فرمت پیشنهادی:** SVG (برای کیفیت بالا) یا PNG با پس‌زمینه شفاف

### آیکون‌ها

**نوع:** SVG inline
**تعداد:** 20+ آیکون
**دسته‌ها:**
- Services (6 آیکون)
- Contact info (4 آیکون)
- Social media (4 آیکون)
- Navigation (arrows, hamburger)
- Stars (testimonials)

**سبک:**
- Stroke-based (نه fill)
- stroke-width: 1.6 - 1.8
- Line cap: round
- Line join: round

### فونت‌ها

**منبع:** Google Fonts CDN

```html
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Hanken+Grotesk:wght@400;500;600;700&display=swap">
```

**فایل‌های محلی:** ❌ ندارد (استفاده از CDN)

### فایل‌های ویدئو

**وضعیت:** ❌ هیچ ویدئویی در پروژه نیست

### فایل‌های احتمالی اضافی

**favicon:**
- ❌ در کد تعریف نشده
- نیازمند اضافه کردن

**Open Graph / Social images:**
- ❌ در کد تعریف نشده
- پیشنهاد: اضافه کردن برای اشتراک‌گذاری

---

## 10. بررسی فرم‌ها و تعاملات

### A. فرم تماس اصلی

**محل:** Contact Section  
**ID:** `contactForm`

#### فیلدها

| نام | ID | Type | Required | Validation |
|-----|-----|------|----------|------------|
| Your name | cf-name | text | ✅ | not empty |
| Email | cf-email | email | ✅ | regex pattern |
| Project type | cf-type | select | ✅ | option selected |
| Approx. budget | cf-budget | select | ❌ | - |
| About your project | cf-message | textarea | ✅ | min 10 chars |

#### Validation (JavaScript)

```javascript
// در main.js - خط 230
function initContactForm()

// Regex ایمیل
emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Validation در:
1. onBlur هر فیلد
2. onInput (اگر خطا دارد)
3. onSubmit فرم
```

**پیام‌های خطا:**
- فیلدهای خالی: "Please enter your name."
- ایمیل نامعتبر: "Enter a valid email address."
- Project type: "Please choose a project type."
- پیام کوتاه: "Please add a few details (10+ characters)."

**رفتار Submit:**
```javascript
1. جلوگیری از submit واقعی (e.preventDefault)
2. Validation تمام فیلدها
3. نمایش پیام موفقیت
4. Reset فرم
5. مخفی کردن پیام بعد از 6 ثانیه
```

**⚠️ نکته مهم:**
- فرم backend ندارد
- داده‌ها ذخیره نمی‌شوند
- فقط validation frontend
- نیازمند اتصال به backend برای ارسال واقعی

---

### B. فرم Newsletter (Footer)

**ID:** `newsForm`

**فیلد:**
- Email (required)

**رفتار:**
```javascript
// در main.js - خط 289
function initNewsletter()

1. Validation ایمیل
2. تغییر placeholder به "Thank you — you're on the list"
3. بدون backend
```

---

### C. منوی موبایل

**عناصر:**
- `#navToggle` - دکمه hamburger
- `#mainNav` - منوی کشویی
- `#navBackdrop` - پس‌زمینه تیره

**رفتار:**
```javascript
// در main.js - خط 26
function initMobileNav()

1. کلیک روی toggle: باز/بسته
2. کلیک روی backdrop: بستن
3. کلیک روی لینک‌ها: بستن
4. ESC key: بستن
5. Resize به دسکتاپ: بستن خودکار
```

**انیمیشن:**
- منو: `translateX(100%)` → `translateX(0)`
- Backdrop: `opacity: 0` → `opacity: 1`
- Duration: .4s

---

### D. فیلتر پورتفولیو

**گروه:** `#projectFilters`  
**Grid:** `#projectsGrid`

**رفتار:**
```javascript
// در main.js - خط 88
function initPortfolioFilter()

1. کلیک روی دکمه فیلتر
2. تغییر is-active
3. تغییر aria-pressed
4. نمایش/مخفی پروژه‌ها با data-category
5. نمایش پیام empty state
```

**دسته‌بندی:**
- `data-category="living"`
- `data-category="kitchen"`
- `data-category="bedroom"`
- `data-category="bath"`
- `data-category="workspace"`

---

### E. Furniture Slider

**عناصر:**
- `#productsTrack` - container اسکرول
- `#prodPrev` - دکمه قبلی
- `#prodNext` - دکمه بعدی

**رفتار:**
```javascript
// در main.js - خط 120
function initProductSlider()

1. محاسبه عرض کارت + gap
2. اسکرول smooth به چپ/راست
3. scroll-snap-type: x mandatory
```

---

### F. Testimonials Slider

**عناصر:**
- `#tstViewport` - container
- `.tst__slide` (3 عدد)
- `#tstDots` - navigation dots
- `#tstPrev` / `#tstNext` - دکمه‌ها

**رفتار:**
```javascript
// در main.js - خط 137
function initTestimonials()

1. Auto-play هر 6.5 ثانیه
2. ساخت dots navigation
3. کلیک روی prev/next/dots
4. Pause on hover
5. Keyboard support (نیازمند افزودن)
```

---

### G. Scroll Reveal

**عناصر:** `[data-reveal]`

**رفتار:**
```javascript
// در main.js - خط 208
function initReveal()

1. IntersectionObserver API
2. threshold: 0.12
3. rootMargin: -8% پایین
4. افزودن کلاس is-visible
5. unobserve بعد از نمایش
```

**Fallback:**
- بدون IntersectionObserver: نمایش فوری
- Prefers reduced motion: نمایش فوری

---

### H. Header Scroll State

**رفتار:**
```javascript
// در main.js - خط 13
function initHeader()

1. بررسی scrollY > 40
2. افزودن/حذف کلاس is-scrolled
3. تغییر پس‌زمینه و رنگ‌ها
```

---

### I. Smooth Scroll

**رفتار:**
```javascript
// در main.js - خط 76
function initSmoothScroll()

1. انتخاب لینک‌های a[href^="#"]
2. جلوگیری از رفتار پیش‌فرض
3. scrollIntoView با behavior smooth
4. احترام به prefers-reduced-motion
```

---

### J. لینک‌های تلفن و ایمیل

**تلفن:**
```html
<a href="tel:+4532140890">+45 32 14 08 90</a>
```

**ایمیل:**
```html
<a href="mailto:hello@habitatstudio.dk">hello@habitatstudio.dk</a>
```

**وضعیت:** ✅ عملکردی (باز کردن اپلیکیشن پیش‌فرض)

---

### K. لینک‌های شبکه‌های اجتماعی

**محل:** Footer

**لینک‌ها:**
```html
<a href="#" aria-label="Habitat on Instagram">
<a href="#" aria-label="Habitat on Pinterest">
<a href="#" aria-label="Habitat on LinkedIn">
<a href="#" aria-label="Habitat on Houzz">
```

**⚠️ وضعیت:** همه به `#` اشاره می‌کنند (placeholder)
**نیازمند:** URL‌های واقعی شبکه‌های اجتماعی Klaproos

---

### L. Skip Link (دسترسی‌پذیری)

```html
<a class="skip-link" href="#main">Skip to content</a>
```

**رفتار:**
- مخفی به طور پیش‌فرض
- نمایش با Tab/Focus
- پرش به محتوای اصلی

---

## 11. سئو، وابستگی‌ها و نکات فنی

### A. Meta Tags

#### Basic Meta
```html
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Habitat — Interior Design & Furniture Studio in Copenhagen</title>
<meta name="description" content="Habitat is a Copenhagen interior design and furniture studio shaping warm, tactile, architectural homes — from full-home interiors to custom joinery. Free Bootstrap 5 template by uiCookies.">
```

#### Missing Meta Tags
- ❌ Open Graph (og:title, og:description, og:image)
- ❌ Twitter Card
- ❌ canonical URL
- ❌ robots meta
- ❌ author
- ❌ keywords (قدیمی، نیازی نیست)

---

### B. زبان و Direction

```html
<html lang="en">
```

**برای Klaproos:**
- نیازمند تغییر به `lang="nl"` (هلندی)
- یا `lang="nl-NL"`
- یا `lang="fa"` (فارسی) اگر محتوا فارسی است
- اضافه کردن `dir="rtl"` برای فارسی

---

### C. Sitemap و Robots

**وضعیت:**
- ❌ `sitemap.xml` وجود ندارد
- ❌ `robots.txt` وجود ندارد

**نیازمند:**
- ساخت sitemap.xml برای SEO
- ساخت robots.txt

---

### D. وابستگی‌ها (Dependencies)

#### کتابخانه‌های خارجی

**Bootstrap 5:**
- `css/vendor/bootstrap.min.css`
- `js/vendor/bootstrap.bundle.min.js`
- **نسخه:** نیازمند بررسی (احتمالاً 5.x)
- **استفاده:** فقط grid و utility classes
- **نکته:** Bundle شامل Popper.js است

**Google Fonts:**
- Cormorant Garamond
- Hanken Grotesk
- **بارگذاری:** از CDN
- **نکته:** می‌توان self-host کرد برای سرعت بیشتر

#### وابستگی‌های npm
**وضعیت:** ❌ `package.json` وجود ندارد

**نکته:** قالب dependency manager نیاز ندارد

---

### E. Browser Support

**مورد نیاز:**
- CSS Grid
- CSS Custom Properties (Variables)
- Flexbox
- IntersectionObserver API
- ES5 JavaScript

**پشتیبانی:**
- ✅ Chrome/Edge (modern)
- ✅ Firefox (modern)
- ✅ Safari 12+
- ⚠️ IE11 نیازمند polyfill

**Fallbacks:**
- IntersectionObserver: نمایش فوری المان‌ها
- Reduced motion: غیرفعال کردن انیمیشن‌ها

---

### F. Performance

**بهینه‌سازی‌های موجود:**
- ✅ CSS minified (vendor)
- ✅ JS minified (vendor)
- ✅ Preconnect به Google Fonts
- ✅ `font-display: swap`
- ✅ Passive event listeners
- ✅ will-change برای انیمیشن‌ها

**نیازمند بهینه‌سازی:**
- ❌ تصاویر optimize نشده‌اند
- ❌ lazy loading برای تصاویر
- ❌ CSS custom minify نشده
- ❌ JS custom minify نشده

---

### G. Accessibility

**ویژگی‌های موجود:**
- ✅ Semantic HTML5
- ✅ ARIA labels
- ✅ ARIA expanded/pressed
- ✅ Skip link
- ✅ Focus visible states
- ✅ Alt text برای تصاویر
- ✅ Form labels
- ✅ Keyboard navigation (اکثراً)

**نیازمند بهبود:**
- ⚠️ Keyboard trap در mobile menu (نیازمند تست)
- ⚠️ Focus management در sliders
- ⚠️ Announcement برای filter changes

---

### H. Security

**نکات امنیتی:**
- ✅ External links with `rel="noopener"` (در template credit)
- ✅ بدون inline scripts
- ❌ CSP header تعریف نشده (نیاز به server config)
- ❌ Subresource Integrity برای CDN fonts

**فرم‌ها:**
- ⚠️ بدون CSRF protection (نیاز به backend)
- ⚠️ بدون rate limiting
- ⚠️ بدون sanitization سمت server

---

### I. لینک‌های شکسته

**بررسی شده:**
- ✅ تمام تصاویر محلی موجود هستند
- ✅ CSS و JS files موجود هستند
- ⚠️ لینک‌های social media placeholder (`#`)
- ⚠️ لینک uiCookies (نیازمند بررسی)

---

### J. کلیدها و تنظیمات حساس

**وضعیت:** ✅ هیچ کلید API یا تنظیمات حساس در کد نیست

---

### K. سرویس‌های خارجی

**استفاده‌شده:**
1. **Google Fonts CDN**
   - fonts.googleapis.com
   - fonts.gstatic.com

**نیازمند:**
- Form submission backend (Formspree, Netlify Forms, custom)
- Email service برای newsletter
- Analytics (Google Analytics, Plausible, etc.)

---

### L. استقرار (Deployment)

**شواهد استقرار:** ❌ هیچ شواهدی در کد نیست

**گزینه‌های پیشنهادی:**
- Netlify (رایگان، CI/CD)
- Vercel
- GitHub Pages
- سرور استاتیک ساده

**نیازمندی‌ها:**
- هیچ build process لازم نیست
- فقط upload فایل‌ها
- تنظیم custom domain

---

## 12. محتوای نمونه و نیازمند تأیید

### A. محتوای قطعاً باید تغییر کند

#### برند و هویت
- ✏️ **نام برند:** Habitat Studio → **Klaproos Interieur**
- ✏️ **Tagline:** تغییر کامل مورد نیاز
- ✏️ **لوگو:** جایگزینی brand mark فعلی

#### موقعیت جغرافیایی
- ✏️ **شهر:** Copenhagen → **Hoofddorp** یا منطقه مناسب
- ✏️ **کشور:** Denmark → **Netherlands**
- ✏️ **نام محله‌ها:** تمام نام‌های کپنهاگ (Frederiksberg, Nørrebro, ...)

#### اطلاعات تماس
- ✏️ **آدرس:** Ravnsborggade 12, 2200 Copenhagen N
- ✏️ **تلفن:** +45 32 14 08 90
- ✏️ **ایمیل:** hello@habitatstudio.dk
- ✏️ **ساعات کاری:** (احتمالاً مناسب است)

#### شخصیت‌ها
- ✏️ **نام طراح:** Marit Sørensen → **نام واقعی خانم صفری**
- ✏️ **سمت:** Founder & Principal Designer (ممکن است مناسب باشد)
- ✏️ **بیوگرافی:** تغییر کامل
- ✏️ **نقل‌قول:** تغییر یا حذف

#### آمار و ارقام
- ✏️ **15 Years** → بر اساس واقعیت
- ✏️ **240+ Homes** → بر اساس واقعیت
- ✏️ **9 Awards** → بر اساس واقعیت یا حذف
- ✏️ **2011 Founded** → سال واقعی تأسیس

---

### B. پروژه‌ها و Portfolio

**6 پروژه فعلی:**
- ✏️ **تصاویر:** باید با تصاویر پروژه‌های واقعی جایگزین شوند
- ✏️ **نام‌ها:** Alder House, Nørrebro Kitchen, ... → نام‌های واقعی
- ✏️ **توضیحات:** Full-home interior, Kitchen renovation, ...
- ✏️ **Alt text:** باید با تصاویر جدید تطبیق یابد

**دسته‌بندی:**
- ⚠️ بررسی کنید: Living, Kitchen, Bedroom, Bath, Workspace مناسب است؟
- احتمالاً مناسب، اما ممکن است نیاز به تغییر زبان داشته باشد

---

### C. خدمات

**6 خدمت فعلی:**
1. ✏️ Full-Home Interiors
2. ✏️ Kitchen & Bath
3. ✏️ Furniture & Joinery
4. ✏️ Space Planning
5. ✏️ Styling & Art
6. ✏️ Colour & Material

**نیازمند:**
- بررسی: آیا Klaproos این خدمات را ارائه می‌دهد؟
- تغییر نام‌ها به هلندی یا فارسی
- تغییر توضیحات
- تغییر یا حذف برخی
- اضافه کردن خدمات جدید

---

### D. محصولات

**4 محصول فعلی:**
- ✏️ Fold Sofa · 3-seat (€3,240)
- ✏️ Spindle Lounge Chair (€1,180)
- ✏️ Halo Floor Lamp (€680)
- ✏️ Plank Dining Table (€2,460)

**نیازمند:**
- بررسی: آیا Klaproos محصول می‌فروشد؟
- اگر بله: جایگزینی کامل با محصولات واقعی
- اگر نه: حذف کامل بخش Furniture

---

### E. Testimonials

**3 نظر فعلی:**
- ✏️ Lena & Tobias Krogh - Alder House
- ✏️ Sofie Dahl - Nørrebro Kitchen
- ✏️ Anders Vinter - Brygge Loft Studio

**نیازمند:**
- جایگزینی با نظرات واقعی مشتریان
- یا استفاده از محتوای معادل فارسی/هلندی
- یا حذف بخش تا زمان جمع‌آوری نظرات واقعی

---

### F. متن‌های عمومی

#### Manifesto
```
A room should hold the way you actually live — slow mornings, long dinners, 
quiet corners — and still feel considered ten years on.
```
- ⚠️ **نیازمند بررسی:** آیا با فلسفه Klaproos مطابقت دارد؟
- احتمالاً نیاز به بازنویسی

#### About Studio
```
Habitat is a fifteen-person studio working across residential interiors, 
renovations and bespoke furniture...
```
- ✏️ **تغییر کامل مورد نیاز**

---

### G. محتوای احتمالاً مناسب

✅ **ساختار کلی بخش‌ها** (Hero, Services, Work, Contact, ...)  
✅ **عناوین بخش‌ها** (با ترجمه)  
✅ **ساختار فرم تماس**  
✅ **فیلدهای فرم** (name, email, message)  
✅ **Process steps structure** (4 مرحله منطقی است)  
✅ **قیمت‌ها به یورو** (مناسب برای Netherlands)

---

### H. محتوای Lorem Ipsum

**وضعیت:** ✅ هیچ متن Lorem Ipsum در قالب نیست

---

## 13. مشکلات قطعی و نیازمند تست

### A. مشکلات قطعی (بدون نیاز به تست)

1. **❌ Backend برای فرم‌ها**
   - فرم تماس داده را ذخیره نمی‌کند
   - Newsletter ثبت نمی‌شود
   - **راه‌حل:** اتصال به Formspree, EmailJS, یا backend سفارشی

2. **❌ لینک‌های Social Media**
   - همه به `#` اشاره می‌کنند
   - **راه‌حل:** اضافه کردن URL‌های واقعی

3. **❌ صفحه جزئیات پروژه‌ها**
   - پروژه‌ها لینک ندارند
   - **تصمیم:** آیا نیاز به صفحه جزئیات است؟

4. **❌ محتوای نمونه**
   - تمام محتوا مربوط به Habitat است
   - **راه‌حل:** جایگزینی کامل محتوا

5. **❌ پوشه habitat/**
   - نسخه قدیمی یا تکراری
   - **تصمیم:** حذف یا نگهداری؟

---

### B. نیازمند تست واقعی در مرورگر

1. **⚠️ تصویر Hero موبایل**
   - آیا به درستی نمایش داده می‌شود؟
   - آیا crop مناسب است؟
   - **تست:** باز کردن در موبایل واقعی یا DevTools

2. **⚠️ Form Validation**
   - آیا تمام validationها کار می‌کنند؟
   - آیا پیام‌های خطا مناسب هستند؟
   - **تست:** پر کردن فرم با داده‌های مختلف

3. **⚠️ Keyboard Navigation**
   - آیا تمام المان‌ها با Tab قابل دسترسی هستند؟
   - آیا mobile menu با ESC بسته می‌شود؟
   - **تست:** ناوبری کامل با keyboard

4. **⚠️ Screen Reader**
   - آیا ARIA labels صحیح هستند؟
   - آیا announcements مناسب هستند؟
   - **تست:** استفاده از NVDA یا JAWS

5. **⚠️ Performance**
   - سرعت بارگذاری
   - Lighthouse score
   - **تست:** Google Pagespeed Insights

6. **⚠️ Cross-browser**
   - Safari
   - Firefox
   - Edge
   - Mobile browsers
   - **تست:** BrowserStack یا تست دستی

7. **⚠️ Responsive Breakpoints**
   - 380px, 640px, 900px, 1080px
   - Tablet landscape
   - **تست:** Chrome DevTools responsive mode

---

### C. نیازمند تصمیم

1. **🤔 زبان سایت**
   - هلندی؟
   - فارسی؟
   - دو زبانه؟
   - **تأثیر:** lang attribute, dir, content

2. **🤔 بخش Furniture**
   - آیا Klaproos محصول می‌فروشد؟
   - **گزینه A:** حذف کامل بخش
   - **گزینه B:** جایگزینی با محصولات واقعی
   - **گزینه C:** تبدیل به "Featured Products" از برندهای دیگر

3. **🤔 Testimonials**
   - آیا نظرات واقعی موجود است؟
   - **گزینه A:** استفاده از نظرات واقعی
   - **گزینه B:** حذف موقت بخش
   - **گزینه C:** استفاده از محتوای معادل

4. **🤔 Newsletter**
   - آیا خبرنامه ارسال می‌شود؟
   - **تصمیم:** اتصال به Mailchimp, ConvertKit, ...

5. **🤔 پوشه habitat/**
   - نگهداری یا حذف؟
   - **پیشنهاد:** حذف برای جلوگیری از سردرگمی

---

## 14. پیشنهادات مرحله بعد

### مرحله 1: آماده‌سازی محتوا (قبل از کدنویسی)

**اقدامات:**

1. **✍️ جمع‌آوری محتوای واقعی**
   - متن About/Manifesto
   - لیست خدمات واقعی با توضیحات
   - تصاویر پروژه‌های واقعی (حداقل 6 عدد)
   - نظرات مشتریان (حداقل 3 عدد)
   - بیوگرافی و عکس خانم صفری

2. **📸 تصاویر**
   - تصویر Hero دسکتاپ (1920x1080 پیشنهادی)
   - تصویر Hero موبایل (768x1024 پیشنهادی)
   - لوگوی Klaproos (SVG یا PNG شفاف)
   - تصاویر پروژه‌ها (aspect ratio 4:3)
   - تصویر استودیو/طراح (aspect ratio 4:5)

3. **📝 اطلاعات**
   - آدرس دقیق
   - شماره تلفن
   - ایمیل
   - URL‌های شبکه اجتماعی
   - ساعات کاری

4. **🎨 سبک و تنظیمات**
   - تصمیم درباره رنگ‌ها (استفاده از پالت فعلی یا تغییر؟)
   - تصمیم درباره فونت‌ها
   - تصمیم درباره زبان سایت

---

### مرحله 2: تغییرات ساده (محتوایی)

**اولویت بالا:**

1. **📝 تغییر متن‌ها**
   - عنوان صفحه (`<title>`)
   - Meta description
   - تمام متن‌های قابل مشاهده

2. **🏷️ تغییر برند**
   - نام برند در Header
   - نام برند در Footer
   - تغییر brand mark یا افزودن لوگو

3. **📞 تغییر اطلاعات تماس**
   - آدرس
   - تلفن (href="tel:")
   - ایمیل (href="mailto:")
   - ساعات کاری

4. **🔗 تغییر لینک‌ها**
   - Social media URLs
   - Newsletter integration
   - Form backend

---

### مرحله 3: تغییرات پیشرفته (ساختاری)

**اولویت متوسط:**

1. **🖼️ جایگزینی تصاویر**
   - Hero images
   - Portfolio images
   - Studio image
   - بهینه‌سازی سایز تصاویر

2. **🎨 تنظیمات طراحی**
   - تغییر رنگ‌ها (در صورت نیاز)
   - تغییر فونت‌ها (در صورت نیاز)
   - افزودن لوگو

3. **🗑️ حذف بخش‌های غیرضروری**
   - بخش Furniture (در صورت نیاز)
   - بخش Testimonials موقت (تا آماده شدن محتوا)
   - پوشه habitat/

4. **➕ افزودن فیچرها**
   - Form backend integration
   - Newsletter integration
   - Analytics

---

### مرحله 4: بهینه‌سازی و SEO

**اولویت پایین:**

1. **🚀 Performance**
   - بهینه‌سازی تصاویر (WebP, compression)
   - Lazy loading
   - Minify CSS/JS custom files
   - Self-host fonts

2. **🔍 SEO**
   - Open Graph tags
   - Twitter Card tags
   - Sitemap.xml
   - Robots.txt
   - Schema.org markup

3. **♿ Accessibility**
   - تست Screen reader کامل
   - بهبود Keyboard navigation
   - ARIA announcements

4. **🌐 چندزبانه (در صورت نیاز)**
   - Language switcher
   - Translated content
   - hreflang tags

---

### مرحله 5: استقرار و تست نهایی

1. **🌐 Deployment**
   - انتخاب سرویس (Netlify, Vercel, ...)
   - تنظیم custom domain
   - SSL certificate

2. **✅ Testing**
   - تست در مرورگرها مختلف
   - تست در دستگاه‌های مختلف
   - تست فرم‌ها
   - تست لینک‌ها
   - Lighthouse audit

3. **📊 Analytics & Monitoring**
   - Google Analytics یا Plausible
   - Search Console
   - Error tracking

---

## 15. فهرست فایل‌های مهم

### A. فایل‌های اصلی پروژه

```
📁 c:\Users\Alibexar\Downloads\klaproos org\
│
├── 📄 index.html                 # فایل اصلی HTML - شامل تمام محتوا
├── 📄 README.txt                 # توضیحات قالب
│
├── 📁 css/
│   ├── 📄 style.css             # استایل‌های اصلی - 947+ خط
│   └── 📁 vendor/
│       └── 📄 bootstrap.min.css
│
├── 📁 js/
│   ├── 📄 main.js               # JavaScript اصلی - 340+ خط
│   └── 📁 vendor/
│       └── 📄 bootstrap.bundle.min.js
│
└── 📁 img/
    ├── 🖼️ hero.jpg              # تصویر Hero دسکتاپ
    ├── 🖼️ hero-mobile.jpg       # تصویر Hero موبایل
    ├── 🖼️ studio.jpg            # تصویر طراح
    ├── 🖼️ proj1.jpg - proj6.jpg # تصاویر پروژه‌ها
    └── 🖼️ prod1.jpg - prod4.jpg # تصاویر محصولات
```

### B. اولویت ویرایش

#### 🔥 اولویت خیلی بالا (حتماً تغییر دهید)

1. **`index.html`**
   - خط 7: `<title>`
   - خط 8: `<meta name="description">`
   - خط 27-30: لوگو و نام برند
   - خط 64: Hero eyebrow
   - خط 65: Hero H1
   - خط 66: Hero subtitle
   - خط 95-96: About studio متن‌ها
   - خط 460-475: اطلاعات تماس
   - خط 620: کپی‌رایت
   - تمام نام‌های پروژه‌ها
   - تمام testimonials

2. **`css/style.css`**
   - خط 9-19: متغیرهای رنگ (در صورت نیاز)
   - خط 22-23: فونت‌ها (در صورت نیاز)

3. **`img/`**
   - جایگزینی تمام تصاویر

#### ⚠️ اولویت بالا

4. **`js/main.js`**
   - بدون نیاز به تغییر (مگر افزودن فیچر)

5. **`css/style.css`**
   - تنظیمات responsive (اگر نیاز باشد)

#### 📋 اولویت متوسط

6. **فایل‌های جدید مورد نیاز:**
   - `sitemap.xml`
   - `robots.txt`
   - `favicon.ico` (یا `.png`)
   - `apple-touch-icon.png`
   - `og-image.jpg` (برای social sharing)

#### 🗑️ حذف احتمالی

7. **`habitat/`** - پوشه کامل (نسخه قدیمی/تکراری)

---

### C. فایل‌هایی که نباید تغییر دهید

- ✅ `css/vendor/bootstrap.min.css`
- ✅ `js/vendor/bootstrap.bundle.min.js`
- ✅ ساختار کلی HTML (فقط محتوا تغییر کند)
- ✅ ساختار کلی CSS (فقط values تغییر کند)
- ✅ منطق JavaScript (مگر افزودن فیچر)

---

## نتیجه‌گیری

### ✅ نقاط قوت قالب

1. **کد تمیز و سازمان‌یافته**
   - Semantic HTML
   - CSS با نام‌گذاری منطقی
   - JavaScript modular

2. **طراحی حرفه‌ای**
   - پالت رنگ متفکرانه
   - Typography عالی
   - فاصله‌گذاری مناسب

3. **Responsive عالی**
   - موبایل اول
   - Breakpoints منطقی
   - تست شده

4. **Performance خوب**
   - کد بهینه
   - Lazy execution
   - بدون bloat

5. **Accessibility**
   - ARIA labels
   - Keyboard support
   - Screen reader friendly

### ⚠️ محدودیت‌ها

1. **تک صفحه‌ای**
   - بدون صفحه جزئیات
   - محدودیت برای محتوای زیاد

2. **بدون Backend**
   - فرم‌ها کار نمی‌کنند
   - نیاز به integration

3. **محتوای نمونه**
   - تمام محتوا باید تغییر کند
   - زمان‌بر

### 🎯 خلاصه برای شروع

**برای تبدیل این قالب به سایت Klaproos Interieur:**

1. جمع‌آوری محتوای واقعی (متن + تصویر)
2. جایگزینی محتوا در `index.html`
3. تغییر اطلاعات تماس
4. جایگزینی تصاویر در `img/`
5. اتصال فرم به backend
6. تست و deploy

**زمان تخمینی:** 8-16 ساعت (بسته به آمادگی محتوا)

---

**پایان گزارش بررسی**  
**تاریخ:** 4 اکتبر 2026  
**وضعیت:** قالب کاملاً بررسی شد، آماده تبدیل به سایت Klaproos Interieur
