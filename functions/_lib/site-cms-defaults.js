/* ==========================================================================
   KLAPROOS INTERIEUR — Immutable Full Website CMS Baseline Defaults
   Covers Globals, Pages (SEO + Section Order), 23 Core Page Sections,
   7 Dynamic Collections, and 4 Custom Section Templates across NL / EN / FA.
   ========================================================================== */

export const SITE_CMS_SNAPSHOT_VERSION = '2026-full-cms-v2';
export const SUPPORTED_WEBSITE_LANGS = ['nl', 'en', 'fa'];

export const GLOBAL_SETTINGS_DEFAULTS = {
  site_identity: {
    brandName: 'Klaproos Interieur',
    logoUrl: '/img/klaproos-logo.webp',
    faviconUrl: '/favicon.svg',
    i18n: {
      nl: {
        brandTagline: 'Interieurarchitectuur & Maatwerkdesign',
        logoAlt: 'Klaproos Interieur logo',
        copyrightText: '© 2026 Klaproos Interieur · Alle rechten voorbehouden.'
      },
      en: {
        brandTagline: 'Interior Design & Bespoke Consultation',
        logoAlt: 'Klaproos Interieur logo',
        copyrightText: '© 2026 Klaproos Interieur · All rights reserved.'
      },
      fa: {
        brandTagline: 'طراحی داخلی و مبلمان سفارشی',
        logoAlt: 'لوگوی کلاپروس اینتریور',
        copyrightText: '© ۲۰۲۶ Klaproos Interieur · تمامی حقوق محفوظ است.'
      }
    }
  },

  header_nav: {
    i18n: {
      nl: {
        homeLabel: 'Home',
        servicesLabel: 'Diensten',
        contactLabel: 'Contact',
        aboutLabel: 'Over Ons',
        portfolioLabel: 'Portfolio',
        consultationCta: 'Vraag een Consultatie aan',
        menuOpenAria: 'Menu openen',
        menuCloseAria: 'Menu sluiten'
      },
      en: {
        homeLabel: 'Home',
        servicesLabel: 'Services',
        contactLabel: 'Contact',
        aboutLabel: 'About Us',
        portfolioLabel: 'Work',
        consultationCta: 'Request a Consultation',
        menuOpenAria: 'Open navigation menu',
        menuCloseAria: 'Close navigation menu'
      },
      fa: {
        homeLabel: 'خانه',
        servicesLabel: 'خدمات',
        contactLabel: 'تماس',
        aboutLabel: 'درباره ما',
        portfolioLabel: 'نمونه‌کارها',
        consultationCta: 'درخواست مشاوره',
        menuOpenAria: 'باز کردن منو',
        menuCloseAria: 'بستن منو'
      }
    }
  },

  footer: {
    kvkNumber: '42216254',
    kvkTradeName: 'Klaproos Interieur',
    i18n: {
      nl: {
        studioSummary: 'Tactiele en architectonische interieurs gevormd rondom de manier waarop u écht leeft.',
        colStudioTitle: 'Studio',
        colExploreTitle: 'Ontdek',
        kvkTitle: 'KVK Gegevens',
        kvkDate: '9 november 2026',
        creditsText: 'Ontworpen door Shaghayegh — Oprichtster & Interieurarchitect'
      },
      en: {
        studioSummary: 'Interior design and consultation shaped around your space, lifestyle and personal taste.',
        colStudioTitle: 'Studio',
        colExploreTitle: 'Explore',
        kvkTitle: 'Company Registration (KVK)',
        kvkDate: '9 november 2026',
        creditsText: 'Designed by Shaghayegh — Founder & Interior Designer'
      },
      fa: {
        studioSummary: 'طراحی داخلی و مشاوره متناسب با فضا، سبک زندگی و سلیقه شخصی شما در سراسر هلند.',
        colStudioTitle: 'استودیو',
        colExploreTitle: 'کشف کنید',
        kvkTitle: 'اطلاعات ثبت شرکت',
        kvkDate: '۹ نوامبر ۲۰۲۶',
        creditsText: 'طراحی شده توسط شقایق — بنیانگذار و معمار داخلی'
      }
    }
  },

  contact_info: {
    phoneDisplay: '+31 6 45 96 86 33',
    phoneHref: 'tel:+31645968633',
    emailDisplay: 'klaproosinterieur@gmail.com',
    emailHref: 'mailto:klaproosinterieur@gmail.com',
    whatsappUrl: 'https://wa.me/31645968633',
    instagramUrl: 'https://www.instagram.com/klaproosinterieur',
    i18n: {
      nl: {
        studioLocation: 'Tilburg & heel Nederland',
        workingHours: 'Maandag – Vrijdag · 09:00 – 18:00',
        responseNotice: 'Reactie binnen twee werkdagen'
      },
      en: {
        studioLocation: 'Tilburg & across the Netherlands',
        workingHours: 'Monday – Friday · 09:00 – 18:00',
        responseNotice: 'Reply within two business days'
      },
      fa: {
        studioLocation: 'تیلبورگ و سراسر هلند',
        workingHours: 'دوشنبه تا جمعه · ۰۹:۰۰ تا ۱۸:۰۰',
        responseNotice: 'پاسخگویی ظرف دو روز کاری'
      }
    }
  },

  floating_widget: {
    enabled: true,
    i18n: {
      nl: {
        btnTitle: 'Advies & Support',
        btnSub: 'Klaproos Atelier',
        ariaLabel: 'Vraag advies of ondersteuning aan',
        panelTitle: 'Consultatie Hub',
        reqTitle: 'Vraag een Consultatie aan',
        reqDesc: 'Vertel ons over uw project en wij nemen spoedig contact op.',
        startReq: 'Start uw aanvraag',
        widgetTextMain: 'VRAAG EEN',
        widgetTextSub: 'CONSULTATIE AAN',
        faqTitle: 'Veelgestelde Vragen',
        faq1Q: 'Wat gebeurt er na het indienen van een aanvraag?',
        faq1A: 'Wij beoordelen uw aanvraag en nemen binnen 2 werkdagen contact met u op via uw gewenste contactmethode.',
        faq2Q: 'Welke diensten bieden jullie aan?',
        faq2A: 'Wij bieden 7 serviceniveaus: Online Interieuradvies, Aan Huis Advies, Room Refresh, Complete Kamer, Heel Huis, Design & Shop en Signature Home.',
        faq3Q: 'Werken jullie aan complete woningen?',
        faq3A: 'Ja, onze Heel Huis en Signature Home diensten dekken complete residentiële interieurontwerpen van concept tot styling.',
        contactTitle: 'Direct Contact'
      },
      en: {
        btnTitle: 'Support & Advice',
        btnSub: 'Klaproos Atelier',
        ariaLabel: 'Request a Consultation and Support',
        panelTitle: 'Consultation Hub',
        reqTitle: 'Request a Consultation',
        reqDesc: "Tell us about your project and we'll get back to you.",
        startReq: 'Start Your Request',
        widgetTextMain: 'REQUEST A',
        widgetTextSub: 'CONSULTATION',
        faqTitle: 'Frequently Asked Questions',
        faq1Q: 'What happens after I submit a request?',
        faq1A: "We'll review your request and respond within 2 working days via your preferred contact method to discuss your project and next steps.",
        faq2Q: 'Which services do you offer?',
        faq2A: 'We offer 7 service tiers: Online Interior Advice, Home Visit Advice, Room Refresh, Complete Room, Whole Home, Design & Shop, and Signature Home.',
        faq3Q: 'Do you work on entire homes?',
        faq3A: 'Yes, our Whole Home, Design & Shop, and Signature Home services cover complete residential interior design from concept to final styling.',
        contactTitle: 'Contact Us Directly'
      },
      fa: {
        btnTitle: 'مشاوره و پشتیبانی',
        btnSub: 'آتلیه کلاپروس',
        ariaLabel: 'درخواست مشاوره و پشتیبانی',
        panelTitle: 'مرکز مشاوره و ارتباط',
        reqTitle: 'درخواست مشاوره اختصاصی',
        reqDesc: 'درباره پروژه خود برای ما بنویسید تا در اسرع وقت با شما تماس بگیریم.',
        startReq: 'شروع درخواست مشاوره',
        widgetTextMain: 'درخواست',
        widgetTextSub: 'مشاوره حضوری',
        faqTitle: 'پرسش‌های متداول',
        faq1Q: 'پس از ارسال درخواست چه مراحلی طی می‌شود؟',
        faq1A: 'ما درخواست شما را به دقت بررسی کرده و ظرف ۲ روز کاری جهت هماهنگی و بررسی پروژه با شما تماس می‌گیریم.',
        faq2Q: 'چه خدماتی ارائه می‌دهید؟',
        faq2A: 'ما ۷ سطح خدمات ارائه می‌دهیم: مشاوره آنلاین، بازدید حضوری، بازآفرینی فضا، طراحی کامل اتاق، طراحی کل خانه، خرید و چیدمان، و طراحی اختصاصی.',
        faq3Q: 'آیا برای کل خانه طراحی انجام می‌دهید؟',
        faq3A: 'بله، خدمات طراحی جامع و سفارشی ما کلیه فضاهای مسکونی را از ایده تا چیدمان نهایی پوشش می‌دهد.',
        contactTitle: 'ارتباط مستقیم با آتلیه'
      }
    }
  },

  forms: {
    i18n: {
      nl: {
        contactSubmitLabel: 'VERSTUUR AANVRAAG',
        contactSuccessMessage: 'Hartelijk dank — uw aanvraag is ontvangen. Wij nemen binnen twee werkdagen contact met u op.',
        consultationSubmitLabel: 'Verzend Aanvraag',
        consultationSuccessMessage: 'Uw consultatieaanvraag is verzonden. Wij nemen binnen twee werkdagen contact met u op.',
        selectServicePlaceholder: 'Selecteer een dienst…',
        serviceLabels: {
          'Online Interior Advice': 'Online Interieuradvies',
          'Home Visit Advice': 'Interieuradvies aan Huis',
          'Room Refresh': 'Room Refresh (Kamer Make-over)',
          'Complete Room': 'Complete Ruimte',
          'Whole Home': 'Gehele Woning',
          'Design & Shop': 'Design & Shop',
          'Signature Home': 'Signature Home'
        }
      },
      en: {
        contactSubmitLabel: 'SEND REQUEST',
        contactSuccessMessage: 'Thank you — your consultation inquiry has been received. We will respond within two working days.',
        consultationSubmitLabel: 'Submit Request',
        consultationSuccessMessage: 'Your consultation request has been received. We will contact you within two business days.',
        selectServicePlaceholder: 'Select a service…',
        serviceLabels: {
          'Online Interior Advice': 'Online Interior Advice',
          'Home Visit Advice': 'Home Visit Advice',
          'Room Refresh': 'Room Refresh',
          'Complete Room': 'Complete Room',
          'Whole Home': 'Whole Home',
          'Design & Shop': 'Design & Shop',
          'Signature Home': 'Signature Home'
        }
      },
      fa: {
        contactSubmitLabel: 'ارسال درخواست',
        contactSuccessMessage: 'سپاسگزاریم — درخواست شما ثبت شد. همکاران ما ظرف دو روز کاری با شما تماس می‌گیرند.',
        consultationSubmitLabel: 'ثبت نهایی درخواست',
        consultationSuccessMessage: 'درخواست مشاوره شما با موفقیت ثبت شد. ظرف دو روز کاری با شما تماس خواهیم گرفت.',
        selectServicePlaceholder: 'یک نوع خدمت انتخاب کنید…',
        serviceLabels: {
          'Online Interior Advice': 'مشاوره آنلاین طراحی داخلی',
          'Home Visit Advice': 'مشاوره حضوری در منزل',
          'Room Refresh': 'بازآفرینی و تجدید اتاق',
          'Complete Room': 'طراحی کامل یک اتاق',
          'Whole Home': 'طراحی جامع کل خانه',
          'Design & Shop': 'طراحی و خرید اختصاصی',
          'Signature Home': 'خانه شاخص (طراحی جامع اختصاصی)'
        }
      }
    }
  }
};

export const PAGES_DEFAULTS = {
  home: {
    pageKey: 'home',
    slug: 'home',
    routePaths: { nl: '/', en: '/en/', fa: '/fa/' },
    sectionOrder: [
      'home_hero',
      'home_manifesto',
      'home_work_gallery',
      'home_before_after',
      'home_process',
      'home_studio',
      'home_approach',
      'home_contact',
      'home_reviews'
    ],
    seo: {
      nl: {
        title: 'Klaproos Interieur — Interieurontwerp & Maatwerk Atelier',
        description: 'Klaproos Interieur: studio voor interieurontwerp en maatwerkadvies. Warme, tactiele en architectonische woningen gevormd rond hoe u écht leeft.',
        ogTitle: 'Klaproos Interieur — Interieurontwerp & Atelier',
        ogDescription: 'Doordacht interieurontwerp en persoonlijk advies, afgestemd op uw woning en leefstijl.',
        ogImageUrl: '/img/hero.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/'
      },
      en: {
        title: 'Klaproos Interieur — Interior Design & Bespoke Consultation',
        description: 'Klaproos Interieur: interior design studio creating warm, tactile, architectural residences shaped around how you truly live.',
        ogTitle: 'Klaproos Interieur — Interior Design Studio',
        ogDescription: 'Thoughtful interior design and consultation, shaped around your space and lifestyle.',
        ogImageUrl: '/img/hero.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/en/'
      },
      fa: {
        title: 'کلاپروس اینتریور — طراحی داخلی و مبلمان سفارشی',
        description: 'کلاپروس اینتریور: استودیو طراحی داخلی و مبلمان. خانه‌های گرم، لمسی و معمارانه. از طراحی کامل تا مبلمان سفارشی.',
        ogTitle: 'کلاپروس اینتریور — طراحی داخلی و معماری',
        ogDescription: 'طراحی داخلی و مشاوره متفکرانه، متناسب با فضا، سبک زندگی و سلیقه شخصی شما.',
        ogImageUrl: '/img/hero%20section/home/farsi-desktop-hero.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/fa/'
      }
    }
  },

  about: {
    pageKey: 'about',
    slug: 'about',
    routePaths: { nl: '/about.html', en: '/en/about.html', fa: '/fa/about.html' },
    sectionOrder: [
      'about_hero',
      'about_founder_story',
      'about_journey',
      'about_philosophy',
      'about_services_preview',
      'about_faq',
      'about_business_card',
      'about_cta'
    ],
    seo: {
      nl: {
        title: 'Over Ons — Klaproos Interieur',
        description: 'Maak kennis met Shaghayegh en ontdek hoe haar liefde voor interieurstyling uitgroeide tot Klaproos Interieur.',
        ogTitle: 'Over Ons — Klaproos Interieur',
        ogDescription: 'Het verhaal, de pijlers en de persoonlijke aanpak achter Klaproos Interieur.',
        ogImageUrl: '/img/studio.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/about.html'
      },
      en: {
        title: 'About Us — Klaproos Interieur',
        description: 'Meet Shaghayegh and discover how her love for interior styling grew into Klaproos Interieur in the Netherlands.',
        ogTitle: 'About Us — Klaproos Interieur',
        ogDescription: 'Discover our founder’s journey, philosophy pillars, and bespoke interior services.',
        ogImageUrl: '/img/studio.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/en/about.html'
      },
      fa: {
        title: 'درباره ما — کلاپروس اینتریور',
        description: 'با شقایق آشنا شوید و داستان شکل‌گیری Klaproos Interieur را کشف کنید. خلق فضاهای داخلی گرم و شخصی در هلند.',
        ogTitle: 'درباره ما — کلاپروس اینتریور',
        ogDescription: 'داستان بنیان‌گذار، اصول طراحی و خدمات اختصاصی استودیو کلاپروس.',
        ogImageUrl: '/img/studio.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/fa/about.html'
      }
    }
  },

  service: {
    pageKey: 'service',
    slug: 'service',
    routePaths: { nl: '/service.html', en: '/en/service.html', fa: '/fa/service.html' },
    sectionOrder: [
      'service_hero',
      'service_overview',
      'service_tiers_list',
      'service_exclusions',
      'service_cta'
    ],
    seo: {
      nl: {
        title: 'Diensten — Klaproos Interieur | Interieur Ontwerp',
        description: '7 interieur ontwerp diensten: van online advies tot complete woning inrichting. Professioneel interieur advies in heel Nederland.',
        ogTitle: 'Diensten — Klaproos Interieur',
        ogDescription: 'Zeven ontwerpdiensten op maat voor elk interieurproject.',
        ogImageUrl: '/img/service-01.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/service.html'
      },
      en: {
        title: 'Services — Klaproos Interieur | Interior Design',
        description: '7 interior design services: from online advice to complete home interiors across the Netherlands.',
        ogTitle: 'Services — Klaproos Interieur',
        ogDescription: 'Seven bespoke residential interior design tiers tailored to how you live.',
        ogImageUrl: '/img/service-01.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/en/service.html'
      },
      fa: {
        title: 'خدمات — کلاپروس اینتریور | طراحی داخلی',
        description: '۷ خدمات طراحی داخلی: از مشاوره آنلاین تا طراحی کامل خانه در سراسر هلند.',
        ogTitle: 'خدمات — کلاپروس اینتریور',
        ogDescription: 'هفت سطح خدمات تخصصی طراحی و اجرای دکوراسیون داخلی.',
        ogImageUrl: '/img/service-01.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/fa/service.html'
      }
    }
  },

  consultation: {
    pageKey: 'consultation',
    slug: 'consultation',
    routePaths: { nl: '/consultation.html', en: '/en/consultation.html', fa: '/fa/consultation.html' },
    sectionOrder: ['consultation_main'],
    seo: {
      nl: {
        title: 'Klaproos Interieur — Consultatie Aanvragen',
        description: 'Vertel ons over uw interieurproject. Vraag een adviesgesprek aan bij Klaproos Interieur.',
        ogTitle: 'Consultatie Aanvragen — Klaproos Interieur',
        ogDescription: 'Plan een persoonlijk interieuradvies met ons atelier.',
        ogImageUrl: '/img/hero.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/consultation.html'
      },
      en: {
        title: 'Request a Consultation — Klaproos Interieur',
        description: 'Tell us about your interior project and request a personal consultation with Klaproos Interieur.',
        ogTitle: 'Request a Consultation — Klaproos Interieur',
        ogDescription: 'Begin your bespoke interior journey with Klaproos Interieur.',
        ogImageUrl: '/img/hero.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/en/consultation.html'
      },
      fa: {
        title: 'درخواست مشاوره — کلاپروس اینتریور',
        description: 'در مورد پروژه طراحی داخلی خود به ما بگویید و مشاوره اختصاصی رزرو کنید.',
        ogTitle: 'درخواست مشاوره — کلاپروس اینتریور',
        ogDescription: 'آغاز پروژه طراحی داخلی با استودیو کلاپروس.',
        ogImageUrl: '/img/hero%20section/home/farsi-desktop-hero.webp',
        canonicalUrl: 'https://klaproosinterieur.nl/fa/consultation.html'
      }
    }
  }
};

export const PAGE_SECTIONS_DEFAULTS = [
  // ================= HOME (9 logical sections mapped cleanly to index.html) =================
  {
    id: 'sec-home-hero',
    pageKey: 'home',
    sectionKey: 'home_hero',
    sectionType: 'hero',
    titleLabel: 'Home Hero Banner',
    displayOrder: 1,
    isCore: true,
    content: {
      imageUrl: '/img/hero.webp',
      mobileImageUrl: '/img/hero%20section/home/hero-mobile.webp',
      focalPoint: { x: 50, y: 50 },
      objectFit: 'cover',
      i18n: {
        nl: {
          title: 'Interieurs ontworpen voor de manier waarop u leeft.',
          subtitle: 'Doordacht interieurontwerp en persoonlijk advies, afgestemd op uw woning, leefstijl en esthetische wensen.',
          primaryCtaText: 'BEKIJK ONZE GALERIJ',
          primaryCtaUrl: '#work',
          secondaryCtaText: 'VRAAG EEN CONSULTATIE AAN',
          secondaryCtaUrl: 'consultation.html',
          imageUrl: '/img/hero.webp',
          mobileImageUrl: '/img/hero%20section/home/hero-mobile.webp',
          imageAlt: 'Warm architectonisch interieur ontworpen door Klaproos Interieur'
        },
        en: {
          title: 'Interiors designed for the way you live.',
          subtitle: 'Thoughtful interior design and consultation, shaped around your space, lifestyle, and personal taste.',
          primaryCtaText: 'VIEW OUR GALLERY',
          primaryCtaUrl: '#work',
          secondaryCtaText: 'REQUEST A CONSULTATION',
          secondaryCtaUrl: '/en/consultation.html',
          imageUrl: '/img/hero.webp',
          mobileImageUrl: '/img/hero%20section/home/hero-mobile.webp',
          imageAlt: 'Warm residential interior designed by Klaproos Interieur'
        },
        fa: {
          title: 'خانه‌ای به سبک شما، با حسی از زیبایی و آرامش.',
          subtitle: 'طراحی داخلی و مشاوره متفکرانه، متناسب با فضا، سبک زندگی و سلیقه شخصی شما.',
          primaryCtaText: 'مشاهده گالری ما',
          primaryCtaUrl: '#work',
          secondaryCtaText: 'درخواست مشاوره',
          secondaryCtaUrl: '/fa/consultation.html',
          imageUrl: '/img/hero%20section/home/farsi-desktop-hero.webp',
          mobileImageUrl: '/img/hero%20section/home/hero-mobile.webp',
          imageAlt: 'نمای داخلی گرم و معمارانه طراحی‌شده توسط استودیو کلاپروس'
        }
      }
    }
  },
  {
    id: 'sec-home-manifesto',
    pageKey: 'home',
    sectionKey: 'home_manifesto',
    sectionType: 'manifesto',
    titleLabel: 'Studio Manifesto',
    displayOrder: 2,
    isCore: true,
    content: {
      i18n: {
        nl: {
          eyebrow: 'HET ATELIER',
          lead: 'Ontwerp dat begint bij hoe u leeft.',
          bodyHtml: '<p>Klaproos Interieur creëert doordachte interieurs gevormd rond de mensen, ruimtes en dagelijkse gewoonten die een huis persoonlijk maken — van gericht interieuradvies tot complete interieurtransformaties en exclusief maatwerk.</p>'
        },
        en: {
          eyebrow: 'THE STUDIO',
          lead: 'Design that begins with how you live.',
          bodyHtml: '<p>Klaproos Interieur creates thoughtful interiors shaped around the people, spaces and everyday routines that make a home feel personal. From focused interior advice to complete home design, we create considered solutions for the way you actually live.</p>'
        },
        fa: {
          eyebrow: 'استودیو',
          lead: 'طراحی که از نحوه زندگی شما آغاز می‌شود.',
          bodyHtml: '<p>کلاپروس اینتریور، فضاهای داخلی متفکرانه‌ای را خلق می‌کند که بر اساس افراد، مکان‌ها و روال‌های روزانه که یک خانه را شخصی می‌کنند، شکل می‌گیرند. از مشاوره داخلی متمرکز تا طراحی کامل خانه، ما راه‌حل‌های سنجیده‌ای برای نحوه واقعی زندگی شما ایجاد می‌کنیم.</p>'
        }
      }
    }
  },
  {
    id: 'sec-home-work-gallery',
    pageKey: 'home',
    sectionKey: 'home_work_gallery',
    sectionType: 'gallery_ref',
    titleLabel: 'Interior Inspiration Gallery (Managed in Gallery Tab)',
    displayOrder: 3,
    isCore: true,
    content: {
      note: 'Managed visually in Gallery Management; visibility and page position controlled here.',
      i18n: {
        nl: { eyebrow: 'INTERIEUR INSPIRATIE', title: 'Welke interieurs passen bij jouw leefstijl?' },
        en: { eyebrow: 'INTERIOR INSPIRATION', title: 'Which interiors fit your lifestyle?' },
        fa: { eyebrow: 'الهام‌بخش داخلی', title: 'کدام دکوراسیون با سبک زندگی شما همخوانی دارد؟' }
      }
    }
  },
  {
    id: 'sec-home-before-after',
    pageKey: 'home',
    sectionKey: 'home_before_after',
    sectionType: 'before_after_ref',
    titleLabel: 'Before & After Transformations (Managed in Before & After Tab)',
    displayOrder: 4,
    isCore: true,
    content: {
      note: 'Managed visually in Before & After Management; visibility and page position controlled here.',
      i18n: {
        nl: { eyebrow: 'TRANSFORMATIES', title: 'Hoe ziet een interieurtransformatie eruit?' },
        en: { eyebrow: 'TRANSFORMATIONS', title: 'What does an interior transformation look like?' },
        fa: { eyebrow: 'دگرگونی‌ها', title: 'تغییرات دکوراسیون به چه شکلی اتفاق می‌افتد؟' }
      }
    }
  },
  {
    id: 'sec-home-process',
    pageKey: 'home',
    sectionKey: 'home_process',
    sectionType: 'process',
    titleLabel: 'Our 4-Step Process',
    displayOrder: 5,
    isCore: true,
    content: {
      collectionKey: 'process_steps',
      i18n: {
        nl: {
          eyebrow: 'ONZE WERKWIJZE',
          title: 'Hoe verloopt het interieurontwerp proces?',
          lead: 'Elk project begint bij het begrijpen van uw woning, leefstijl en doelen. Het exacte traject stemmen we af op uw gewenste dienst, van gericht advies tot complete turn-key realisatie.'
        },
        en: {
          eyebrow: 'HOW WE WORK',
          title: 'How does the interior design process work?',
          lead: 'Every project starts with understanding your space, lifestyle and goals. From focused advice to complete design and purchasing management, the process adapts to the service you choose.'
        },
        fa: {
          eyebrow: 'نحوه کار ما',
          title: 'فرآیند طراحی داخلی چگونه پیش می‌رود؟',
          lead: 'هر پروژه با درک عمیق فضا، سبک زندگی و اهداف شما آغاز می‌شود. متناسب با سطح خدمات انتخابی شما، این مسیر از مشاوره دقیق تا اجرای کلید در دست تنظیم می‌گردد.'
        }
      }
    }
  },
  {
    id: 'sec-home-studio',
    pageKey: 'home',
    sectionKey: 'home_studio',
    sectionType: 'studio_about',
    titleLabel: 'About the Atelier (Home Highlight)',
    displayOrder: 6,
    isCore: true,
    content: {
      imageUrl: '/img/studio.webp',
      focalPoint: { x: 50, y: 45 },
      objectFit: 'cover',
      i18n: {
        nl: {
          eyebrow: 'HET ATELIER',
          title: 'Klaproos Interieur',
          bodyHtml: '<p>Klaproos Interieur benadert elke ruimte met diep respect voor verhoudingen, daglichtinval, tactiele materialen en hoe mensen écht leven. Onze focus ligt niet op vluchtige trends, maar op tijdloze interieurs die rust en evenwicht uitstralen.</p>',
          quote: '«Echt interieurontwerp gaat niet alleen over hoe een ruimte eruitziet, maar over hoe het leven zich daarin moeiteloos en sereen ontvouwt.»',
          signName: 'Klaproos Interieur',
          signRole: 'INTERIEURARCHITECTUUR & MAATWERKDESIGN',
          imageAlt: 'Klaproos Interieur studio materialen en inspiratie'
        },
        en: {
          eyebrow: 'THE STUDIO',
          title: 'Klaproos Interieur',
          bodyHtml: '<p>Klaproos Interieur approaches every space with attention to proportion, light, materials and the way people actually live. The focus is not on following trends, but on creating interiors that feel balanced, personal and considered.</p>',
          quote: '«Thoughtful interior design is not only about how a space looks, but how life unfolds naturally within it.»',
          signName: 'Klaproos Interieur',
          signRole: 'INTERIOR DESIGN STUDIO',
          imageAlt: 'Klaproos Interieur studio interior design materials and inspiration'
        },
        fa: {
          eyebrow: 'آشنایی با استودیو',
          title: 'Klaproos Interieur',
          bodyHtml: '<p>استودیو طراحی داخلی کلاپروس به هر فضا با دقت عمیق به تناسبات، جریان نور، متریال‌های طبیعی و شیوه واقعی زندگی افراد می‌نگرد. تمرکز ما پیروی از ترندهای گذرا نیست، بلکه خلق فضاهایی است که تعادل، اصالت و آرامش را به زندگی روزمره می‌آورند.</p>',
          quote: '«طراحی داخلی متفکرانه تنها درباره ظاهر یک فضا نیست؛ بلکه درباره این است که زندگی چگونه به زیبایی و آرامش در آن جریان پیدا می‌کند.»',
          signName: 'کلاپروس اینتریور',
          signRole: 'استودیو طراحی داخلی و مبلمان سفارشی',
          imageAlt: 'متریال‌ها و الهام‌های طراحی در استودیو کلاپروس'
        }
      }
    }
  },
  {
    id: 'sec-home-approach',
    pageKey: 'home',
    sectionKey: 'home_approach',
    sectionType: 'approach_slider',
    titleLabel: 'The Klaproos Approach Slider',
    displayOrder: 7,
    isCore: true,
    content: {
      collectionKey: 'approach_slides',
      i18n: {
        nl: { eyebrow: 'DE KLAPROOS BENADERING' },
        en: { eyebrow: 'THE KLAPROOS APPROACH' },
        fa: { eyebrow: 'رویکرد کلاپروس' }
      }
    }
  },
  {
    id: 'sec-home-contact',
    pageKey: 'home',
    sectionKey: 'home_contact',
    sectionType: 'contact_band',
    titleLabel: 'Homepage Contact & Request Band',
    displayOrder: 8,
    isCore: true,
    content: {
      i18n: {
        nl: {
          eyebrow: 'CONTACT MET HET ATELIER',
          title: 'Laten we uw ruimte bespreken',
          lead: 'Heeft u vragen of wilt u direct uw interieurwensen delen? Vul het formulier in of vraag vrijblijvend een consultatie aan.',
          gatewayCtaText: 'Vrijblijvende consultatie aanvragen'
        },
        en: {
          eyebrow: 'CONTACT THE STUDIO',
          title: 'Let us discuss your space',
          lead: 'Share a few details about your residence and design goals. Our studio responds within two business days.',
          gatewayCtaText: 'Request a Consultation'
        },
        fa: {
          eyebrow: 'ارتباط با استودیو',
          title: 'درباره فضای شما گفتگو کنیم',
          lead: 'جزئیات پروژه و خواسته‌های خود را با ما در میان بگذارید. کارشناسان ما ظرف دو روز کاری با شما تماس می‌گیرند.',
          gatewayCtaText: 'درخواست مشاوره اختصاصی'
        }
      }
    }
  },
  {
    id: 'sec-home-reviews',
    pageKey: 'home',
    sectionKey: 'home_reviews',
    sectionType: 'reviews_ref',
    titleLabel: 'Customer Reviews Section (Managed in Reviews Tab)',
    displayOrder: 9,
    isCore: true,
    content: {
      i18n: {
        nl: { eyebrow: 'KLANTERVARINGEN', title: 'Onze Klantbeoordelingen' },
        en: { eyebrow: 'CLIENT REVIEWS', title: 'What Our Clients Say' },
        fa: { eyebrow: 'تجربه مشتریان', title: 'دیدگاه مشتریان درباره همکاری با ما' }
      }
    }
  },

  // ================= ABOUT PAGE =================
  {
    id: 'sec-about-hero',
    pageKey: 'about',
    sectionKey: 'about_hero',
    sectionType: 'about_hero',
    titleLabel: 'About Hero Header',
    displayOrder: 1,
    isCore: true,
    content: {
      i18n: {
        nl: {
          eyebrow: 'MIJN VERHAAL',
          title: 'Een passie die eindelijk haar eigen plek kreeg.',
          subtitle: 'Maak kennis met Shaghayegh en ontdek hoe haar liefde voor interieurstyling uitgroeide tot Klaproos Interieur.'
        },
        en: {
          eyebrow: 'MY STORY',
          title: 'A passion that finally found its place.',
          subtitle: 'Meet Shaghayegh and discover how her love for interior styling grew into Klaproos Interieur.'
        },
        fa: {
          eyebrow: 'داستان من',
          title: 'یک عشق قدیمی که سرانجام فرصت واقعی شدن پیدا کرد.',
          subtitle: 'با شقایق آشنا شوید و داستان تولد Klaproos Interieur را کشف کنید.'
        }
      }
    }
  },
  {
    id: 'sec-about-founder',
    pageKey: 'about',
    sectionKey: 'about_founder_story',
    sectionType: 'founder_story',
    titleLabel: 'Founder Story & Portrait',
    displayOrder: 2,
    isCore: true,
    content: {
      imageUrl: '/img/studio.webp',
      focalPoint: { x: 50, y: 35 },
      objectFit: 'cover',
      i18n: {
        nl: {
          eyebrow: 'MIJN VERHAAL',
          title: 'Over mij | Shaghayegh, oprichtster van Klaproos Interieur',
          leadQuote: 'Soms verdient een oude liefde het om eindelijk werkelijkheid te worden.',
          bodyHtml: '<p>Al van jongs af aan heb ik een passie voor interieurs, kleuren, materialen en de sfeer die een ruimte kan uitstralen. Na opleidingen in interieurstyling ontstond Klaproos Interieur vanuit het verlangen om rust, harmonie en persoonlijkheid samen te brengen.</p><p>In een fijn interieur kom je tot rust, voel je je thuis en laad je op. Samen kijken we naar uw leefstijl, wensen en budget om stap voor stap een warm thuis te creëren dat écht bij u past.</p>',
          signature: 'Liefs, Shaghayegh — Oprichtster van Klaproos Interieur',
          imageAlt: 'Shaghayegh, oprichtster van Klaproos Interieur'
        },
        en: {
          eyebrow: 'MY STORY',
          title: 'About me | Shaghayegh, founder of Klaproos Interieur',
          leadQuote: 'Sometimes an old love deserves to finally become reality.',
          bodyHtml: '<p>From an early age I fell in love with how colors, textures, daylight, and thoughtful spatial flow shape how we feel inside a home. After formal training in interior styling, Klaproos Interieur was born.</p><p>My goal is never to recreate someone else’s showroom, but to craft a home that reflects your life, prioritizes calm harmony, and respects your budget at every step.</p>',
          signature: 'With warmth, Shaghayegh — Founder of Klaproos Interieur',
          imageAlt: 'Shaghayegh, founder of Klaproos Interieur'
        },
        fa: {
          eyebrow: 'داستان من',
          title: 'درباره من | شقایق، بنیان‌گذار Klaproos Interieur',
          leadQuote: 'گاهی یک عشق قدیمی سزاوار آن است که سرانجام به واقعیت تبدیل شود.',
          bodyHtml: '<p>از کودکی مجذوب تأثیر رنگ‌ها، بافت متریال‌ها و نور طبیعی بر آرامش خانه بودم. پس از گذراندن دوره‌های تخصصی استایلینگ و طراحی داخلی در هلند، استودیو Klaproos Interieur متولد شد تا زیبایی، کارایی و حس واقعی خانه را کنار هم بیاورد.</p><p>هدف من کپی کردن الگوهای آماده نیست؛ بلکه ساخت فضایی است که شخصیت، سبک زندگی و آرامش روزانه شما را با احترام کامل به بودجه‌تان بازتاب دهد.</p>',
          signature: 'با محبت، شقایق — بنیان‌گذار Klaproos Interieur',
          imageAlt: 'شقایق، بنیان‌گذار کلاپروس اینتریور'
        }
      }
    }
  },
  {
    id: 'sec-about-journey',
    pageKey: 'about',
    sectionKey: 'about_journey',
    sectionType: 'journey_timeline',
    titleLabel: 'Studio Journey Milestones',
    displayOrder: 3,
    isCore: true,
    content: {
      collectionKey: 'journey_milestones',
      i18n: {
        nl: { eyebrow: 'MIJN REIS', title: 'Van liefde voor sfeer naar eigen atelier' },
        en: { eyebrow: 'MY JOURNEY', title: 'From lifelong passion to Klaproos Interieur' },
        fa: { eyebrow: 'مسیر من', title: 'از عشق به فضا تا تولد آتلیه کلاپروس' }
      }
    }
  },
  {
    id: 'sec-about-philosophy',
    pageKey: 'about',
    sectionKey: 'about_philosophy',
    sectionType: 'philosophy_pillars',
    titleLabel: 'Four Philosophy Pillars',
    displayOrder: 4,
    isCore: true,
    content: {
      collectionKey: 'philosophy_pillars',
      i18n: {
        nl: {
          eyebrow: 'MIJN PRINCIPES',
          title: 'Vier pijlers van persoonlijk interieurontwerp',
          lead: 'Elke keuze in indeling, kleur en materiaal rust op deze fundamenten.'
        },
        en: {
          eyebrow: 'MY PRINCIPLES',
          title: 'Four pillars of personal interior design',
          lead: 'Every decision in spatial flow, color, and tactile material rests upon these four foundations.'
        },
        fa: {
          eyebrow: 'اصول من',
          title: 'چهار ستون طراحی داخلی شخصی',
          lead: 'هر تصمیم در چیدمان، رنگ و انتخاب متریال بر پایه این چهار اصل استوار است.'
        }
      }
    }
  },
  {
    id: 'sec-about-services-preview',
    pageKey: 'about',
    sectionKey: 'about_services_preview',
    sectionType: 'services_carousel',
    titleLabel: 'Services Carousel Preview',
    displayOrder: 5,
    isCore: true,
    content: {
      collectionKey: 'services',
      i18n: {
        nl: { eyebrow: 'WAT IK DOE', title: 'Mijn diensten' },
        en: { eyebrow: 'WHAT I DO', title: 'My services' },
        fa: { eyebrow: 'خدمات استودیو', title: 'خدمات من' }
      }
    }
  },
  {
    id: 'sec-about-faq',
    pageKey: 'about',
    sectionKey: 'about_faq',
    sectionType: 'faq_accordion',
    titleLabel: 'Frequently Asked Questions',
    displayOrder: 6,
    isCore: true,
    content: {
      collectionKey: 'faqs',
      i18n: {
        nl: { eyebrow: 'VEELGESTELDE VRAGEN', title: 'Alles wat je vooraf wilt weten' },
        en: { eyebrow: 'FAQ', title: 'Common questions answered' },
        fa: { eyebrow: 'پرسش‌های متداول', title: 'پاسخ به سوالات رایج شما' }
      }
    }
  },
  {
    id: 'sec-about-business-card',
    pageKey: 'about',
    sectionKey: 'about_business_card',
    sectionType: 'business_card',
    titleLabel: '3D Interactive Business Card',
    displayOrder: 7,
    isCore: true,
    content: {
      i18n: {
        nl: {
          eyebrow: 'DIGITAAL VISITEKAARTJE',
          title: 'Persoonlijk contact met het atelier',
          name: 'Shaghayegh',
          role: 'Oprichtster & Interieurstylist'
        },
        en: {
          eyebrow: 'STUDIO CONTACT CARD',
          title: 'Connect directly with our studio',
          name: 'Shaghayegh',
          role: 'Founder & Interior Stylist'
        },
        fa: {
          eyebrow: 'کارت تماس استودیو',
          title: 'ارتباط مستقیم با بنیان‌گذار استودیو',
          name: 'شقایق',
          role: 'بنیان‌گذار و طراح داخلی'
        }
      }
    }
  },
  {
    id: 'sec-about-cta',
    pageKey: 'about',
    sectionKey: 'about_cta',
    sectionType: 'cta_band',
    titleLabel: 'About Bottom Call to Action',
    displayOrder: 8,
    isCore: true,
    content: {
      i18n: {
        nl: {
          title: 'Jouw huis. Jouw verhaal.',
          subtitle: 'Laten we samen een interieur creëren dat écht bij jou past. Van eerste gesprek tot de finishing touch.',
          ctaText: 'VRAAG EEN CONSULTATIE AAN',
          ctaUrl: 'consultation.html'
        },
        en: {
          title: 'Your home. Your story.',
          subtitle: 'Let’s create an interior together that truly suits you. From the first conversation to the finishing touch.',
          ctaText: 'REQUEST A CONSULTATION',
          ctaUrl: '/en/consultation.html'
        },
        fa: {
          title: 'خانه شما. داستان شما.',
          subtitle: 'بیایید با هم دکوراسیونی بسازیم که واقعاً با شما هماهنگ باشد. از اولین گفتگو تا لمسه پایانی.',
          ctaText: 'درخواست مشاوره',
          ctaUrl: '/fa/consultation.html'
        }
      }
    }
  },

  // ================= SERVICES PAGE =================
  {
    id: 'sec-service-hero',
    pageKey: 'service',
    sectionKey: 'service_hero',
    sectionType: 'hero',
    titleLabel: 'Services Hero Banner',
    displayOrder: 1,
    isCore: true,
    content: {
      imageUrl: '/img/hero.webp',
      mobileImageUrl: '/img/hero%20section/home/hero-mobile.webp',
      focalPoint: { x: 50, y: 50 },
      objectFit: 'cover',
      i18n: {
        nl: {
          title: 'Diensten die ruimtes tot leven brengen.',
          subtitle: 'Van diepgaand eenmalig advies tot complete turn-key woninginrichting en maatwerkmeubels, afgestemd op uw unieke leefstijl.',
          primaryCtaText: 'ONTDEK DE 7 DIENSTEN',
          primaryCtaUrl: '#services',
          secondaryCtaText: 'VRAAG CONSULTATIE AAN',
          secondaryCtaUrl: 'consultation.html',
          imageUrl: '/img/hero.webp',
          imageAlt: 'Klaproos Interieur dienstenoverzicht'
        },
        en: {
          title: 'Interiors crafted for quiet distinction.',
          subtitle: 'From focused one-on-one spatial guidance to complete turnkey transformations and bespoke furniture, formulated around how you live.',
          primaryCtaText: 'EXPLORE 7 SERVICE TIERS',
          primaryCtaUrl: '#services',
          secondaryCtaText: 'REQUEST A CONSULTATION',
          secondaryCtaUrl: '/en/consultation.html',
          imageUrl: '/img/hero.webp',
          imageAlt: 'Klaproos Interieur luxury residential design services'
        },
        fa: {
          title: 'فضاهایی برگرفته از گرما، آرامش و ظرافت.',
          subtitle: 'از مشاوره‌های متمرکز تک‌جلسه‌ای تا طراحی و اجرای کامل کلیدتحویل و خلق مبلمان سفارشی، تدوین‌شده بر پایه نحوه واقعی زندگی شما.',
          primaryCtaText: 'مشاهده ۷ سطح خدمات',
          primaryCtaUrl: '#services',
          secondaryCtaText: 'درخواست مشاوره',
          secondaryCtaUrl: '/fa/consultation.html',
          imageUrl: '/img/hero%20section/home/farsi-desktop-hero.webp',
          imageAlt: 'خدمات طراحی داخلی کلاپروس اینتریور'
        }
      }
    }
  },
  {
    id: 'sec-service-overview',
    pageKey: 'service',
    sectionKey: 'service_overview',
    sectionType: 'overview_band',
    titleLabel: 'Services Philosophy Overview',
    displayOrder: 2,
    isCore: true,
    content: {
      i18n: {
        nl: {
          title: 'Welke interieurontwerp diensten zijn er en wat past bij jouw project?',
          description: 'Klaproos Interieur benadert elke residentie als een harmonieuze compositie van licht, ruimte en pure materialen. Hieronder presenteren wij onze zeven ontwerpdiensten, met transparante scopes, deskundige inkoopbegeleiding en compromisloze toewijding aan tactiele warmte.'
        },
        en: {
          title: 'What interior design services are available and which one fits your project?',
          description: 'Klaproos Interieur approaches each residence as an elevated study in spatial harmony, light, and refined craftsmanship. Below we present our seven tailored tiers—designed to guide you with transparent scopes, curated sourcing, and tactile warmth.'
        },
        fa: {
          eyebrow: 'ساختار خدمات',
          title: 'چه خدمات طراحی داخلی ارائه می‌شود و کدام سطح برای پروژه شما مناسب است؟',
          description: 'کلاپروس اینتریور به هر فضا به عنوان ترکیبی هماهنگ از نور، تناسبات معماری و متریال‌های اصیل نگاه می‌کند. در ادامه هفت سطح خدمات تخصصی ما با دامنه مشخص، شفافیت مالی و پشتیبانی خرید ارائه شده است.'
        }
      }
    }
  },
  {
    id: 'sec-service-tiers-list',
    pageKey: 'service',
    sectionKey: 'service_tiers_list',
    sectionType: 'services_list',
    titleLabel: '7 Service Tiers List (Items in Services Collection)',
    displayOrder: 3,
    isCore: true,
    content: {
      collectionKey: 'services',
      i18n: {
        nl: { label: 'Alle 7 Ontwerpdiensten' },
        en: { label: 'All 7 Service Tiers' },
        fa: { label: 'هر ۷ سطح خدمات طراحی' }
      }
    }
  },
  {
    id: 'sec-service-exclusions',
    pageKey: 'service',
    sectionKey: 'service_exclusions',
    sectionType: 'exclusions_band',
    titleLabel: 'Scope Boundaries & Exclusions',
    displayOrder: 4,
    isCore: true,
    content: {
      collectionKey: 'exclusions',
      i18n: {
        nl: {
          eyebrow: 'INTEGRITY & CLARITY',
          title: 'Diensten Niet Inbegrepen / Beroepsgrenzen van het Atelier',
          lead: 'In overeenstemming met de Nederlandse bouwnormen en wetgeving handhaaft Klaproos Interieur een heldere scheiding tussen ruimtelijk interieurontwerp enerzijds en gecertificeerde aannemerswerkzaamheden anderzijds. De volgende fysieke werkzaamheden vallen buiten onze ontwerpdiensten:'
        },
        en: {
          eyebrow: 'INTEGRITY & CLARITY',
          title: 'Services Not Included / Scope Boundaries',
          lead: 'In accordance with Dutch building practice and professional studio standards, Klaproos Interieur maintains a clear distinction between interior architectural design and licensed physical contracting works. The following trades fall outside our design scope:'
        },
        fa: {
          eyebrow: 'شفافیت و مرزهای حرفه‌ای',
          title: 'مواردی که در دامنه خدمات اجرایی آتلیه قرار نمی‌گیرند',
          lead: 'مطابق با استانداردهای نظام مهندسی و مقررات ساختمانی هلند، استودیو کلاپروس تفکیک شفافی میان طراحی معماری داخلی و عملیات فیزیکی پیمانکاران دارای مجوز برقرار می‌کند:'
        }
      }
    }
  },
  {
    id: 'sec-service-cta',
    pageKey: 'service',
    sectionKey: 'service_cta',
    sectionType: 'cta_band',
    titleLabel: 'Services Bottom Commission CTA',
    displayOrder: 5,
    isCore: true,
    content: {
      i18n: {
        nl: {
          eyebrow: 'COMMISSION',
          title: 'Start Uw Aanvraag',
          subtitle: 'Deel de wensen van uw woonproject met ons. Onze interieurarchitecten beoordelen uw plattegrond en ruimtewensen binnen twee werkdagen.',
          ctaText: 'E-mail het Atelier',
          ctaUrl: 'mailto:klaproosinterieur@gmail.com'
        },
        en: {
          eyebrow: 'COMMISSION',
          title: 'Initiate Your Commission',
          subtitle: 'Share the nature of your residential project. Our principal interior architects will evaluate your floor plan and spatial needs within two business days.',
          ctaText: 'Email Atelier',
          ctaUrl: 'mailto:klaproosinterieur@gmail.com'
        },
        fa: {
          eyebrow: 'شروع همکاری',
          title: 'سفارش پروژه خود را آغاز کنید',
          subtitle: 'جزئیات پروژه مسکونی خود را با ما در میان بگذارید. معماران داخلی ارشد ما پلان فضا و نیازهای شما را ظرف دو روز کاری بررسی خواهند کرد.',
          ctaText: 'ارسال ایمیل به آتلیه',
          ctaUrl: 'mailto:klaproosinterieur@gmail.com'
        }
      }
    }
  },

  // ================= CONSULTATION PAGE =================
  {
    id: 'sec-consultation-main',
    pageKey: 'consultation',
    sectionKey: 'consultation_main',
    sectionType: 'consultation_intro',
    titleLabel: 'Consultation Intro & Expectations',
    displayOrder: 1,
    isCore: true,
    content: {
      i18n: {
        nl: {
          eyebrow: 'START EEN PROJECT',
          title: 'Vertel ons over uw interieurproject',
          lead: 'Deel een aantal details over uw woning, uw wensen en uw voorkeursdienst. Wij nemen binnen twee werkdagen contact met u op om de volgende stap te bespreken.'
        },
        en: {
          eyebrow: 'START A PROJECT',
          title: 'Tell us about your project',
          lead: 'Share a few details about your space, needs and preferred service. We will review your request and contact you to discuss the next step.'
        },
        fa: {
          eyebrow: 'آغاز یک پروژه',
          title: 'مشخصات پروژه خود را با ما در میان بگذارید',
          lead: 'چکیده‌ای از ویژگی‌های فضا، خواسته‌ها و سبک مورد نظر خود را با ما در میان بگذارید. کارشناسان استودیو کلاپروس پس از بررسی دقیق جزئیات، جهت هماهنگی جلسه و تشریح گام‌های بعدی با شما تماس خواهند گرفت.'
        }
      }
    }
  }
];

export const COLLECTIONS_DEFAULTS = {
  process_steps: [
    {
      itemKey: 'step-01',
      displayOrder: 1,
      isCore: true,
      data: {
        stepNumber: '01',
        i18n: {
          nl: {
            stepNumber: '01',
            title: 'Intake & Woonwensen',
            description: 'We beginnen met een grondige kennismaking om uw ruimte, dagelijkse routines, stijlvoorkeuren en investeringskader helder in kaart te brengen.'
          },
          en: {
            stepNumber: '01',
            title: 'Consultation & Brief',
            description: 'We begin by understanding your space, lifestyle, preferences and goals, then clarify the scope of the service that best fits your project.'
          },
          fa: {
            stepNumber: '۰۱',
            title: 'مشاوره و شناخت نیازها',
            description: 'ما با درک عمیق فضا، سبک زندگی، سلیقه زیباشناختی و اهداف شما آغاز می‌کنیم، سپس مناسب‌ترین سطح خدمات متناسب با پروژه شما را تعیین می‌نماییم.'
          }
        }
      }
    },
    {
      itemKey: 'step-02',
      displayOrder: 2,
      isCore: true,
      data: {
        stepNumber: '02',
        i18n: {
          nl: {
            stepNumber: '02',
            title: 'Concept & Ruimtelijk Ontwerp',
            description: 'We ontwikkelen de esthetische richting: doordachte 2D-plattegronden, kleurenpaletten, materialen en fotorealistische 3D-beelden die het concept tastbaar maken.'
          },
          en: {
            stepNumber: '02',
            title: 'Concept & Design',
            description: 'Depending on your package, we develop the design direction, layout, colors, materials, furniture, lighting and 3D visuals needed to bring the concept together.'
          },
          fa: {
            stepNumber: '۰۲',
            title: 'کانسپت و طراحی',
            description: 'متناسب با پکیج انتخابی شما، جهت‌گیری طراحی، چیدمان، پالت رنگ، متریال‌ها، مبلمان، نورپردازی و تجسم‌های سه‌بعدی لازم برای تحقق کانسپت را خلق می‌کنیم.'
          }
        }
      }
    },
    {
      itemKey: 'step-03',
      displayOrder: 3,
      isCore: true,
      data: {
        stepNumber: '03',
        i18n: {
          nl: {
            stepNumber: '03',
            title: 'Selectie & Inkoopbegeleiding',
            description: 'Zorgvuldige selectie van meubels, verlichting, stoffen en maatwerk. Bij Design & Shop en Signature Home nemen wij de complete inkoop en kwaliteitsbewaking uit handen.'
          },
          en: {
            stepNumber: '03',
            title: 'Selection & Purchasing',
            description: 'For packages that include shopping support, we develop the product selection, shopping list and purchasing guidance, with full purchase management available through Design & Shop and Signature Home.'
          },
          fa: {
            stepNumber: '۰۳',
            title: 'انتخاب و خرید اختصاصی',
            description: 'در پکیج‌هایی که شامل پشتیبانی خرید هستند، فهرست دقیق محصولات، راهنمای خرید و دسترسی به تخفیف‌های طراحی استودیو را فراهم کرده و مدیریت کامل خرید در پکیج‌های پیشرفته ارائه می‌شود.'
          }
        }
      }
    },
    {
      itemKey: 'step-04',
      displayOrder: 4,
      isCore: true,
      data: {
        stepNumber: '04',
        i18n: {
          nl: {
            stepNumber: '04',
            title: 'Realisatie & Afstyling',
            description: 'Coördinatie van de levering, vakkundige montage en de finishing touch met kunst en accessoires voor een harmonieus, instapklaar eindresultaat.'
          },
          en: {
            stepNumber: '04',
            title: 'Final Styling',
            description: 'Where included in the selected service, we coordinate the final stages of the project and bring the chosen furniture, lighting and details together into a cohesive interior.'
          },
          fa: {
            stepNumber: '۰۴',
            title: 'چیدمان و تحویل نهایی',
            description: 'در صورت وجود در پکیج انتخابی، مراحل پایانی پروژه را هماهنگ کرده و مبلمان، نورپردازی و جزئیات دکوراسیون را در یک چیدمان بی‌نقص و هماهنگ گرد هم می‌آوریم.'
          }
        }
      }
    }
  ],

  approach_slides: [
    {
      itemKey: 'approach-01',
      displayOrder: 1,
      isCore: true,
      data: {
        i18n: {
          nl: {
            quote: '"Ontworpen rondom het echte leven"',
            description: 'Elk interieur begint met inzicht in hoe een ruimte wordt gebruikt, wat waardevol is voor de bewoners en wat moeiteloos moet aanvoelen in het dagelijks leven.'
          },
          en: {
            quote: '"Designed around real life"',
            description: 'Every interior begins with understanding how the space is used, what matters to the people living there, and what should feel effortless in everyday life.'
          },
          fa: {
            quote: '"طراحی بر پایه زندگی واقعی"',
            description: 'هر طراحی با شناخت نحوه استفاده از فضا، خواسته‌های ساکنان و احساس آسودگی در زندگی روزمره آغاز می‌شود.'
          }
        }
      }
    },
    {
      itemKey: 'approach-02',
      displayOrder: 2,
      isCore: true,
      data: {
        i18n: {
          nl: {
            quote: '"Doordacht van ruimte tot detail"',
            description: 'Indeling, binnenvallend licht, pure materialen, maatwerkmeubels en subtiele afwerking komen samen als één rustgevend en samenhangend geheel.'
          },
          en: {
            quote: '"Considered from space to detail"',
            description: 'Layout, light, materials, furniture and finishing details are brought together as one coherent interior rather than treated as separate decisions.'
          },
          fa: {
            quote: '"سنجیده از فضا تا جزئیات"',
            description: 'پلان چیدمان، نور، مصالح، مبلمان و ظرافت‌های اجرایی به عنوان یک کل هماهنگ طراحی می‌شوند، نه تصمیماتی مجزا.'
          }
        }
      }
    },
    {
      itemKey: 'approach-03',
      displayOrder: 3,
      isCore: true,
      data: {
        i18n: {
          nl: {
            quote: '"Begeleiding op maat van uw project"',
            description: 'Van gericht eenmalig advies tot volledige turn-key inrichting en ontzorging bij inkoop: elke dienst is afgestemd op de mate van ondersteuning die uw woning nodig heeft.'
          },
          en: {
            quote: '"Guidance that fits your project"',
            description: 'From focused advice to complete home design and purchasing support, each service is shaped around the level of guidance your project actually needs.'
          },
          fa: {
            quote: '"راهنمایی متناسب با پروژه شما"',
            description: 'از مشاوره هدفمند تا طراحی کامل خانه و مدیریت خرید، هر خدمت دقیقاً متناسب با نیاز پروژه شما شکل می‌گیرد.'
          }
        }
      }
    }
  ],

  journey_milestones: [
    {
      itemKey: 'milestone-01',
      displayOrder: 1,
      isCore: true,
      data: {
        i18n: {
          nl: { title: 'De passie', description: 'Al van jongs af aan een liefde voor sfeervolle interieurs' },
          en: { title: 'The passion', description: 'A lifelong love for beautiful interiors' },
          fa: { title: 'عشق', description: 'همه عمرم به فضاهای گرم و دلنشین علاقه داشتم' }
        }
      }
    },
    {
      itemKey: 'milestone-02',
      displayOrder: 2,
      isCore: true,
      data: {
        i18n: {
          nl: { title: 'De verdieping', description: 'Opleidingen en cursussen in interieurstyling' },
          en: { title: 'The learning', description: 'Courses and training in interior styling' },
          fa: { title: 'تعمیق', description: 'آموزش و دوره‌ها در زمینه استایل و دکوراسیون' }
        }
      }
    },
    {
      itemKey: 'milestone-03',
      displayOrder: 3,
      isCore: true,
      data: {
        i18n: { title: 'De geboorte van Klaproos', description: 'Een eigen onderneming om die liefde te delen' },
        en: { title: 'The birth of Klaproos', description: 'A business born from that love' },
        fa: { title: 'تولد', description: 'تأسیس Klaproos Interieur برای به اشتراک گذاری این عشق' }
      }
    }
  ],

  philosophy_pillars: [
    {
      itemKey: 'pillar-01',
      displayOrder: 1,
      isCore: true,
      data: {
        number: '01',
        imageUrl: '/img/studio.webp',
        i18n: {
          nl: { title: 'Persoonlijk', description: 'Elk interieur is een weerspiegeling van wie jij bent. Geen standaardoplossingen, maar een plek die écht bij jou past.' },
          en: { title: 'Personal', description: 'Every interior reflects who you are. No standard solutions, but a place that truly suits you.' },
          fa: { title: 'شخصی', description: 'هر دکوراسیونی بازتاب شخصیت توست. هیچ راه‌حل استاندارد و یکسانی وجود ندارد، بلکه فضایی که واقعاً با تو هماهنگ است.' }
        }
      }
    },
    {
      itemKey: 'pillar-02',
      displayOrder: 2,
      isCore: true,
      data: {
        number: '02',
        imageUrl: '/img/living-1.webp',
        i18n: {
          nl: { title: 'Harmonie', description: 'Balans in kleuren, materialen en vormen. Een interieur waarin alles mooi samenkomt en elkaar versterkt.' },
          en: { title: 'Harmony', description: 'Balance in colours, materials and forms. An interior where everything comes together beautifully and reinforces each other.' },
          fa: { title: 'هارمونی', description: 'توازن در رنگها، متریال‌ها و فرم‌ها. فضایی که همه چیز در آن به زیبایی کنار هم قرار می‌گیرد و یکدیگر را تقویت می‌کند.' }
        }
      }
    },
    {
      itemKey: 'pillar-03',
      displayOrder: 3,
      isCore: true,
      data: {
        number: '03',
        imageUrl: '/img/kitchen-1.webp',
        i18n: {
          nl: { title: 'Slim omgaan met budget', description: 'Mooi wonen hoeft niet altijd duur te zijn. Met slimme keuzes en goede begeleiding maak je veel mogelijk.' },
          en: { title: 'Thoughtful budgeting', description: 'Beautiful living does not have to be expensive. With smart choices and good guidance, much is possible.' },
          fa: { title: 'مدیریت هوشمندانه بودجه', description: 'زندگی زیبا همیشه نیازی به گران بودن ندارد. با انتخاب‌های هوشمندانه و راهنمایی خوب می‌توانید چیزهای زیادی ممکن کنید.' }
        }
      }
    },
    {
      itemKey: 'pillar-04',
      displayOrder: 4,
      isCore: true,
      data: {
        number: '04',
        imageUrl: '/img/bedroom-1.webp',
        i18n: {
          nl: { title: 'Aandacht voor detail', description: 'Kleine keuzes maken het grote verschil. Van kleurschakeringen tot de finishing touches die je huis compleet maken.' },
          en: { title: 'Attention to detail', description: 'Small choices make the big difference. From colour nuances to the finishing touches that complete your home.' },
          fa: { title: 'توجه به جزئیات', description: 'انتخاب‌های کوچک تفاوت بزرگی می‌آورند. از سایه‌های رنگی تا لمسات نهایی که خانه شما را کامل می‌کنند.' }
        }
      }
    }
  ],

  faqs: [
    {
      itemKey: 'faq-01',
      displayOrder: 1,
      isCore: true,
      data: {
        i18n: {
          nl: {
            question: 'Hoe werkt een consultatie?',
            answer: 'We beginnen met een kennismakingsgesprek om jouw wensen, stijl en budget te begrijpen. Daarna stel ik een persoonlijk plan op dat aansluit bij wat je zoekt.'
          },
          en: {
            question: 'How does a consultation work?',
            answer: 'We start with an introductory conversation to understand your wishes, style and budget. I then draw up a personal plan that matches what you are looking for.'
          },
          fa: {
            question: 'از کجا شروع کنم اگر خانه تازه‌ای دارم؟',
            answer: 'ما با یک جلسه مشاوره شروع می‌کنیم که در آن درباره سلیقه، نیاز و بودجه شما صحبت می‌کنیم. بعد یک برنامه عملی تهیه می‌کنیم.'
          }
        }
      }
    },
    {
      itemKey: 'faq-02',
      displayOrder: 2,
      isCore: true,
      data: {
        i18n: {
          nl: {
            question: 'Werk je door heel Nederland?',
            answer: 'Ik werk voornamelijk in een straal van 30 km rondom Tilburg. Voor online consultaties ben ik beschikbaar door heel Nederland.'
          },
          en: {
            question: 'Do you work throughout the Netherlands?',
            answer: 'I mainly work within a 30 km radius around Tilburg. For online consultations I am available throughout the Netherlands and internationally.'
          },
          fa: {
            question: 'آیا باید بودجه زیادی داشته باشم؟',
            answer: 'نه لزوماً. ما با هر بودجه‌ای کار می‌کنیم و به شما کمک می‌کنیم بهترین نتیجه را بگیرید. انعطاف‌پذیری در اولویت ما قرار دارد.'
          }
        }
      }
    },
    {
      itemKey: 'faq-03',
      displayOrder: 3,
      isCore: true,
      data: {
        i18n: {
          nl: {
            question: 'Kan ik mijn bestaande meubels behouden?',
            answer: 'Absoluut. Ik werk graag met wat je al hebt en zoek naar manieren om je bestaande meubels opnieuw te laten schitteren in een nieuw samenspel.'
          },
          en: {
            question: 'Can I keep my existing furniture?',
            answer: 'Absolutely. I love working with what you already have and finding ways to make your existing furniture shine again in a new composition.'
          },
          fa: {
            question: 'آیا مشاوره آنلاین هم امکان‌پذیر است؟',
            answer: 'بله. ما خدمات کامل آنلاین هم ارائه می‌دهیم و می‌توانیم از هر جایی با شما همکاری کنیم.'
          }
        }
      }
    },
    {
      itemKey: 'faq-04',
      displayOrder: 4,
      isCore: true,
      data: {
        i18n: {
          nl: {
            question: 'Wordt er rekening gehouden met mijn budget?',
            answer: 'Ja, altijd. Een mooi interieur hoeft niet duur te zijn. We kijken samen naar slimme keuzes die passen bij jouw budget en prioriteiten.'
          },
          en: {
            question: 'Is my budget taken into account?',
            answer: 'Yes, always. A beautiful interior does not have to be expensive. Together we look for smart choices that suit your budget and priorities.'
          },
          fa: {
            question: 'آیا می‌توانم بودجه‌ام را تعیین کنم؟',
            answer: 'کاملاً بله. ما همیشه با بودجه شما کار می‌کنیم. شما حدود بودجه را تعیین می‌کنید و ما بهترین راه‌حل‌های ممکن را در چارچوب آن پیدا می‌کنیم.'
          }
        }
      }
    }
  ],

  services: [
    {
      itemKey: 'tier-01',
      displayOrder: 1,
      isCore: true,
      data: {
        tierNumber: '01',
        canonicalServiceValue: 'Online Interior Advice',
        imageUrl: '/img/service-01.webp',
        i18n: {
          nl: {
            badge: 'Editie 01 · Digitaal Advies',
            title: 'Online Interieuradvies',
            subtitle: 'Voor cliënten die professionele begeleiding wensen en inkoop en uitvoering zelfstandig beheren.',
            description: 'Digitaal adviestraject voor cliënten in heel Nederland of daarbuiten die behoefte hebben aan heldere ruimtelijke richting. We lossen lastige hoeken op, optimaliseren de routing en leggen een harmonieuze esthetische basis via gestructureerde online samenwerking.',
            aboutSummary: "Digitaal adviestraject met video-consultatie (60 min), analyse van foto's/plattegronden, kleurenpalet, meubel-/indelingadvies, verlichtingsplan en digitaal rapport.",
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Online%20Interior%20Advice'
          },
          en: {
            badge: 'Edition 01 · Virtual Advisory',
            title: 'Online Interior Advice',
            subtitle: 'For clients who require expert guidance and will handle purchasing and execution independently.',
            description: 'Virtual consultation formulated for clients worldwide or across the Netherlands seeking acute spatial orientation. We unpack awkward angles, clarify circulation, and compile a cohesive aesthetic baseline entirely through structured digital collaboration.',
            aboutSummary: 'Digital advice trajectory with video consultation (60 min), photo/floor plan analysis, colour palette, furniture/layout advice, lighting plan, and digital report.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Online%20Interior%20Advice'
          },
          fa: {
            badge: 'سطح ۰۱ · مشاوره آنلاین',
            title: 'مشاوره آنلاین طراحی داخلی',
            subtitle: 'ویژه مشتریانی که خواهان راهنمایی حرفه‌ای طراح هستند و فرآیند خرید و اجرا را خود انجام می‌دهند.',
            description: 'جلسه مشاوره ویدئویی اختصاصی برای کارفرمایان در سراسر هلند و سایر کشورها که به‌دنبال بازتعریف فضای زندگی خود هستند. در این نشست، چالش‌های چیدمان و گردش فضایی تحلیل شده و خط‌مشی زیبایی‌شناختی منسجم تدوین می‌گردد.',
            aboutSummary: 'مسیر مشاوره دیجیتال با جلسه ویدیویی (۶۰ دقیقه)، تحلیل عکس و نقشه، پالت رنگی، مشاوره چیدمان، برنامه نورپردازی و گزارش دیجیتال.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Online%20Interior%20Advice'
          }
        }
      }
    },
    {
      itemKey: 'tier-02',
      displayOrder: 2,
      isCore: true,
      data: {
        tierNumber: '02',
        canonicalServiceValue: 'Home Visit Advice',
        imageUrl: '/img/service-02.webp',
        i18n: {
          nl: {
            badge: 'Editie 02 · Advies op Locatie',
            title: 'Interieuradvies aan Huis',
            subtitle: 'Locatiebezoek & Analyse · Professioneel interieuradvies op locatie in heel Nederland.',
            description: 'Een persoonlijk bezoek aan uw woning. We beoordelen de natuurlijke daglichtinval, analyseren de architectonische verhoudingen, testen materiaal- en kleurstalen ter plekke in uw eigen licht en bepalen een doelgerichte aanpak.',
            aboutSummary: 'Persoonlijk bezoek aan uw woning met daglicht- en materiaaltest op locatie en een direct actieplan voor kleur en indeling.',
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Home%20Visit%20Advice'
          },
          en: {
            badge: 'Edition 02 · On-Site Advisory',
            title: 'Home Visit Advice',
            subtitle: 'On-Site Walkthrough & Spatial Evaluation across the Netherlands.',
            description: 'An intimate, sensory walk-through inside your home. We evaluate authentic daylight fall, assess architectural proportions, test material swatches directly in your natural illumination, and formulate an immediate tactical path forward.',
            aboutSummary: 'On-site walkthrough in your residence assessing natural light, proportions, material samples, and an actionable interior roadmap.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Home%20Visit%20Advice'
          },
          fa: {
            badge: 'نسخه ۰۲ · مشاوره حضوری',
            title: 'مشاوره بازدید از خانه',
            subtitle: 'بازدید و تحلیل میدانی برای پروژه‌های مسکونی در سراسر هلند.',
            description: 'بازدید صمیمی و دقیق در داخل خانه شما. ما نور طبیعی واقعی را ارزیابی می‌کنیم، نسبت‌های معماری را بررسی کرده، نمونه‌های مواد را مستقیماً در نور منزل آزمایش می‌کنیم و مسیر اجرایی روشنی ارائه می‌دهیم.',
            aboutSummary: 'بازدید حضوری در منزل، ارزیابی نور طبیعی و تناسبات فضا، تست متریال و ارائه برنامه عملی اصلاح چیدمان و رنگ.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Home%20Visit%20Advice'
          }
        }
      }
    },
    {
      itemKey: 'tier-03',
      displayOrder: 3,
      isCore: true,
      data: {
        tierNumber: '03',
        canonicalServiceValue: 'Room Refresh',
        imageUrl: '/img/service-03.webp',
        i18n: {
          nl: {
            badge: 'Editie 03 · Kamer Transformatie',
            title: 'Room Refresh',
            subtitle: 'Maatwerk interieurontwerp voor één specifiek vertrek (Woonkamer, Slaapkamer of Werkruimte).',
            description: 'Transformatie van één vertrek om nieuw leven in uw interieur te blazen zonder zware verbouwing. We herpositioneren meubels, introduceren rijke tactiele stoffen, optimaliseren lichtbronnen en creëren samenhangende harmonie.',
            aboutSummary: 'Frisse transformatie van één ruimte met nieuwe kleurenharmonie, textielkeuze, meubelindeling en verlichtingsaccenten zonder ingrijpende verbouwing.',
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Room%20Refresh'
          },
          en: {
            badge: 'Edition 03 · Tactile Revamping',
            title: 'Room Refresh',
            subtitle: 'Tailored design for a dedicated space (Living Salon, Master Bedroom, or Executive Office).',
            description: 'Single-space transformation designed to breathe new life into an existing room without invasive structural construction. We re-curate key furniture pieces, introduce rich tactile textiles, adjust luminaire temperature, and weave cohesive aesthetic harmony.',
            aboutSummary: 'Single-room transformation updating layout, rich tactile textiles, lighting mood, and key furnishings without major renovation.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Room%20Refresh'
          },
          fa: {
            badge: 'نسخه ۰۳ · بازسازی لمسی',
            title: 'تازه‌سازی اتاق',
            subtitle: 'طراحی سفارشی برای یک فضای اختصاصی (سالن نشیمن، اتاق خواب اصلی یا دفتر کار).',
            description: 'تحول یک فضای مشخص برای تزریق حیات تازه به اتاق بدون ساخت‌وساز تهاجمی. با بازچینش مبلمان، انتخاب منسوجات غنی و تنظیم دمای نورپردازی، هارمونی دلنشینی خلق می‌کنیم.',
            aboutSummary: 'بازآفرینی یک اتاق بدون نیاز به تخریب شامل هماهنگی رنگ، پارچه‌های لمسی، بازچینی مبلمان و نورپردازی.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Room%20Refresh'
          }
        }
      }
    },
    {
      itemKey: 'tier-04',
      displayOrder: 4,
      isCore: true,
      data: {
        tierNumber: '04',
        canonicalServiceValue: 'Complete Room',
        imageUrl: '/img/service-04.webp',
        i18n: {
          nl: {
            badge: 'Editie 04 · Full-Scale Room',
            title: 'Complete Room',
            subtitle: 'Afgestemd op leefkeukens, royale woonkamers of luxe badkamers met maatwerkinterieur.',
            description: 'Volledige architectuur & interieurontwerp voor één ruimte. Van millimeter-nauwkeurige maatkasttekeningen en verlichtingsplannen tot turnkey afstyling en definitieve inrichting.',
            aboutSummary: 'Compleet 2D/3D-ontwerp voor één sleutelruimte inclusief maatwerktekeningen, lichtplan, materiaalkeuzes en aankoopspecificaties.',
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Complete%20Room'
          },
          en: {
            badge: 'Edition 04 · Full-Scale Room',
            title: 'Complete Room',
            subtitle: 'Tailored for signature kitchens, grand living spaces, or luxury bath suites requiring custom woodwork.',
            description: 'Full-scale single room architecture & interior design. From millimeter-precise bespoke joinery drawings and electrical choreography to turn-key styling and final placement, this package delivers exhaustive transformation.',
            aboutSummary: 'End-to-end 2D/3D architecture for a landmark room with bespoke joinery specs, lighting plans, and curated product sourcing.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Complete%20Room'
          },
          fa: {
            badge: 'نسخه ۰۴ · طراحی اتاق کامل',
            title: 'طراحی کامل یک اتاق',
            subtitle: 'مناسب آشپزخانه‌های شاخص، نشیمن‌های اصلی یا حمام‌های لوکس نیازمند نجاری سفارشی و نقشه‌های دقیق.',
            description: 'طراحی معماری و دکوراسیون داخلی جامع برای یک فضای منفرد؛ از نقشه‌های نجاری میلی‌متری و برنامه‌ریزی روشنایی تا چیدمان نهایی و اکسسوری‌ها.',
            aboutSummary: 'طراحی جامع ۲بعدی و ۳بعدی یک فضای کلیدی با نقشه‌های نجاری سفارشی، پلان نورپردازی و لیست کامل خرید.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Complete%20Room'
          }
        }
      }
    },
    {
      itemKey: 'tier-05',
      displayOrder: 5,
      isCore: true,
      data: {
        tierNumber: '05',
        canonicalServiceValue: 'Whole Home',
        imageUrl: '/img/service-05.webp',
        i18n: {
          nl: {
            badge: 'Editie 05 · Full Residence',
            title: 'Whole Home',
            subtitle: 'Voor woningeigenaren die streven naar een samenhangend, harmonieus ontwerp voor de gehele woning.',
            description: 'Compleet turnkey interieurontwerp voor de gehele woning. Wij creëren samenhang tussen woonruimtes, slaapvertrekken, badkamers en leefkeukens door middel van een eenduidig materiaalverhaal, maatwerkkasten en nauwkeurige afstemming.',
            aboutSummary: 'Integraal interieurontwerp voor alle woonlagen zodat architectuur, verlichting, materialen en meubels één geheel vormen.',
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Whole%20Home'
          },
          en: {
            badge: 'Edition 05 · Full Residence',
            title: 'Whole Home',
            subtitle: 'For homeowners seeking cohesive architectural design across an entire residence.',
            description: 'Comprehensive full-residence design. We establish multi-room architectural coherence, uniting living quarters, private retreats, bathrooms, and kitchen through singular material narratives, custom joinery packages, and coordination.',
            aboutSummary: 'Full-home interior architecture unifying every floor and room with one continuous palette, custom joinery, and spatial rhythm.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Whole%20Home'
          },
          fa: {
            badge: 'نسخه ۰۵ · اقامتگاه کامل',
            title: 'طراحی جامع کل خانه',
            subtitle: 'برای مالکان خانه‌هایی که به دنبال هارمونی و یکپارچگی طراحی در تمام فضای خانه هستند.',
            description: 'طراحی کلیددردست و همه‌جانبه برای کل محل سکونت. هماهنگی معماری میان اتاق‌ها، نشیمن، فضاهای خصوصی و آشپزخانه از طریق داستانی پیوسته از متریال‌ها و نجاری سفارشی.',
            aboutSummary: 'طراحی یکپارچه کل ساختمان برای پیوند دادن تمام طبقات با زبان متریال مشترک، نورپردازی و نجاری اختصاصی.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Whole%20Home'
          }
        }
      }
    },
    {
      itemKey: 'tier-06',
      displayOrder: 6,
      isCore: true,
      data: {
        tierNumber: '06',
        canonicalServiceValue: 'Design & Shop',
        imageUrl: '/img/service-06.webp',
        i18n: {
          nl: {
            badge: 'Editie 06 · Exclusieve Inkoop & Curatie',
            title: 'Design & Shop',
            subtitle: 'Volledige ontzorging bij bestellingen, transport en kwaliteitscontrole met directe toegang tot exclusieve designmerken.',
            description: 'Exclusieve inkoopdienst met directe toegang tot vooraanstaande Europese designmerken, galeries en ambachtelijke meubelmakers. Wij verzorgen de bestellingen, documentatie, tussenopslag en vakkundige white-glove plaatsing.',
            aboutSummary: 'Ontwerp plus volledige inkoop, orderbeheer, transportcoördinatie en white-glove plaatsing van exclusieve meubel- en lichtcollecties.',
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Design%20%26%20Shop'
          },
          en: {
            badge: 'Edition 06 · Curated Sourcing',
            title: 'Design & Shop',
            subtitle: 'End-to-end procurement efficiency with transparent invoicing and exclusive trade design access.',
            description: 'Curated procurement & sourcing service granting direct access to exclusive European design houses, vintage galleries, and bespoke furniture craftspeople. We handle purchase orders, logistics, storage, and white-glove placement.',
            aboutSummary: 'Complete design paired with bespoke European trade sourcing, order tracking, white-glove logistics, and installation.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Design%20%26%20Shop'
          },
          fa: {
            badge: 'نسخه ۰۶ · تأمین و خرید برگزیده',
            title: 'طراحی و خرید اختصاصی',
            subtitle: 'مدیریت بهینه تأمین و خرید با شفافیت کامل و دسترسی ویژه طراحان به برندهای برتر اروپایی.',
            description: 'خدمات گزینش و تأمین اختصاصی با دسترسی مستقیم به خانه‌های طراحی اروپا و استادکاران مبلمان سفارشی. سفارش‌ها، امور حمل، انبارداری و چیدمان نهایی را ما بر عهده می‌گیریم.',
            aboutSummary: 'طراحی به همراه مدیریت کامل سفارش‌گذاری، حمل ایمن، دسترسی به کلکسیون‌های انحصاری و نصب در محل.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Design%20%26%20Shop'
          }
        }
      }
    },
    {
      itemKey: 'tier-07',
      displayOrder: 7,
      isCore: true,
      data: {
        tierNumber: '07',
        canonicalServiceValue: 'Signature Home',
        imageUrl: '/img/service-07.webp',
        i18n: {
          nl: {
            badge: 'Editie 07 · Haute Couture Atelier',
            title: 'Signature Home',
            subtitle: 'De meest complete turnkey atelierervaring van eerste schets tot en met de complete inrichting.',
            description: 'Exclusief maatwerktraject op het hoogste niveau. Voor monumentale grachtenpanden, landhuizen en ingrijpende renovaties. Wij coördineren natuursteen, kalkstuc, maatwerkverlichting en kunstcuratie voor ingetogen luxe.',
            aboutSummary: 'Ons hoogste turnkey atelierpakket met volledige projectregie, maatwerkmeubels, kunstcuratie en finale oplevering tot in de kleinste details.',
            ctaText: 'VRAAG EEN CONSULTATIE AAN',
            ctaUrl: 'consultation.html?service=Signature%20Home'
          },
          en: {
            badge: 'Edition 07 · Haute Couture Atelier Tier',
            title: 'Signature Home',
            subtitle: 'Our most comprehensive turnkey atelier experience from architectural concept to final styling.',
            description: 'Ultra-luxury bespoke atelier tier for monumental canal houses, historic estates, and complete renovations. We orchestrate rare stone carving, artisan lime plasters, bespoke lighting sculptures, and private art curation.',
            aboutSummary: 'Full haute-couture turnkey atelier stewardship covering custom architecture, artisan finishes, procurement, and private styling.',
            ctaText: 'REQUEST A CONSULTATION',
            ctaUrl: '/en/consultation.html?service=Signature%20Home'
          },
          fa: {
            badge: 'نسخه ۰۷ · سطح اعلای آتلیه',
            title: 'خانه شاخص (طراحی جامع اختصاصی)',
            subtitle: 'کامل‌ترین تجربه آتلیه‌ای کلیددردست برای کارفرمایانی که خواهان هدایت صفر تا صد طراحی و اجرا هستند.',
            description: 'بالاترین سطح طراحی لوکس و سفارشی آتلیه برای عمارات تاریخی و پروژه‌های بازسازی اساسی. هماهنگی سنگ‌های کمیاب، گچ‌کاری آهکی دست‌ساز، روشنایی سفارشی و مشاوره آثار هنری.',
            aboutSummary: 'عالی‌ترین تجربه آتلیه شامل مدیریت صفر تا صد پروژه، خلق قطعات انحصاری، تامین لوکس و چیدمان بی‌نقص نهایی.',
            ctaText: 'درخواست مشاوره',
            ctaUrl: '/fa/consultation.html?service=Signature%20Home'
          }
        }
      }
    }
  ],

  exclusions: [
    {
      itemKey: 'excl-01',
      displayOrder: 1,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Schilder- en stucwerkzaamheden (pleisterwerk, sauzen, behang)' },
          en: { label: 'Painting and wall surface coating execution (hand-plastering, priming, wallpaper application)' },
          fa: { label: 'اجرای رنگ‌آمیزی و پوشش سطوح دیوار (گچ‌کاری دستی، آسترکشی و نصب کاغذ دیواری)' }
        }
      }
    },
    {
      itemKey: 'excl-02',
      displayOrder: 2,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Gipsplaten montage en stucadoorswerk' },
          en: { label: 'Plasterwork, stucco, and drywall construction' },
          fa: { label: 'گچ‌بری، سفت‌کاری و ساخت دیوارهای کناف و درای‌وال' }
        }
      }
    },
    {
      itemKey: 'excl-03',
      displayOrder: 3,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Sloopwerk, wanden doorbreken en constructieve aanpassingen' },
          en: { label: 'Demolition, partition removal, and structural modifications' },
          fa: { label: 'تخریب فیزیکی، برداشتن تیغه‌ها و تغییرات سازه‌ای بنا' }
        }
      }
    },
    {
      itemKey: 'excl-04',
      displayOrder: 4,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Gecertificeerd elektrotechnisch werk en meterkastaanpassingen' },
          en: { label: 'Licensed electrical wiring and breaker panel installations' },
          fa: { label: 'سیم‌کشی برق دارای مجوز و تغییرات تابلو برق' }
        }
      }
    },
    {
      itemKey: 'excl-05',
      displayOrder: 5,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Loodgieterswerk, waterleidingen en sanitair installaties' },
          en: { label: 'Plumbing, pipefitting, and drainage installations' },
          fa: { label: 'لوله‌کشی آب، فاضلاب و نصب تأسیسات بهداشتی' }
        }
      }
    },
    {
      itemKey: 'excl-06',
      displayOrder: 6,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'HVAC, verwarmingssystemen en vloerverwarming leggen' },
          en: { label: 'HVAC, heating systems, and underfloor heating installation' },
          fa: { label: 'تأسیسات تهویه مطبوع و اجرای گرمایش از کف' }
        }
      }
    },
    {
      itemKey: 'excl-07',
      displayOrder: 7,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Fysiek vloer-, parket- en tegelwerk plaatsen' },
          en: { label: 'Physical floor, parquet, and stone tile laying' },
          fa: { label: 'اجرای فیزیکی کف‌سازی، پارکت و سنگ و سرامیک' }
        }
      }
    },
    {
      itemKey: 'excl-08',
      displayOrder: 8,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Bouwkundige vergunningen en constructieve berekeningen (constructeur)' },
          en: { label: 'Structural engineering calculations and municipal building permits' },
          fa: { label: 'محاسبات سازه‌ای و اخذ مجوزهای ساختمانی شهرداری' }
        }
      }
    },
    {
      itemKey: 'excl-09',
      displayOrder: 9,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Professioneel dieptereinigen of bouwopleveringsschoonmaak' },
          en: { label: 'Deep post-construction industrial cleaning services' },
          fa: { label: 'نظافت تخصصی و سنگین پس از پایان عملیات ساختمانی' }
        }
      }
    },
    {
      itemKey: 'excl-10',
      displayOrder: 10,
      isCore: true,
      data: {
        i18n: {
          nl: { label: 'Algemene aanneming of rechtstreeks toezicht namens bouwbedrijven' },
          en: { label: 'General contracting or direct on-site trade labor supervision' },
          fa: { label: 'پیمانکاری عمومی ساختمان و مدیریت مستقیم نیروهای کارگاهی' }
        }
      }
    }
  ]
};

export const SECTION_TEMPLATES = {
  editorial_banner: {
    sectionType: 'editorial_banner',
    titleLabel: 'Editorial Text Banner',
    defaultContent: {
      styleTone: 'paper',
      i18n: {
        nl: {
          eyebrow: 'ATELIER NIEUWS',
          title: 'Een harmonieus thuis begint met luisteren',
          bodyHtml: '<p>Ontdek hoe subtiele materialen, natuurlijk licht en rustige verhoudingen een woning blijvend transformeren.</p>',
          ctaText: 'Vraag Consultatie aan',
          ctaUrl: 'consultation.html'
        },
        en: {
          eyebrow: 'STUDIO NOTE',
          title: 'A harmonious home begins with listening',
          bodyHtml: '<p>Discover how tactile materials, natural daylight, and thoughtful spatial proportions quietly transform everyday life.</p>',
          ctaText: 'Request a Consultation',
          ctaUrl: '/en/consultation.html'
        },
        fa: {
          eyebrow: 'یادداشت آتلیه',
          title: 'خانه‌ای هماهنگ با شنیدن آغاز می‌شود',
          bodyHtml: '<p>کشف کنید چگونه متریال‌های اصیل، نور طبیعی و تناسبات فضایی دقیق آرامش را به زندگی روزمره می‌آورند.</p>',
          ctaText: 'درخواست مشاوره',
          ctaUrl: '/fa/consultation.html'
        }
      }
    }
  },
  split_feature: {
    sectionType: 'split_feature',
    titleLabel: 'Image + Story Split Feature',
    defaultContent: {
      imageUrl: '/img/living-1.webp',
      focalPoint: { x: 50, y: 50 },
      objectFit: 'cover',
      imageSide: 'left',
      i18n: {
        nl: {
          eyebrow: 'UITGELICHT',
          title: 'Natuurlijke materialen en tijdloze vormgeving',
          bodyHtml: '<p>Wij selecteren pure houtsoorten, linnen en kalksteen die met de jaren alleen maar mooier worden.</p>',
          imageAlt: 'Klaproos Interieur materiaalselectie',
          ctaText: 'Bekijk Diensten',
          ctaUrl: 'service.html'
        },
        en: {
          eyebrow: 'FEATURED',
          title: 'Natural materials & enduring proportions',
          bodyHtml: '<p>We curate honest timber, woven linen, and limestone finishes designed to age gracefully alongside your household.</p>',
          imageAlt: 'Klaproos Interieur tactile materials',
          ctaText: 'Explore Services',
          ctaUrl: '/en/service.html'
        },
        fa: {
          eyebrow: 'بخش ویژه',
          title: 'متریال‌های طبیعی و تناسبات ماندگار',
          bodyHtml: '<p>ما چوب طبیعی، کتان دست‌بافت و سنگ‌های اصیل را برمی‌گزینیم تا با گذشت زمان زیباتر شوند.</p>',
          imageAlt: 'انتخاب متریال‌های استودیو کلاپروس',
          ctaText: 'مشاهده خدمات',
          ctaUrl: '/fa/service.html'
        }
      }
    }
  },
  cta_band: {
    sectionType: 'cta_band',
    titleLabel: 'Call to Action Band',
    defaultContent: {
      i18n: {
        nl: {
          eyebrow: 'VOLGENDE STAP',
          title: 'Klaar om uw interieur naar een hoger niveau te tillen?',
          subtitle: 'Plan een persoonlijk kennismakingsgesprek met ons atelier.',
          ctaText: 'Vraag Consultatie aan',
          ctaUrl: 'consultation.html'
        },
        en: {
          eyebrow: 'NEXT STEP',
          title: 'Ready to reimagine your living space?',
          subtitle: 'Book a private introduction with Klaproos Interieur.',
          ctaText: 'Request a Consultation',
          ctaUrl: '/en/consultation.html'
        },
        fa: {
          eyebrow: 'گام بعدی',
          title: 'آماده تحول فضای زندگی خود هستید؟',
          subtitle: 'یک جلسه آشنایی و مشاوره اختصاصی با استودیو کلاپروس رزرو کنید.',
          ctaText: 'درخواست مشاوره',
          ctaUrl: '/fa/consultation.html'
        }
      }
    }
  },
  faq_block: {
    sectionType: 'faq_block',
    titleLabel: 'Custom Q&A Block',
    defaultContent: {
      i18n: {
        nl: {
          eyebrow: 'VEELGESTELDE VRAAG',
          question: 'Hoe lang duurt een gemiddeld interieurontwerp traject?',
          answer: 'Afhankelijk van het pakket ontvangt u binnen 2 tot 6 weken het volledige ontwerpvoorstel en materiaalplan.'
        },
        en: {
          eyebrow: 'STUDIO FAQ',
          question: 'How long does an interior design project usually take?',
          answer: 'Depending on the selected tier, complete concept and material packages are typically delivered within 2 to 6 weeks.'
        },
        fa: {
          eyebrow: 'پرسش متداول',
          question: 'فرآیند طراحی داخلی معمولاً چقدر زمان می‌برد؟',
          answer: 'بسته به سطح خدمات انتخابی، طراحی کانسپت، نقشه‌ها و پالت متریال طی ۲ تا ۶ هفته آماده و تحویل می‌شود.'
        }
      }
    }
  }
};
