/* ==========================================================================
   KLAPROOS INTERIEUR — Immutable Gallery & Before/After Baseline Defaults
   NL / EN / FA texts synchronized with original website HTML & JS.
   ========================================================================== */

export const GALLERY_CHROME_DEFAULT = {
  nl: {
    eyebrow: 'INTERIEUR INSPIRATIE',
    title: 'Ruimtes waar licht en materiaal samenkomen.',
    filterAriaLabel: 'Filter interieur ruimtes op categorie',
    filters: {
      all: 'Alle Ruimtes',
      living: 'Woonkamer',
      kitchen: 'Keuken',
      bedroom: 'Slaapkamer',
      bath: 'Badkamer',
      workspace: 'Werkruimte'
    },
    cats: {
      living: 'Woonkamer',
      kitchen: 'Keuken',
      bedroom: 'Slaapkamer',
      bath: 'Badkamer',
      workspace: 'Werkruimte'
    },
    ctaText: 'Plan advies voor deze stijl',
    ctaUrl: 'consultation.html',
    emptyText: 'Geen projecten beschikbaar in deze categorie.'
  },
  en: {
    eyebrow: 'INTERIOR INSPIRATION',
    title: 'Spaces shaped around the light.',
    filterAriaLabel: 'Filter interior spaces by category',
    filters: {
      all: 'All Spaces',
      living: 'Living Room',
      kitchen: 'Kitchen',
      bedroom: 'Bedroom',
      bath: 'Bathroom',
      workspace: 'Workspace'
    },
    cats: {
      living: 'Living Room',
      kitchen: 'Kitchen',
      bedroom: 'Bedroom',
      bath: 'Bathroom',
      workspace: 'Workspace'
    },
    ctaText: 'Consult for this space',
    ctaUrl: 'consultation.html',
    emptyText: 'No spaces available in this category.'
  },
  fa: {
    eyebrow: 'الهام‌های طراحی داخلی',
    title: 'فضاهایی شکل‌گرفته در هارمونی با نور.',
    filterAriaLabel: 'فیلتر فضاهای داخلی بر اساس دسته‌بندی',
    filters: {
      all: 'همه فضاها',
      living: 'نشیمن',
      kitchen: 'آشپزخانه',
      bedroom: 'اتاق خواب',
      bath: 'حمام و اسپا',
      workspace: 'فضای کار'
    },
    cats: {
      living: 'نشیمن',
      kitchen: 'آشپزخانه',
      bedroom: 'اتاق خواب',
      bath: 'حمام و اسپا',
      workspace: 'فضای کار'
    },
    ctaText: 'مشاوره برای این طرح و فضا',
    ctaUrl: 'consultation.html',
    emptyText: 'هیچ پروژه‌ای در این دسته‌بندی یافت نشد.'
  }
};

export const GALLERY_ITEMS_DEFAULT = [
  // Living Room
  {
    id: 'living-1',
    category: 'living',
    imageUrl: 'img/living-1.webp',
    displayOrder: 1,
    showInAll: true,
    isVisible: true,
    i18n: {
      nl: { label: 'Moderne Eiken Woonkamer', tag: 'Eikenhout & Bouclé • Warm minimalistisch', alt: 'Moderne Eiken Woonkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Modern Oak Living Room', tag: 'Oak & Bouclé • Warm minimalism', alt: 'Modern Oak Living Room', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'اتاق نشیمن بلوط مدرن', tag: 'چوب بلوط طبیعی و بوکله • مینیمالیسم گرم', alt: 'اتاق نشیمن بلوط مدرن', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'living-2',
    category: 'living',
    imageUrl: 'img/living-2.webp',
    displayOrder: 2,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Bouclé Lounge Salon', tag: 'Natuurlijk licht • Texturen in balans', alt: 'Bouclé Lounge Salon', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Bouclé Lounge Salon', tag: 'Natural light • Balanced textures', alt: 'Bouclé Lounge Salon', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سالن نشیمن با مبلمان بوکله', tag: 'نور طبیعی گسترده • هارمونی بافت‌ها', alt: 'سالن نشیمن با مبلمان بوکله', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'living-3',
    category: 'living',
    imageUrl: 'img/living-3.webp',
    displayOrder: 3,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Fjord Woon- & Eetkamer', tag: 'Scandinavische esthetiek • Rust & ruimte', alt: 'Fjord Woon- & Eetkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Fjord Living & Dining', tag: 'Scandinavian aesthetic • Serene space', alt: 'Fjord Living & Dining', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'نشیمن و غذاخوری فیورد', tag: 'زیبایی‌شناسی اسکاندیناوی • آرامش فضا', alt: 'نشیمن و غذاخوری فیورد', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'living-4',
    category: 'living',
    imageUrl: 'img/living-4.webp',
    displayOrder: 4,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Grachtenpand Woonkamer', tag: 'Historisch pand • Tijdloze architectuur', alt: 'Grachtenpand Woonkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Canal House Living', tag: 'Historic canal house • Timeless architecture', alt: 'Canal House Living', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'نشیمن تاریخی کانال', tag: 'معماری اصیل • تناسبات چشم‌نواز', alt: 'نشیمن تاریخی کانال', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'living-5',
    category: 'living',
    imageUrl: 'img/living-5.webp',
    displayOrder: 5,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Minimalistische Galerij', tag: 'Galerij concept • Eigentijdse elegantie', alt: 'Minimalistische Galerij', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Minimalist Gallery Living', tag: 'Gallery concept • Contemporary elegance', alt: 'Minimalist Gallery Living', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'نشیمن گالری مینیمال', tag: 'کانسپت گالری مدرن • خطوط خالص', alt: 'نشیمن گالری مینیمال', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },

  // Kitchen
  {
    id: 'kitchen-1',
    category: 'kitchen',
    imageUrl: 'img/kitchen-1.webp',
    displayOrder: 6,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Groene & Marmeren Keuken', tag: 'Verde marmer • Handgemaakte eik', alt: 'Groene & Marmeren Keuken', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Verdant Marble Kitchen', tag: 'Verdant marble • Bespoke oak', alt: 'Verdant Marble Kitchen', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'آشپزخانه سنگ مرمر و سبز', tag: 'سنگ مرمر سبز • چوب بلوط دست‌ساز', alt: 'آشپزخانه سنگ مرمر و سبز', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'kitchen-2',
    category: 'kitchen',
    imageUrl: 'img/kitchen-2.webp',
    displayOrder: 7,
    showInAll: true,
    isVisible: true,
    i18n: {
      nl: { label: 'Monolithisch Keukeneiland', tag: 'Monolithisch eiland • Naadloos design', alt: 'Monolithisch Keukeneiland', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Monolithic Kitchen Island', tag: 'Monolithic island • Seamless craft', alt: 'Monolithic Kitchen Island', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'جزیره آشپزخانه یکپارچه', tag: 'جزیره یکپارچه مونولیتیک • طراحی پیوسته', alt: 'جزیره آشپزخانه یکپارچه', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'kitchen-3',
    category: 'kitchen',
    imageUrl: 'img/kitchen-3.webp',
    displayOrder: 8,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Scandinavische Atelier Keuken', tag: 'Atelier stijl • Warme messing accenten', alt: 'Scandinavische Atelier Keuken', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Scandinavian Atelier Kitchen', tag: 'Atelier style • Warm brass accents', alt: 'Scandinavian Atelier Kitchen', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'آشپزخانه استودیو اسکاندیناوی', tag: 'طراحی استودیویی • یراق‌آلات برنجی مات', alt: 'آشپزخانه استودیو اسکاندیناوی', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'kitchen-4',
    category: 'kitchen',
    imageUrl: 'img/kitchen-4.webp',
    displayOrder: 9,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Klassieke Pantry Keuken', tag: 'Klassiek & modern • Maatwerk kasten', alt: 'Klassieke Pantry Keuken', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Classic Pantry Kitchen', tag: 'Classic & modern • Custom cabinetry', alt: 'Classic Pantry Kitchen', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'آشپزخانه کلاسیک پنسی', tag: 'ترکیب مدرن و کلاسیک • کابینت سفارشی', alt: 'آشپزخانه کلاسیک پنسی', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'kitchen-5',
    category: 'kitchen',
    imageUrl: 'img/kitchen-5.webp',
    displayOrder: 10,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Tactiele Studio Keuken', tag: 'Tactiele texturen • Pure ambacht', alt: 'Tactiele Studio Keuken', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Tactile Studio Kitchen', tag: 'Tactile surfaces • Pure artisanal finish', alt: 'Tactile Studio Kitchen', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'آشپزخانه استودیو لمسی', tag: 'بافت‌های لمسی لوکس • مهندسی دقیق', alt: 'آشپزخانه استودیو لمسی', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },

  // Bedroom
  {
    id: 'bedroom-1',
    category: 'bedroom',
    imageUrl: 'img/bedroom-1.webp',
    displayOrder: 11,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Notenhout Slaapsuite', tag: 'Notenhout suite • Zachte tinten', alt: 'Notenhout Slaapsuite', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Walnut Bedroom Suite', tag: 'Walnut suite • Soft palettes', alt: 'Walnut Bedroom Suite', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سوئیت اتاق خواب گردو', tag: 'سوئیت مستر گردو • پالت رنگی خنثی', alt: 'سوئیت اتاق خواب گردو', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bedroom-2',
    category: 'bedroom',
    imageUrl: 'img/bedroom-2.webp',
    displayOrder: 12,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Japandi Slaapvertrek', tag: 'Japandi heiligdom • Eenvoud & rust', alt: 'Japandi Slaapvertrek', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Japandi Sleeping Sanctuary', tag: 'Japandi sanctuary • Quiet simplicity', alt: 'Japandi Sleeping Sanctuary', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'اتاق خواب سبک جاپندی', tag: 'پناهگاه آرامش سبک جاپندی • سادگی اصیل', alt: 'اتاق خواب سبک جاپندی', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bedroom-3',
    category: 'bedroom',
    imageUrl: 'img/bedroom-3.webp',
    displayOrder: 13,
    showInAll: true,
    isVisible: true,
    i18n: {
      nl: { label: 'Loft Slaapkamer Suite', tag: 'Loft architectuur • Open gevoel', alt: 'Loft Slaapkamer Suite', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Loft Bedroom Suite', tag: 'Loft architecture • Airy elevation', alt: 'Loft Bedroom Suite', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سوئیت خواب زیرشیروانی', tag: 'طراحی لافت زیرشیروانی • سقف مرتفع', alt: 'سوئیت خواب زیرشیروانی', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bedroom-4',
    category: 'bedroom',
    imageUrl: 'img/bedroom-4.webp',
    displayOrder: 14,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Paviljoen Gastensuite', tag: 'Gastensuite • Hotel chique comfort', alt: 'Paviljoen Gastensuite', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Pavilion Guest Suite', tag: 'Guest pavilion • Boutique hotel comfort', alt: 'Pavilion Guest Suite', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سوئیت مهمان پاویون', tag: 'پاویون مهمان • راحتی هتل‌های ۵ ستاره', alt: 'سوئیت مهمان پاویون', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bedroom-5',
    category: 'bedroom',
    imageUrl: 'img/bedroom-5.webp',
    displayOrder: 15,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Warme Amber Slaapkamer', tag: 'Warme amber tinten • Geborgen sfeer', alt: 'Warme Amber Slaapkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Warm Amber Bedroom', tag: 'Amber glow • Intimate warmth', alt: 'Warm Amber Bedroom', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'اتاق خواب کهربایی گرم', tag: 'تنالیته کهربایی گرم • نورپردازی لایه‌ای', alt: 'اتاق خواب کهربایی گرم', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },

  // Bath
  {
    id: 'bath-1',
    category: 'bath',
    imageUrl: 'img/bath-1.webp',
    displayOrder: 16,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Travertin Badkamer Suite', tag: 'Travertijn natuursteen • Spa suite', alt: 'Travertin Badkamer Suite', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Travertine Bathroom Suite', tag: 'Travertine stone • Spa suite', alt: 'Travertine Bathroom Suite', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سوئیت حمام تراورتن', tag: 'سنگ طبیعی تراورتن • سوئیت اسپا خانگی', alt: 'سوئیت حمام تراورتن', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bath-2',
    category: 'bath',
    imageUrl: 'img/bath-2.webp',
    displayOrder: 17,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Terrazzo Inloopdouche', tag: 'Terrazzo inloopdouche • Zuivere lijnen', alt: 'Terrazzo Inloopdouche', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Terrazzo Walk-in Shower', tag: 'Terrazzo walk-in shower • Clean lines', alt: 'Terrazzo Walk-in Shower', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'دوش حمام سرامیک تراتزو', tag: 'دوش توکار تراتزو • جزئیات دقیق', alt: 'دوش حمام سرامیک تراتزو', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bath-3',
    category: 'bath',
    imageUrl: 'img/bath-3.webp',
    displayOrder: 18,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Woonbeton Wellness Badkamer', tag: 'Woonbeton & eik • Wellness oase', alt: 'Woonbeton Wellness Badkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Cast Concrete Wellness Bath', tag: 'Cast concrete & timber • Wellness oasis', alt: 'Cast Concrete Wellness Bath', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'حمام بتنی ارگانیک اسپا', tag: 'بتن ارگانیک و چوب بلوط • واحه سلامت', alt: 'حمام بتنی ارگانیک اسپا', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bath-4',
    category: 'bath',
    imageUrl: 'img/bath-4.webp',
    displayOrder: 19,
    showInAll: true,
    isVisible: true,
    i18n: {
      nl: { label: 'Kalksteen & Eiken Badkamer', tag: 'Kalksteen afwerking • Serene esthetiek', alt: 'Kalksteen & Eiken Badkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Limestone & Oak Bath', tag: 'Limestone textures • Serene aesthetic', alt: 'Limestone & Oak Bath', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'حمام سنگ آهک و چوب بلوط', tag: 'سنگ آهک مات • اتمسفر مینیمال آرامش‌بخش', alt: 'حمام سنگ آهک و چوب بلوط', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'bath-5',
    category: 'bath',
    imageUrl: 'img/bath-5.webp',
    displayOrder: 20,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Monastieke Spa Suite', tag: 'Monastieke eenvoud • Pure ontspanning', alt: 'Monastieke Spa Suite', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Monastic Spa Suite', tag: 'Monastic purity • Ultimate relaxation', alt: 'Monastic Spa Suite', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سوئیت اسپا مینیمال', tag: 'سبک مونکس مدرن • آرامش خالص', alt: 'سوئیت اسپا مینیمال', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },

  // Workspace
  {
    id: 'workspace-1',
    category: 'workspace',
    imageUrl: 'img/workspace-1.webp',
    displayOrder: 21,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Studio Loft Werkruimte', tag: 'Studio loft • Creatieve flow', alt: 'Studio Loft Werkruimte', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Studio Loft Workspace', tag: 'Studio loft • Creative flow', alt: 'Studio Loft Workspace', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'فضای کاری استودیو لافت', tag: 'استودیو لافت مدرن • جریان خلاقیت', alt: 'فضای کاری استودیو لافت', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'workspace-2',
    category: 'workspace',
    imageUrl: 'img/workspace-2.webp',
    displayOrder: 22,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Architectonische Werkkamer', tag: 'Architectonische werkkamer • Focus', alt: 'Architectonische Werkkamer', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Architectural Study', tag: 'Architectural study • Deep focus', alt: 'Architectural Study', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'اتاق مطالعه معماری', tag: 'اتاق مطالعه معماری • تمرکز عمیق', alt: 'اتاق مطالعه معماری', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'workspace-3',
    category: 'workspace',
    imageUrl: 'img/workspace-3.webp',
    displayOrder: 23,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Akoestisch Houten Kantoor', tag: 'Akoestisch hout • Optimale rust', alt: 'Akoestisch Houten Kantoor', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Acoustic Timber Office', tag: 'Acoustic timber • Acoustic peace', alt: 'Acoustic Timber Office', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'دفتر چوبی آکوستیک', tag: 'چوب‌های آکوستیک • سکوت و انضباط', alt: 'دفتر چوبی آکوستیک', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'workspace-4',
    category: 'workspace',
    imageUrl: 'img/workspace-4.webp',
    displayOrder: 24,
    showInAll: false,
    isVisible: true,
    i18n: {
      nl: { label: 'Exclusieve Bibliotheek', tag: 'Exclusieve bibliotheek • Maatwerk', alt: 'Exclusieve Bibliotheek', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Exclusive Library & Study', tag: 'Private library • Bespoke shelving', alt: 'Exclusive Library & Study', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'کتابخانه و اتاق کار لوکس', tag: 'کتابخانه اختصاصی • قفسه‌بندی لوکس', alt: 'کتابخانه و اتاق کار لوکس', ctaText: '', ctaUrl: 'consultation.html' }
    }
  },
  {
    id: 'workspace-5',
    category: 'workspace',
    imageUrl: 'img/workspace-5.webp',
    displayOrder: 25,
    showInAll: true,
    isVisible: true,
    i18n: {
      nl: { label: 'Garden Studio Suite', tag: 'Tuinstudio • Verbinding met de natuur', alt: 'Garden Studio Suite', ctaText: '', ctaUrl: 'consultation.html' },
      en: { label: 'Garden Studio Suite', tag: 'Garden studio • Nature-immersed office', alt: 'Garden Studio Suite', ctaText: '', ctaUrl: 'consultation.html' },
      fa: { label: 'سوئیت کاری مشرف به باغ', tag: 'استودیو مشرف به باغ • الهام از طبیعت', alt: 'سوئیت کاری مشرف به باغ', ctaText: '', ctaUrl: 'consultation.html' }
    }
  }
];

export const BA_CHROME_DEFAULT = {
  nl: {
    eyebrow: 'VOOR & NA REALISATIES',
    title: 'Transformaties in detail.',
    lead: 'Sleep het scheidingsvlak naar links of rechts en ervaar het volledige contrast — van de oorspronkelijke staat tot het afgewerkte architecturale resultaat.',
    beforeBadge: 'VOOR',
    afterBadge: 'NA',
    hint: 'Sleep scheiding om te vergelijken',
    prevLabel: 'Vorig project',
    nextLabel: 'Volgend project'
  },
  en: {
    eyebrow: 'BEFORE & AFTER REALIZATIONS',
    title: 'Transformations in detail.',
    lead: 'Drag the comparison divider left or right to experience the complete architectural shift from initial state to finished craft.',
    beforeBadge: 'BEFORE',
    afterBadge: 'AFTER',
    hint: 'Drag divider to compare',
    prevLabel: 'Previous project',
    nextLabel: 'Next project'
  },
  fa: {
    eyebrow: 'پروژه‌های قبل و بعد',
    title: 'تغییرات با جزئیات دقیق.',
    lead: 'خط تقسیم‌کننده را به چپ یا راست بکشید و تضاد کامل معماری را از وضعیت اولیه تا نتیجه نهایی با طراحی دقیق تجربه کنید.',
    beforeBadge: 'قبل',
    afterBadge: 'بعد',
    hint: 'برای مقایسه، خط جداکننده را بکشید',
    prevLabel: 'پروژه قبلی',
    nextLabel: 'پروژه بعدی'
  }
};

export const BA_PROJECTS_DEFAULT = [
  {
    id: 'ba-proj-1',
    projectNumber: 1,
    displayOrder: 1,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-1-before.webp',
    afterImageUrl: 'img/before-after/after/project-1-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'WOONKAMER',
        title: 'Nieuwe Woonkamer met Bouclé',
        meta: 'Amsterdam · 2024',
        description: 'Een volledige herontwerp die schoonheid en functionaliteit samenvoegt — fijne gipsmuren, eenvoudige en ongecompliceerde architectonische elementen en gebogen bouclé meubels die samen een warme en uitnodigende ruimte creëren; warmte die voortkomt uit eenvoudigheid en evenwicht.',
        altBefore: 'Woonkamer voor renovatie',
        altAfter: 'Woonkamer na Klaproos Interieur renovatie',
        beforeLabel: '',
        afterLabel: '',
        aboveText: '',
        belowText: '',
        ctaText: '',
        ctaSubtext: '',
        ctaUrl: 'consultation.html'
      },
      en: {
        category: 'LIVING ROOM',
        title: 'Family Living Room with Bouclé Furniture',
        meta: 'Amsterdam · 2024',
        description: 'A complete redesign merging beauty and functionality — delicate plaster walls, simple and unpretentious architectural details, and curved bouclé furniture together creating a warm and inviting space; warmth born from simplicity and balance.',
        altBefore: 'Living room before renovation',
        altAfter: 'Living room after Klaproos Interieur renovation',
        beforeLabel: '',
        afterLabel: '',
        aboveText: '',
        belowText: '',
        ctaText: '',
        ctaSubtext: '',
        ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق نشیمن',
        title: 'اتاق نشیمن خانوادگی با مبلمان بوکله',
        meta: 'آمستردام · ۲۰۲۴',
        description: 'بازطراحی کامل فضایی که زیبایی و کارایی را در هم می‌آمیزد؛ دیوارهایی با پوشش گچی ظریف، جزئیات معماری ساده و بی‌تکلف و مبلمان منحنی با پارچهٔ بوکله، در کنار هم فضایی گرم و دلنشین می‌سازند؛ گرمایی برخاسته از سادگی و تعادل.',
        altBefore: 'اتاق نشیمن قبل از تعمیر',
        altAfter: 'اتاق نشیمن پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '',
        afterLabel: '',
        aboveText: '',
        belowText: '',
        ctaText: '',
        ctaSubtext: '',
        ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-2',
    projectNumber: 2,
    displayOrder: 2,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-2-before.webp',
    afterImageUrl: 'img/before-after/after/project-2-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'KEUKEN',
        title: 'Moderne Keuken met Eiland',
        meta: 'Rotterdam · 2024',
        description: 'Een eigentijdse keuken waar functionaliteit en schoonheid samenkomen — strakke kabinetlijnen, een massief eiken eiland met geïntegreerde spoelbak en zachte indirecte verlichting die warmte en uitnodiging creëert.',
        altBefore: 'Keuken voor renovatie',
        altAfter: 'Keuken na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'KITCHEN',
        title: 'Modern Kitchen with Island',
        meta: 'Rotterdam · 2024',
        description: 'A contemporary kitchen where functionality and beauty converge — clean cabinet lines, a solid oak island with integrated sink, and soft indirect lighting creating warmth and invitation.',
        altBefore: 'Kitchen before renovation',
        altAfter: 'Kitchen after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'آشپزخانه',
        title: 'آشپزخانه مدرن با جزیره',
        meta: 'روتردام · ۲۰۲۴',
        description: 'آشپزخانه‌ای مدرن که کارایی و زیبایی با هم آمیخته‌اند — خطوط کابینتی صاف، جزیره چوبی جامد با سینک ادغام‌شده و نور پردازی ملایم که گرما و دعوت‌کنندگی ایجاد می‌کند.',
        altBefore: 'آشپزخانه قبل از تعمیر',
        altAfter: 'آشپزخانه پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-3',
    projectNumber: 3,
    displayOrder: 3,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-3-before.webp',
    afterImageUrl: 'img/before-after/after/project-3-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'SLAAPKAMER',
        title: 'Slaapkamer met Sculpturaal Bed',
        meta: 'Amsterdam · 2024',
        description: 'Een warme en uitnodigende slaapkamer met een opvallend sculpturaal bed, zachte verlichting en een evenwichtige mix van houttexturen en stoffen die een gevoel van comfortabele elegantie oproepen.',
        altBefore: 'Slaapkamer voor renovatie',
        altAfter: 'Slaapkamer na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'BEDROOM',
        title: 'Bedroom with Sculptural Bed',
        meta: 'Amsterdam · 2024',
        description: 'A warm and inviting bedroom featuring a striking sculptural bed, soft lighting and a harmonious blend of wood textures and fabrics that evoke a sense of comfortable elegance.',
        altBefore: 'Bedroom before renovation',
        altAfter: 'Bedroom after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق خواب',
        title: 'اتاق خواب ساده',
        meta: 'آمستردام · ۲۰۲۴',
        description: 'اتاق خوابی ساده و مینیمال با تخت چوبی، پتوی پشمی و دیوارهای سفید که حس آرامش و سادگی را منتقل می‌کند.',
        altBefore: 'اتاق خواب قبل از تعمیر',
        altAfter: 'اتاق خواب پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-4',
    projectNumber: 4,
    displayOrder: 4,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-4-before.webp',
    afterImageUrl: 'img/before-after/after/project-4-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'EETKAMER',
        title: 'Sfeervolle Eetkamer op Maat',
        meta: 'Eindhoven · 2024',
        description: 'Een warme en verfijnde eetkamer rond een massief houten eettafel met comfortabele bouclé stoelen, subtiele indirecte plafondverlichting en een minimalistisch dressoir.',
        altBefore: 'Eetkamer voor renovatie',
        altAfter: 'Eetkamer na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'DINING ROOM',
        title: 'Warm Bespoke Dining Room',
        meta: 'Eindhoven · 2024',
        description: 'A warm and refined dining space centered around a solid wood dining table, curved bouclé seating, subtle indirect cove lighting, and a serene custom sideboard.',
        altBefore: 'Dining room before renovation',
        altAfter: 'Dining room after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق ناهار خوری',
        title: 'اتاق ناهار خوری با میز چوبی',
        meta: 'آیندهوون · ۲۰۲۴',
        description: 'اتاق ناهار خوری با میز چوبی بزرگ، صندلی‌های راحت بوکله، نورپردازی مخفی سقف و کنسول مینیمال که فضایی گرم و دعوت‌کننده برای جمع‌های خانوادگی می‌سازد.',
        altBefore: 'اتاق ناهار خوری قبل از تعمیر',
        altAfter: 'اتاق ناهار خوری پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-5',
    projectNumber: 5,
    displayOrder: 5,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-5-before.webp',
    afterImageUrl: 'img/before-after/after/project-5-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'HAL',
        title: 'Luxe Entree Gang',
        meta: 'Amsterdam · 2024',
        description: 'Een verfijnde en luxueuze gang die leidt naar de hoofdingang — maatwerk houten kastenwand, gestreepte architectonische details, slimme verlichting en een boogspiegel die een onvergetelijke eerste indruk creëren.',
        altBefore: 'Hal voor renovatie',
        altAfter: 'Hal na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'ENTRANCE HALL',
        title: 'Luxe Entryway Corridor',
        meta: 'Amsterdam · 2024',
        description: 'A sophisticated and luxurious corridor leading to the main entrance — bespoke timber cabinetry, fluted architectural wall details, warm LED mirror lighting, and travertine console creating a memorable first impression.',
        altBefore: 'Entrance hall before renovation',
        altAfter: 'Entrance hall after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'ورودی',
        title: 'راهروی ورودی لوکس',
        meta: 'آمستردام · ۲۰۲۴',
        description: 'راهرویی شیک و کاربردی در ورودی خانه با کمدهای چوبی یکپارچه، دیوارپوش شیاردار، آینه قوسی با نور مخفی و کنسول تراورتن که اولین تصویر ماندگار و گرم از خانه را خلق می‌کند.',
        altBefore: 'راهروی ورودی قبل از تعمیر',
        altAfter: 'راهروی ورودی پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-6',
    projectNumber: 6,
    displayOrder: 6,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-6-before.webp',
    afterImageUrl: 'img/before-after/after/project-6-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'BADKAMER',
        title: 'Travertijn Luxe Badkamer',
        meta: 'Groningen · 2023',
        description: 'Een minimalistische wellness-retraite bekleed met warm travertijn steen — sculpturale messing-fittingen, een verlichte spiegel en zwevende notenhout-wastafel met open planken creëren serene verfijning.',
        altBefore: 'Badkamer voor renovatie',
        altAfter: 'Badkamer na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'BATHROOM',
        title: 'Travertine Stone Wellness Bath',
        meta: 'Groningen · 2023',
        description: 'A minimalist wellness retreat clad in warm travertine stone — sculptural brass fixtures, a backlit mirror, and floating walnut vanity with open shelving create serene sophistication.',
        altBefore: 'Bathroom before renovation',
        altAfter: 'Bathroom after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'حمام',
        title: 'حمام لوکس تراورتن',
        meta: 'گرونینگن · ۲۰۲۳',
        description: 'پناهگاه سلامت مینیمال پوشیده‌شده با سنگ تراورتن گرم — تجهیزات فلزی برنجی مجسمه‌ای، آینه با نور مخفی و روشویی شناور گردویی پیچیدگی آرام را ایجاد می‌کند.',
        altBefore: 'حمام قبل از تعمیر',
        altAfter: 'حمام پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-7',
    projectNumber: 7,
    displayOrder: 7,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-7-before.webp',
    afterImageUrl: 'img/before-after/after/project-7-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'WOONKAMER',
        title: 'Galerij-Geïnspireerde Minimalistische Woonkamer',
        meta: 'Haarlem · 2024',
        description: 'Een woonkamer ontworpen als een gecureerde galerij — hoge plafonds, warme eikenhouten vitrinekast met indirecte verlichting, een sculpturale gebogen bank en marmeren salontafel.',
        altBefore: 'Woonkamer voor renovatie',
        altAfter: 'Woonkamer na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'LIVING ROOM',
        title: 'Gallery-Inspired Minimalist Living',
        meta: 'Haarlem · 2024',
        description: 'A living sanctuary designed as a curated gallery — high ceilings with cove lighting, a bespoke timber shelving wall, curved bouclé sofa, and sculptural marble coffee table.',
        altBefore: 'Living room before renovation',
        altAfter: 'Living room after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق نشیمن',
        title: 'اتاق نشیمن مینیمال و گالری‌گونه',
        meta: 'هارلم · ۲۰۲۴',
        description: 'اتاق نشیمنی الهام‌گرفته از گالری با قفسه‌بندی چوبی سرتاسری، نورپردازی مخفی سقف، مبل منحنی و میز جلو مبلی مرمرین که آرامش و زیبایی‌شناسی اصیل را تداعی می‌کند.',
        altBefore: 'اتاق نشیمن قبل از تعمیر',
        altAfter: 'اتاق نشیمن پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-8',
    projectNumber: 8,
    displayOrder: 8,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-8-before.webp',
    afterImageUrl: 'img/before-after/after/project-8-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'WOONKAMER',
        title: 'Woonkamer met Houten TV Kast',
        meta: 'Eindhoven · 2024',
        description: 'Een warme en uitnodigende woonkamer ontworpen rond een ambachtelijke houten TV-kast; rijke houtdecor, comfortabele meubelen en zachte verlichting creëren een gezellige en stijlvolle ruimte voor familiebijeenkomsten.',
        altBefore: 'Woonkamer voor renovatie',
        altAfter: 'Woonkamer na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'LIVING ROOM',
        title: 'Living Room with Wooden TV Console',
        meta: 'Eindhoven · 2024',
        description: 'A warm and inviting living room designed around a crafted wooden TV console; rich wood decor, comfortable furnishings and soft lighting create a cozy and stylish space for family gatherings.',
        altBefore: 'Living room before renovation',
        altAfter: 'Living room after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق نشیمن',
        title: 'اتاق نشیمن با میز تلویزیون چوبی',
        meta: 'آیندهوون · ۲۰۲۴',
        description: 'اتاق نشیمنی گرم و دعوت‌کننده که به اطراف میز تلویزیون چوبی شکل گرفته؛ دکوراسیون چوبی غنی، مبلمان راحت و نورپردازی ملایم فضایی صمیمی و شیک برای جمع‌های خانوادگی ایجاد می‌کند.',
        altBefore: 'اتاق نشیمن قبل از تعمیر',
        altAfter: 'اتاق نشیمن پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-9',
    projectNumber: 9,
    displayOrder: 9,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-9-before.webp',
    afterImageUrl: 'img/before-after/after/project-9-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'WOONKAMER',
        title: 'Woonkamer met Sculpturale Vitrine',
        meta: 'Haarlem · 2024',
        description: 'Een boeiende woonkamer met een op maat gemaakte vitrinekast als blikvanger — verborgen plafondverlichting, interieurverlichting in de planken en een sculpturaal kunstwerk dat de ruimte tot leven brengt. Midden in de kamer staat een stijlvolle meubelgroep die uitnodigt tot ontmoeting.',
        altBefore: 'Woonkamer voor renovatie',
        altAfter: 'Woonkamer na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'LIVING ROOM',
        title: 'Living Room with Sculptural Vitrine',
        meta: 'Haarlem · 2024',
        description: 'An engaging living room with a bespoke vitrine cabinet as the focal point — concealed ceiling lighting, interior shelf illumination and a sculptural artwork bringing the space to life. In the centre, a stylish furniture group invites conversation.',
        altBefore: 'Living room before renovation',
        altAfter: 'Living room after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق نشیمن',
        title: 'اتاق نشیمن با ویترین مجسمه‌ای',
        meta: 'هارلم · ۲۰۲۴',
        description: 'اتاق نشیمنی جذاب با ویترینی برجسته به عنوان مرکز توجه — نور مخفی در سقف، نورپردازی درون قفسه‌ها و مجسمه‌ای هنری که فضای زنده می‌سازد. در میانه اتاق مبلمانی شیک و دعوت‌کننده برای گرد هم آوردن خانواده چیده شده‌اند.',
        altBefore: 'اتاق نشیمن قبل از تعمیر',
        altAfter: 'اتاق نشیمن پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-10',
    projectNumber: 10,
    displayOrder: 10,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-10-before.webp',
    afterImageUrl: 'img/before-after/after/project-10-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'WOONKAMER',
        title: 'Geïntegreerde Woon- & Eethoek',
        meta: 'Leiden · 2024',
        description: 'Een geïntegreerde woon- en eethoek waar het relaxatiegedeelte met bank en salontafel overloopt in de eettafel en verbonden is met de keuken. Warme tinten, natuurlijk hout en daglicht zorgen voor een sfeer die zowel kalm als intiem is.',
        altBefore: 'Woon- & eethoek voor renovatie',
        altAfter: 'Woon- & eethoek na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'LIVING & DINING',
        title: 'Integrated Living & Dining Space',
        meta: 'Leiden · 2024',
        description: 'An integrated living and dining area where the relaxation zone with sofa and coffee table flows seamlessly into the dining space and connects to the kitchen. Warm tones, natural wood, and abundant daylight create an atmosphere that is both calm and intimate.',
        altBefore: 'Living & dining area before renovation',
        altAfter: 'Living & dining area after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'اتاق نشیمن',
        title: 'فضای نشیمن و غذاخوری یکپارچه',
        meta: 'لاهه · ۲۰۲۴',
        description: 'این قسمت خانه، «فضای نشیمن و غذاخوری یکپارچه» است؛ جایی که محدودهٔ استراحت با مبل و میز جلو مبلی، در کنار میز غذاخوری قرار گرفته و به آشپزخانه متصل است. رنگ‌های گرم، چوب و نور طبیعی هم به آن حال‌وهوایی آرام و صمیمی داده‌اند.',
        altBefore: 'فضای نشیمن و غذاخوری قبل از تعمیر',
        altAfter: 'فضای نشیمن و غذاخوری پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-11',
    projectNumber: 11,
    displayOrder: 11,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-11-before.webp',
    afterImageUrl: 'img/before-after/after/project-11-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'STUDIEHOEK',
        title: 'Studie- & Rusthoek',
        meta: 'Arnhem · 2023',
        description: 'Deze hoek is de Studie- & Rusthoek van het huis; een knus hoekje met fauteuil, bijzettafel en leeslamp, ingericht voor lezen of een paar minuten rust. Een knus hoekje voor studie; tranquiliteit omarmd door hout en licht.',
        altBefore: 'Studiehoek voor renovatie',
        altAfter: 'Studiehoek na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'STUDY NOOK',
        title: 'Study & Relaxation Corner',
        meta: 'Arnhem · 2023',
        description: 'This corner is the home\'s Study & Relaxation Nook — a cozy spot with an armchair, side table, and reading lamp, arranged for reading or a few minutes of quiet. A cozy nook for study; tranquility embraced by wood and light.',
        altBefore: 'Study nook before renovation',
        altAfter: 'Study nook after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'فضای مطالعه',
        title: 'کنج مطالعه و استراحت',
        meta: 'آرنهم · ۲۰۲۳',
        description: 'این بخش، «کنج مطالعه و استراحت» خانه است؛ گوشه‌ای دنج با صندلی راحتی، میز کنارمبلی و چراغ مطالعه که برای کتاب‌خواندن یا چند دقیقه آرامش چیده شده است. کنجی دنج برای مطالعه؛ آرامش در آغوش چوب و نور.',
        altBefore: 'کنج مطالعه قبل از تعمیر',
        altAfter: 'کنج مطالعه پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  },
  {
    id: 'ba-proj-12',
    projectNumber: 12,
    displayOrder: 12,
    isVisible: true,
    beforeImageUrl: 'img/before-after/before/project-12-before.webp',
    afterImageUrl: 'img/before-after/after/project-12-after.webp',
    thumbImageUrl: '',
    i18n: {
      nl: {
        category: 'WERKRUIMTE',
        title: 'Thuiskantoor',
        meta: 'Zwolle · 2024',
        description: 'Deze sectie is het Thuiskantoor of Werk- & Studieruimte; met een houten bureau bij het raam, kantoorstoel en geïntegreerde kasten die een ordelijke en heldere omgeving voor werk creëren. Een thuiskantoor; focus in het kader van hout en licht.',
        altBefore: 'Thuiskantoor voor renovatie',
        altAfter: 'Thuiskantoor na Klaproos Interieur renovatie',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      en: {
        category: 'HOME OFFICE',
        title: 'Home Office',
        meta: 'Zwolle · 2024',
        description: 'This section is the Home Office or Work & Study Space; with a wooden desk by the window, office chair, and integrated cabinets that create a tidy and bright environment for work. A home office space; focus framed by wood and light.',
        altBefore: 'Home office before renovation',
        altAfter: 'Home office after Klaproos Interieur renovation',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      },
      fa: {
        category: 'فضای کاری',
        title: 'فضای کار خانگی',
        meta: 'زوول · ۲۰۲۴',
        description: 'این بخش، «اتاق کار خانگی» یا «فضای کار و مطالعه» است؛ با میز چوبی کنار پنجره، صندلی اداری و کمدهای یکپارچه که محیطی مرتب و روشن برای کار فراهم کرده‌اند. فضای کار خانگی؛ تمرکز در قاب چوب و نور.',
        altBefore: 'فضای کار خانگی قبل از تعمیر',
        altAfter: 'فضای کار خانگی پس از تعمیر کلاپروس اینتریور',
        beforeLabel: '', afterLabel: '', aboveText: '', belowText: '', ctaText: '', ctaSubtext: '', ctaUrl: 'consultation.html'
      }
    }
  }
];
