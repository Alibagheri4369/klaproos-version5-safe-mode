/* ==========================================================================
   KLAPROOS INTERIEUR — Full Website CMS Runtime Hydration
   - Hydrates SEO, Globals (Identity, Header, Footer, Contact, Widget, Forms),
     Pages, Core Sections, Custom Section Templates, Collections, and Focal Points.
   - Supports ?cmsPreview=1 (authenticated Draft Preview) with graceful live fallback.
   - Strictly preserves semantic markup, GSAP/reveals, and interactive widgets.
   ========================================================================== */
(function (global) {
  'use strict';

  var ALLOWED_HTML_TAGS = {
    P: true, BR: true, STRONG: true, B: true, EM: true, I: true,
    UL: true, OL: true, LI: true, A: true, SPAN: true, BLOCKQUOTE: true
  };

  function detectLang() {
    var htmlLang = (document.documentElement.lang || '').toLowerCase();
    var path = (global.location && global.location.pathname || '').toLowerCase();
    if (htmlLang.indexOf('fa') === 0 || path.indexOf('/fa/') !== -1 || /\/fa(\/|$)/.test(path)) return 'fa';
    if (htmlLang.indexOf('en') === 0 || path.indexOf('/en/') !== -1 || /\/en(\/|$)/.test(path)) return 'en';
    return 'nl';
  }

  function detectPageKey() {
    var path = (global.location && global.location.pathname || '').toLowerCase();
    if (path.indexOf('about') !== -1) return 'about';
    if (path.indexOf('service') !== -1) return 'service';
    if (path.indexOf('consultation') !== -1) return 'consultation';
    return 'home';
  }

  function isPreviewRequested() {
    try {
      var sp = new URLSearchParams(global.location.search || '');
      return sp.get('cmsPreview') === '1';
    } catch (_) {
      return false;
    }
  }

  function resolveAssetUrl(url) {
    if (!url || typeof url !== 'string') return '';
    var trimmed = url.trim();
    if (!trimmed) return '';
    if (/^(https?:|mailto:|tel:|#|\/)/i.test(trimmed)) return trimmed;
    return '/' + trimmed;
  }

  function safeUrl(url, fallback) {
    if (!url || typeof url !== 'string') return fallback || '#';
    var trimmed = url.trim();
    if (!trimmed) return fallback || '#';
    if (/^(javascript:|data:|vbscript:)/i.test(trimmed)) return fallback || '#';
    if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed)) return trimmed;
    if (/^[a-z0-9._-]+(\.html)?([#?].*)?$/i.test(trimmed)) return trimmed;
    return fallback || '#';
  }

  function formatFocalPosition(fp) {
    var x = fp && typeof fp.x === 'number' ? Math.max(0, Math.min(100, fp.x)) : 50;
    var y = fp && typeof fp.y === 'number' ? Math.max(0, Math.min(100, fp.y)) : 50;
    return x + '% ' + y + '%';
  }

  function applyMediaStyling(imgEl, mediaStyles, overrideFocal, overrideFit) {
    if (!imgEl) return;
    var src = imgEl.getAttribute('src') || '';
    var normalized = src ? (src.charAt(0) === '/' ? src : '/' + src) : '';
    var entry = (mediaStyles && (mediaStyles[src] || mediaStyles[normalized])) || null;
    var focal = overrideFocal || (entry && entry.focalPoint) || null;
    var fit = overrideFit || (entry && entry.objectFit) || '';
    if (focal) {
      imgEl.style.objectPosition = formatFocalPosition(focal);
    }
    if (fit && (fit === 'cover' || fit === 'contain' || fit === 'fill')) {
      imgEl.style.objectFit = fit;
    }
  }

  function applyAllMediaStyles(mediaStyles) {
    if (!mediaStyles || typeof mediaStyles !== 'object') return;
    document.querySelectorAll('img').forEach(function (img) {
      applyMediaStyling(img, mediaStyles, null, null);
    });
  }

  function sanitizeAndAppendNodes(srcNode, destParent) {
    var children = srcNode.childNodes;
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (child.nodeType === 3) {
        destParent.appendChild(document.createTextNode(child.nodeValue || ''));
      } else if (child.nodeType === 1) {
        var tag = child.tagName.toUpperCase();
        if (ALLOWED_HTML_TAGS[tag]) {
          var el = document.createElement(tag.toLowerCase());
          if (tag === 'A') {
            var href = safeUrl(child.getAttribute('href'), '');
            if (href) {
              el.setAttribute('href', href);
              if (/^https?:\/\//i.test(href)) {
                el.setAttribute('target', '_blank');
                el.setAttribute('rel', 'noopener noreferrer');
              }
            }
          }
          sanitizeAndAppendNodes(child, el);
          destParent.appendChild(el);
        } else {
          sanitizeAndAppendNodes(child, destParent);
        }
      }
    }
  }

  function renderSanitizedRichHtml(container, html) {
    if (!container || typeof html !== 'string' || !html.trim()) return;
    while (container.firstChild) container.removeChild(container.firstChild);
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(html, 'text/html');
      if (doc && doc.body) {
        sanitizeAndAppendNodes(doc.body, container);
        return;
      }
    } catch (_) {}
    var fallbackP = document.createElement('p');
    fallbackP.textContent = html.replace(/<[^>]+>/g, '');
    container.appendChild(fallbackP);
  }

  function setText(el, val) {
    if (!el || val == null || val === '') return;
    el.textContent = String(val);
  }

  function updatePictureAndImg(pictureOrImgRoot, desktopUrl, mobileUrl, altText, focalPoint, objectFit, mediaStyles) {
    if (!pictureOrImgRoot) return;
    var picture = pictureOrImgRoot.tagName === 'PICTURE'
      ? pictureOrImgRoot
      : pictureOrImgRoot.querySelector('picture');
    var img = pictureOrImgRoot.tagName === 'IMG'
      ? pictureOrImgRoot
      : pictureOrImgRoot.querySelector('img');

    var desk = resolveAssetUrl(desktopUrl);
    var mob = resolveAssetUrl(mobileUrl);

    if (picture && (desk || mob)) {
      var sources = picture.querySelectorAll('source');
      sources.forEach(function (srcEl) {
        var media = srcEl.getAttribute('media') || '';
        if (media.indexOf('768') !== -1 || media.indexOf('max-width') !== -1) {
          if (mob) srcEl.setAttribute('srcset', mob);
          else if (desk) srcEl.setAttribute('srcset', desk);
        } else if (desk) {
          srcEl.setAttribute('srcset', desk);
        }
      });
    }

    if (img) {
      if (desk) img.setAttribute('src', desk);
      if (altText) img.setAttribute('alt', altText);
      applyMediaStyling(img, mediaStyles, focalPoint, objectFit);
    }
  }

  function showPreviewBanner(mode, lang) {
    if (document.getElementById('kpCmsPreviewBanner')) return;
    var bar = document.createElement('div');
    bar.id = 'kpCmsPreviewBanner';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;bottom:14px;left:14px;z-index:10050;background:#2B211C;color:#FCF9F4;border:1px solid #C6A56A;border-radius:8px;padding:8px 14px;font-family:sans-serif;font-size:12px;display:flex;align-items:center;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.28);';
    var badge = document.createElement('strong');
    badge.style.color = '#C6A56A';
    badge.textContent = mode === 'draft_preview' ? 'CMS DRAFT PREVIEW' : 'CMS LIVE VIEW';
    var info = document.createElement('span');
    info.textContent = '(' + lang.toUpperCase() + ')';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Dismiss preview banner');
    closeBtn.style.cssText = 'background:transparent;border:none;color:#FCF9F4;font-size:16px;cursor:pointer;padding:0 4px;line-height:1;';
    closeBtn.addEventListener('click', function () { bar.remove(); });
    bar.appendChild(badge);
    bar.appendChild(info);
    bar.appendChild(closeBtn);
    document.body.appendChild(bar);
  }

  /* ------------------------------------------------------------------------
     1. SEO & METADATA HYDRATION
     ------------------------------------------------------------------------ */
  function hydrateSeo(pageData, lang) {
    var seoMap = pageData && pageData.seo;
    if (!seoMap) return;
    var seo = seoMap[lang] || seoMap.nl || seoMap.en;
    if (!seo) return;

    if (seo.title) document.title = seo.title;

    function setMeta(attrName, attrVal, content) {
      if (!content) return;
      var el = document.querySelector('meta[' + attrName + '="' + attrVal + '"]');
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    }

    setMeta('name', 'description', seo.description);
    setMeta('property', 'og:title', seo.ogTitle || seo.title);
    setMeta('property', 'og:description', seo.ogDescription || seo.description);
    if (seo.ogImageUrl) {
      setMeta('property', 'og:image', resolveAssetUrl(seo.ogImageUrl));
    }
    if (seo.canonicalUrl) {
      var canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.setAttribute('href', seo.canonicalUrl);
    }
  }

  /* ------------------------------------------------------------------------
     2. GLOBALS HYDRATION (Identity, Header, Footer, Contact, Widget, Forms)
     ------------------------------------------------------------------------ */
  function hydrateGlobals(globals, lang, mediaStyles) {
    if (!globals) return;
    var identity = globals.site_identity || {};
    var idLoc = (identity.i18n && (identity.i18n[lang] || identity.i18n.nl)) || {};
    var header = globals.header_nav || {};
    var headLoc = (header.i18n && (header.i18n[lang] || header.i18n.nl)) || {};
    var footer = globals.footer || {};
    var footLoc = (footer.i18n && (footer.i18n[lang] || footer.i18n.nl)) || {};
    var contact = globals.contact_info || {};
    var contactLoc = (contact.i18n && (contact.i18n[lang] || contact.i18n.nl)) || {};
    var widget = globals.floating_widget || {};
    var widgetLoc = (widget.i18n && (widget.i18n[lang] || widget.i18n.nl)) || {};
    var forms = globals.forms || {};
    var formsLoc = (forms.i18n && (forms.i18n[lang] || forms.i18n.nl)) || {};

    // Site identity (logo, favicon, header/footer logos)
    if (identity.faviconUrl) {
      var fav = document.querySelector('link[rel="icon"]');
      if (fav) fav.setAttribute('href', resolveAssetUrl(identity.faviconUrl));
    }
    if (identity.logoUrl) {
      var logoSrc = resolveAssetUrl(identity.logoUrl);
      document.querySelectorAll('.site-header .brand-mark img, .site-footer .brand-mark img, .mobile-nav__brand-logo').forEach(function (img) {
        img.setAttribute('src', logoSrc);
        if (idLoc.logoAlt) img.setAttribute('alt', idLoc.logoAlt);
        applyMediaStyling(img, mediaStyles, null, null);
      });
    }

    // Header Nav Labels (preserve active states & routes)
    var navToggle = document.getElementById('navToggle');
    if (navToggle && headLoc.menuOpenAria) navToggle.setAttribute('aria-label', headLoc.menuOpenAria);
    var navClose = document.getElementById('navClose');
    if (navClose && headLoc.menuCloseAria) navClose.setAttribute('aria-label', headLoc.menuCloseAria);
    var navCollapse = document.getElementById('navCollapseBottom');
    if (navCollapse && headLoc.menuCloseAria) navCollapse.setAttribute('aria-label', headLoc.menuCloseAria);

    document.querySelectorAll('.mobile-nav__links a').forEach(function (link) {
      var href = (link.getAttribute('href') || '').toLowerCase();
      var labelSpan = link.querySelector('span:last-child');
      if (!labelSpan || labelSpan.classList.contains('nav-num')) return;
      if (href === '#top' || href === '/' || href === '/en/' || href === '/fa/' || href.endsWith('index.html')) {
        if (headLoc.homeLabel) labelSpan.textContent = headLoc.homeLabel;
      } else if (href.indexOf('service') !== -1 && headLoc.servicesLabel) {
        labelSpan.textContent = headLoc.servicesLabel;
      } else if (href.indexOf('about') !== -1 && headLoc.aboutLabel) {
        labelSpan.textContent = headLoc.aboutLabel;
      } else if (href.indexOf('#work') !== -1 && headLoc.portfolioLabel) {
        labelSpan.textContent = headLoc.portfolioLabel;
      } else if (href.indexOf('#contact') !== -1 && headLoc.contactLabel) {
        labelSpan.textContent = headLoc.contactLabel;
      }
    });

    // Contact links across header drawer, footer, consultation page, etc.
    if (contact.emailHref) {
      document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
        a.setAttribute('href', safeUrl(contact.emailHref, 'mailto:klaproosinterieur@gmail.com'));
        if (a.classList.contains('mobile-nav__email') && contact.emailDisplay) {
          a.textContent = contact.emailDisplay;
        }
      });
    }
    if (contact.phoneHref) {
      document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
        a.setAttribute('href', safeUrl(contact.phoneHref, 'tel:+31645968633'));
      });
    }
    if (contact.whatsappUrl) {
      document.querySelectorAll('a[href*="wa.me"]').forEach(function (a) {
        a.setAttribute('href', safeUrl(contact.whatsappUrl, 'https://wa.me/31645968633'));
      });
    }
    if (contact.instagramUrl) {
      document.querySelectorAll('a[href*="instagram.com"]').forEach(function (a) {
        a.setAttribute('href', safeUrl(contact.instagramUrl, 'https://www.instagram.com/klaproosinterieur'));
      });
    }

    // Contact details in #contact (home)
    var contactSection = document.getElementById('contact');
    if (contactSection) {
      var contactVals = contactSection.querySelectorAll('.contact-info__val, .contact-meta__val');
      if (contactVals.length) {
        contactVals.forEach(function (el) {
          var txt = el.textContent || '';
          if (txt.indexOf('@') !== -1 && contact.emailDisplay) el.textContent = contact.emailDisplay;
          else if (txt.indexOf('+') !== -1 && contact.phoneDisplay) el.textContent = contact.phoneDisplay;
        });
      }
    }

    // Footer hydration
    var footerEl = document.querySelector('footer.site-footer');
    if (footerEl) {
      var brandSummary = footerEl.querySelector('.footer__brand > p');
      setText(brandSummary, footLoc.studioSummary);

      var cols = footerEl.querySelectorAll('.footer__col');
      if (cols[0]) {
        setText(cols[0].querySelector('h4'), footLoc.colStudioTitle);
      }
      if (cols[1]) {
        setText(cols[1].querySelector('h4'), footLoc.colExploreTitle);
      }

      setText(footerEl.querySelector('.footer__kvk-title'), footLoc.kvkTitle);
      var kvkItems = footerEl.querySelectorAll('.footer__kvk-item');
      if (kvkItems[0] && footer.kvkNumber) {
        var strong = kvkItems[0].querySelector('.footer__kvk-value strong') || kvkItems[0].querySelector('.footer__kvk-value');
        if (strong) strong.textContent = footer.kvkNumber;
      }
      if (kvkItems[1] && footer.kvkTradeName) {
        setText(kvkItems[1].querySelector('.footer__kvk-value'), footer.kvkTradeName);
      }
      if (kvkItems[2] && footLoc.kvkDate) {
        setText(kvkItems[2].querySelector('.footer__kvk-value'), footLoc.kvkDate);
      }

      var barPs = footerEl.querySelectorAll('.footer__bar p');
      if (barPs[0] && idLoc.copyrightText) barPs[0].textContent = idLoc.copyrightText;
      if (barPs[1] && footLoc.creditsText) barPs[1].textContent = footLoc.creditsText;
    }

    // Floating Widget sync
    if (typeof global.kpRefreshConsultationWidget === 'function') {
      global.kpRefreshConsultationWidget({
        enabled: widget.enabled !== false,
        localized: widgetLoc,
        contactInfo: contact
      });
    } else {
      global.__kpCmsWidgetConfig = {
        enabled: widget.enabled !== false,
        localized: widgetLoc,
        contactInfo: contact
      };
    }

    // Forms hydration (#contactForm & #consultationForm)
    hydrateForms(formsLoc);
  }

  function applyServiceSelectLabels(selectEl, formsLoc) {
    if (!selectEl || !formsLoc) return;
    var labels = formsLoc.serviceLabels || {};
    var changed = false;
    Array.from(selectEl.options).forEach(function (opt) {
      if (!opt.value && formsLoc.selectServicePlaceholder) {
        if (opt.textContent !== formsLoc.selectServicePlaceholder) {
          opt.textContent = formsLoc.selectServicePlaceholder;
          changed = true;
        }
      } else if (opt.value && labels[opt.value]) {
        if (opt.textContent !== labels[opt.value]) {
          opt.textContent = labels[opt.value];
          changed = true;
        }
      }
    });
    return changed;
  }

  function hydrateForms(formsLoc) {
    if (!formsLoc) return;
    global.__kpCmsFormsConfig = formsLoc;

    // 1. Contact Form (#cf-type can be overwritten by contact-form-integration.js)
    var cfType = document.getElementById('cf-type');
    if (cfType) {
      applyServiceSelectLabels(cfType, formsLoc);
      if (!cfType.dataset.cmsObserved) {
        cfType.dataset.cmsObserved = '1';
        var obs = new MutationObserver(function () {
          obs.disconnect();
          applyServiceSelectLabels(cfType, global.__kpCmsFormsConfig || formsLoc);
          obs.observe(cfType, { childList: true });
        });
        obs.observe(cfType, { childList: true });
      }
      setTimeout(function () {
        applyServiceSelectLabels(cfType, global.__kpCmsFormsConfig || formsLoc);
      }, 280);
    }

    var cfForm = document.getElementById('contactForm');
    if (cfForm && formsLoc.contactSubmitLabel) {
      var cfSubmit = cfForm.querySelector('button[type="submit"]');
      if (cfSubmit) {
        var textSpan = cfSubmit.querySelector('.btn-submit__text, span:first-child');
        if (textSpan && !textSpan.querySelector('svg')) {
          textSpan.textContent = formsLoc.contactSubmitLabel;
        } else if (cfSubmit.firstChild && cfSubmit.firstChild.nodeType === 3) {
          cfSubmit.firstChild.textContent = formsLoc.contactSubmitLabel + ' ';
        }
      }
    }

    // 2. Consultation Form (#cons-service & #submitBtn)
    var consService = document.getElementById('cons-service');
    if (consService) {
      applyServiceSelectLabels(consService, formsLoc);
    }
    var consSubmitBtn = document.getElementById('submitBtn');
    if (consSubmitBtn && formsLoc.consultationSubmitLabel) {
      var tSpan = consSubmitBtn.querySelector('.btn-submit__text');
      if (tSpan) tSpan.textContent = formsLoc.consultationSubmitLabel;
    }
  }

  /* ------------------------------------------------------------------------
     3. COLLECTIONS HYDRATION HELPERS
     ------------------------------------------------------------------------ */
  function hydrateProcessSteps(steps) {
    if (!Array.isArray(steps) || !steps.length) return;
    var grid = document.querySelector('#process .process__grid');
    if (!grid) return;

    while (grid.firstChild) grid.removeChild(grid.firstChild);
    steps.forEach(function (step, idx) {
      var loc = step.localized || {};
      var card = document.createElement('div');
      card.className = 'step';
      card.setAttribute('data-reveal', '');
      if (idx > 0) card.setAttribute('data-delay', String(Math.min(idx, 3)));

      var num = document.createElement('div');
      num.className = 'step__num';
      num.textContent = loc.stepNumber || step.number || String(idx + 1).padStart(2, '0');

      var title = document.createElement('h3');
      title.className = 'step__title';
      title.textContent = loc.title || '';

      var desc = document.createElement('p');
      desc.className = 'step__text';
      desc.textContent = loc.description || '';

      card.appendChild(num);
      card.appendChild(title);
      card.appendChild(desc);
      grid.appendChild(card);
    });
  }

  function hydrateApproachSlides(slides) {
    if (!Array.isArray(slides) || !slides.length) return;
    var viewport = document.getElementById('tstViewport');
    if (!viewport) return;

    var dotsWrap = viewport.parentElement ? viewport.parentElement.querySelector('.tst__dots') : null;
    while (viewport.firstChild) viewport.removeChild(viewport.firstChild);

    slides.forEach(function (slide, idx) {
      var loc = slide.localized || {};
      var item = document.createElement('article');
      item.className = 'tst__item' + (idx === 0 ? ' is-active' : '');
      item.setAttribute('role', 'group');
      item.setAttribute('aria-label', String(idx + 1) + ' / ' + String(slides.length));

      var quote = document.createElement('p');
      quote.className = 'tst__quote';
      quote.textContent = loc.quote || loc.title || '';

      var body = document.createElement('p');
      body.className = 'tst__body';
      body.textContent = loc.description || loc.body || '';

      item.appendChild(quote);
      if (body.textContent) item.appendChild(body);
      viewport.appendChild(item);
    });

    if (dotsWrap) {
      while (dotsWrap.firstChild) dotsWrap.removeChild(dotsWrap.firstChild);
      slides.forEach(function (_, idx) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'tst__dot' + (idx === 0 ? ' is-active' : '');
        dot.setAttribute('aria-label', 'Slide ' + (idx + 1));
        dot.addEventListener('click', function () {
          var allItems = viewport.querySelectorAll('.tst__item');
          var allDots = dotsWrap.querySelectorAll('.tst__dot');
          allItems.forEach(function (el, i) { el.classList.toggle('is-active', i === idx); });
          allDots.forEach(function (el, i) { el.classList.toggle('is-active', i === idx); });
        });
        dotsWrap.appendChild(dot);
      });
    }
  }

  function hydrateJourneyMilestones(items) {
    if (!Array.isArray(items) || !items.length) return;
    var timeline = document.querySelector('.journey-timeline');
    if (!timeline) return;

    while (timeline.firstChild) timeline.removeChild(timeline.firstChild);
    items.forEach(function (item, idx) {
      var loc = item.localized || {};
      var card = document.createElement('div');
      card.className = 'journey-milestone';

      var icon = document.createElement('div');
      icon.className = 'journey-milestone__icon';
      icon.textContent = loc.badge || loc.year || item.number || String(idx + 1).padStart(2, '0');

      var h3 = document.createElement('h3');
      h3.className = 'journey-milestone__title';
      h3.textContent = loc.title || '';

      var p = document.createElement('p');
      p.className = 'journey-milestone__text';
      p.textContent = loc.description || '';

      card.appendChild(icon);
      card.appendChild(h3);
      card.appendChild(p);
      timeline.appendChild(card);
    });
  }

  function hydratePhilosophyPillars(items, mediaStyles) {
    if (!Array.isArray(items) || !items.length) return;
    var grid = document.querySelector('.philosophy-grid');
    if (!grid) return;

    while (grid.firstChild) grid.removeChild(grid.firstChild);
    items.forEach(function (item, idx) {
      var loc = item.localized || {};
      var card = document.createElement('div');
      card.className = 'philosophy-card';

      var bg = document.createElement('div');
      bg.className = 'philosophy-card__bg';
      var imgUrl = resolveAssetUrl(item.imageUrl || '/img/studio.webp');
      bg.style.backgroundImage = 'url("' + imgUrl.replace(/"/g, '%22') + '")';
      if (item.focalPoint) {
        bg.style.backgroundPosition = formatFocalPosition(item.focalPoint);
      } else if (mediaStyles && mediaStyles[imgUrl] && mediaStyles[imgUrl].focalPoint) {
        bg.style.backgroundPosition = formatFocalPosition(mediaStyles[imgUrl].focalPoint);
      }

      var overlay = document.createElement('div');
      overlay.className = 'philosophy-card__overlay';

      var num = document.createElement('span');
      num.className = 'philosophy-card__number';
      num.textContent = item.number || String(idx + 1).padStart(2, '0');

      var h3 = document.createElement('h3');
      h3.className = 'philosophy-card__title';
      h3.textContent = loc.title || '';

      var p = document.createElement('p');
      p.className = 'philosophy-card__text';
      p.textContent = loc.description || '';

      card.appendChild(bg);
      card.appendChild(overlay);
      card.appendChild(num);
      card.appendChild(h3);
      card.appendChild(p);
      grid.appendChild(card);
    });
  }

  function hydrateAboutServicesCarousel(items, mediaStyles) {
    if (!Array.isArray(items) || !items.length) return;
    var carousel = document.querySelector('.services-carousel');
    if (!carousel) return;

    while (carousel.firstChild) carousel.removeChild(carousel.firstChild);
    items.forEach(function (item, idx) {
      var loc = item.localized || {};
      var card = document.createElement('div');
      card.className = 'service-card';
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', (loc.title || 'Service') + ' - ' + (item.number || idx + 1));

      var imgWrap = document.createElement('div');
      imgWrap.className = 'service-card__image';
      var img = document.createElement('img');
      img.src = resolveAssetUrl(item.imageUrl || '/img/service-01.webp');
      img.alt = loc.title || 'Klaproos Service';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 800;
      img.height = 600;
      applyMediaStyling(img, mediaStyles, item.focalPoint, item.objectFit);
      imgWrap.appendChild(img);

      var body = document.createElement('div');
      body.className = 'service-card__content';
      var lbl = document.createElement('span');
      lbl.className = 'service-card__label';
      lbl.textContent = item.number || String(idx + 1).padStart(2, '0');
      var h3 = document.createElement('h3');
      h3.className = 'service-card__title';
      h3.textContent = loc.title || '';
      var p = document.createElement('p');
      p.className = 'service-card__text';
      p.textContent = loc.aboutSummary || loc.description || '';

      body.appendChild(lbl);
      body.appendChild(h3);
      body.appendChild(p);

      card.appendChild(imgWrap);
      card.appendChild(body);
      card.addEventListener('click', function () {
        if (loc.ctaUrl) global.location.href = safeUrl(loc.ctaUrl, 'consultation.html');
      });
      carousel.appendChild(card);
    });
  }

  function hydrateFaqAccordion(items) {
    if (!Array.isArray(items) || !items.length) return;
    var acc = document.querySelector('.faq-accordion');
    if (!acc) return;

    while (acc.firstChild) acc.removeChild(acc.firstChild);
    items.forEach(function (item, idx) {
      var loc = item.localized || {};
      var row = document.createElement('div');
      row.className = 'faq-item';

      var ansId = 'faq-cms-' + (idx + 1);
      var btn = document.createElement('button');
      btn.className = 'faq-question';
      btn.type = 'button';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', ansId);

      var qSpan = document.createElement('span');
      qSpan.textContent = loc.question || '';
      btn.appendChild(qSpan);

      var svgNS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'faq-icon');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      var poly = document.createElementNS(svgNS, 'polyline');
      poly.setAttribute('points', '6 9 12 15 18 9');
      svg.appendChild(poly);
      btn.appendChild(svg);

      var ans = document.createElement('div');
      ans.id = ansId;
      ans.className = 'faq-answer';
      ans.hidden = true;
      var content = document.createElement('div');
      content.className = 'faq-answer__content';
      content.textContent = loc.answer || '';
      ans.appendChild(content);

      btn.addEventListener('click', function () {
        var expanded = btn.getAttribute('aria-expanded') === 'true';
        acc.querySelectorAll('.faq-question').forEach(function (other) {
          if (other !== btn) {
            other.setAttribute('aria-expanded', 'false');
            if (other.nextElementSibling) other.nextElementSibling.hidden = true;
          }
        });
        btn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        ans.hidden = expanded;
      });

      row.appendChild(btn);
      row.appendChild(ans);
      acc.appendChild(row);
    });
  }

  function hydrateServiceTiersList(items, mediaStyles) {
    if (!Array.isArray(items) || !items.length) return;
    var container = document.getElementById('services');
    if (!container) return;
    var articles = Array.from(container.querySelectorAll('article'));

    items.forEach(function (item, idx) {
      var loc = item.localized || {};
      var art = articles[idx];
      if (!art) {
        // Clone template if admin created an extra service tier
        var template = articles[articles.length - 1];
        if (!template) return;
        art = template.cloneNode(true);
        container.appendChild(art);
        articles.push(art);
      }

      var num = item.number || String(idx + 1).padStart(2, '0');
      var numEl = art.querySelector('.font-display');
      if (numEl) numEl.textContent = num;

      var badgeEl = art.querySelector('.font-label-md.text-brass');
      if (badgeEl && loc.badge) badgeEl.textContent = loc.badge;

      var titleEl = art.querySelector('h3');
      if (titleEl && loc.title) titleEl.textContent = loc.title;

      var italicEl = art.querySelector('p.italic, p.font-serif');
      if (italicEl && loc.subtitle) italicEl.textContent = loc.subtitle;

      var descEl = art.querySelector('p.font-body-lg, p.text-body-lg');
      if (descEl && loc.description) descEl.textContent = loc.description;

      var ctaLink = art.querySelector('a[href*="consultation"]');
      if (ctaLink) {
        if (loc.ctaUrl) ctaLink.setAttribute('href', safeUrl(loc.ctaUrl, 'consultation.html'));
        if (loc.ctaText) {
          var ctaSpan = ctaLink.querySelector('span:first-child');
          if (ctaSpan) ctaSpan.textContent = loc.ctaText;
        }
      }

      var imgEl = art.querySelector('img');
      if (imgEl) {
        if (item.imageUrl) imgEl.setAttribute('src', resolveAssetUrl(item.imageUrl));
        if (loc.title) imgEl.setAttribute('alt', loc.title);
        applyMediaStyling(imgEl, mediaStyles, item.focalPoint, item.objectFit);
      }
    });

    // Hide leftover static articles if admin deleted any items
    for (var j = items.length; j < articles.length; j++) {
      articles[j].hidden = true;
    }
  }

  function hydrateExclusionsList(exclSectionEl, items) {
    if (!exclSectionEl || !Array.isArray(items) || !items.length) return;
    var grid = exclSectionEl.querySelector('.grid');
    if (!grid) return;

    while (grid.firstChild) grid.removeChild(grid.firstChild);
    items.forEach(function (item) {
      var loc = item.localized || {};
      var row = document.createElement('div');
      row.className = 'flex items-start gap-3 p-4 rounded-sm bg-surface/80 border border-outline-variant/30';

      var dot = document.createElement('span');
      dot.className = 'w-1.5 h-1.5 rounded-full bg-brass mt-2 shrink-0';

      var txt = document.createElement('span');
      txt.className = 'font-body-sm text-body-sm text-charcoal';
      txt.textContent = loc.label || loc.title || '';

      row.appendChild(dot);
      row.appendChild(txt);
      grid.appendChild(row);
    });
  }

  /* ------------------------------------------------------------------------
     4. CUSTOM SECTION TEMPLATE RENDERER
     ------------------------------------------------------------------------ */
  function buildCustomSectionElement(sec, mediaStyles) {
    var loc = sec.localized || {};
    var wrapper = document.createElement('section');
    wrapper.id = 'cms-custom-' + sec.sectionKey;
    wrapper.className = 'section cms-custom-section' + (sec.styleTone === 'dark' ? ' section--dark' : '');
    wrapper.setAttribute('data-cms-section-key', sec.sectionKey);

    var container = document.createElement('div');
    container.className = 'container-x';

    if (sec.sectionType === 'split_feature') {
      var grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:clamp(1.5rem,4vw,3.5rem);align-items:center;';

      var copyCol = document.createElement('div');
      if (loc.eyebrow) {
        var ey = document.createElement('span');
        ey.className = 'eyebrow';
        ey.textContent = loc.eyebrow;
        copyCol.appendChild(ey);
      }
      if (loc.title) {
        var h2 = document.createElement('h2');
        h2.className = 'section-title';
        h2.textContent = loc.title;
        copyCol.appendChild(h2);
      }
      if (loc.bodyHtml) {
        var bodyDiv = document.createElement('div');
        bodyDiv.className = 'section-lead';
        renderSanitizedRichHtml(bodyDiv, loc.bodyHtml);
        copyCol.appendChild(bodyDiv);
      } else if (loc.lead) {
        var leadP = document.createElement('p');
        leadP.className = 'section-lead';
        leadP.textContent = loc.lead;
        copyCol.appendChild(leadP);
      }
      if (loc.ctaText) {
        var btn = document.createElement('a');
        btn.className = 'btn-x btn-brass';
        btn.style.marginTop = '1.25rem';
        btn.setAttribute('href', safeUrl(loc.ctaUrl, 'consultation.html'));
        btn.textContent = loc.ctaText;
        copyCol.appendChild(btn);
      }

      var mediaCol = document.createElement('div');
      if (sec.imageUrl) {
        var img = document.createElement('img');
        img.src = resolveAssetUrl(sec.imageUrl);
        img.alt = loc.imageAlt || loc.title || '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.style.cssText = 'width:100%;aspect-ratio:4/3;border-radius:8px;display:block;object-fit:cover;';
        applyMediaStyling(img, mediaStyles, sec.focalPoint, sec.objectFit);
        mediaCol.appendChild(img);
      }

      if (sec.imageSide === 'left' && mediaCol.firstChild) {
        grid.appendChild(mediaCol);
        grid.appendChild(copyCol);
      } else {
        grid.appendChild(copyCol);
        if (mediaCol.firstChild) grid.appendChild(mediaCol);
      }
      container.appendChild(grid);
    } else if (sec.sectionType === 'cta_band') {
      var banner = document.createElement('div');
      banner.className = 'cta-banner';
      if (loc.eyebrow) {
        var ce = document.createElement('span');
        ce.className = 'eyebrow';
        ce.textContent = loc.eyebrow;
        banner.appendChild(ce);
      }
      if (loc.title) {
        var ch = document.createElement('h2');
        ch.className = 'cta-banner__title';
        ch.textContent = loc.title;
        banner.appendChild(ch);
      }
      var subText = loc.subtitle || loc.lead || '';
      if (subText) {
        var cp = document.createElement('p');
        cp.className = 'cta-banner__lead';
        cp.textContent = subText;
        banner.appendChild(cp);
      }
      if (loc.ctaText) {
        var btns = document.createElement('div');
        btns.className = 'cta-banner__buttons';
        var a = document.createElement('a');
        a.className = 'btn-x btn-brass';
        a.setAttribute('href', safeUrl(loc.ctaUrl, 'consultation.html'));
        a.textContent = loc.ctaText;
        btns.appendChild(a);
        banner.appendChild(btns);
      }
      container.appendChild(banner);
    } else if (sec.sectionType === 'faq_block') {
      var head = document.createElement('div');
      head.className = 'section-head';
      head.style.cssText = 'max-width:42rem;margin-inline:auto;text-align:center;';
      if (loc.eyebrow) {
        var fe = document.createElement('span');
        fe.className = 'eyebrow';
        fe.textContent = loc.eyebrow;
        head.appendChild(fe);
      }
      if (loc.title) {
        var fh = document.createElement('h2');
        fh.className = 'section-title';
        fh.textContent = loc.title;
        head.appendChild(fh);
      }
      container.appendChild(head);
      var fBody = document.createElement('div');
      fBody.style.cssText = 'max-width:48rem;margin:1.5rem auto 0;';
      if (loc.bodyHtml) renderSanitizedRichHtml(fBody, loc.bodyHtml);
      else if (loc.lead) {
        var fp = document.createElement('p');
        fp.textContent = loc.lead;
        fBody.appendChild(fp);
      }
      container.appendChild(fBody);
    } else {
      // editorial_banner default
      var edWrap = document.createElement('div');
      edWrap.style.cssText = 'max-width:52rem;margin-inline:auto;text-align:center;';
      if (loc.eyebrow) {
        var ee = document.createElement('span');
        ee.className = 'eyebrow';
        ee.textContent = loc.eyebrow;
        edWrap.appendChild(ee);
      }
      if (loc.title) {
        var eh = document.createElement('h2');
        eh.className = 'section-title';
        eh.textContent = loc.title;
        edWrap.appendChild(eh);
      }
      if (loc.lead) {
        var el = document.createElement('p');
        el.className = 'section-lead';
        el.textContent = loc.lead;
        edWrap.appendChild(el);
      }
      if (loc.bodyHtml) {
        var eb = document.createElement('div');
        eb.style.marginTop = '1rem';
        renderSanitizedRichHtml(eb, loc.bodyHtml);
        edWrap.appendChild(eb);
      }
      if (sec.imageUrl) {
        var eImg = document.createElement('img');
        eImg.src = resolveAssetUrl(sec.imageUrl);
        eImg.alt = loc.imageAlt || loc.title || '';
        eImg.loading = 'lazy';
        eImg.style.cssText = 'width:100%;max-height:460px;object-fit:cover;border-radius:8px;margin-top:1.5rem;';
        applyMediaStyling(eImg, mediaStyles, sec.focalPoint, sec.objectFit);
        edWrap.appendChild(eImg);
      }
      if (loc.ctaText) {
        var ea = document.createElement('a');
        ea.className = 'btn-x btn-brass';
        ea.style.marginTop = '1.5rem';
        ea.setAttribute('href', safeUrl(loc.ctaUrl, 'consultation.html'));
        ea.textContent = loc.ctaText;
        edWrap.appendChild(ea);
      }
      container.appendChild(edWrap);
    }

    wrapper.appendChild(container);
    return wrapper;
  }

  /* ------------------------------------------------------------------------
     5. PAGE-SPECIFIC SECTION BINDERS
     ------------------------------------------------------------------------ */
  function hydrateHomePage(payload, lang) {
    var main = document.getElementById('main');
    if (!main) return;
    var sections = payload.sections || [];
    var collections = payload.collections || {};
    var mediaStyles = payload.mediaStyles || {};
    var hiddenSet = {};
    ((payload.page && payload.page.hiddenSections) || []).forEach(function (k) { hiddenSet[k] = true; });

    var heroEl = main.querySelector('section.hero');
    var manifestoEl = main.querySelector('section.section--dark');
    var dividerEl = manifestoEl && manifestoEl.nextElementSibling && manifestoEl.nextElementSibling.classList.contains('klaproos-divider')
      ? manifestoEl.nextElementSibling
      : null;
    var workEl = document.getElementById('work');
    var baProjectsEl = document.getElementById('projects');
    var baCarouselEl = document.getElementById('projects-carousel');
    var processEl = document.getElementById('process');
    var studioEl = document.getElementById('studio');
    var tstViewport = document.getElementById('tstViewport');
    var approachEl = tstViewport ? tstViewport.closest('section') : null;
    var contactEl = document.getElementById('contact');
    var reviewsEl = document.getElementById('klaproos-reviews-section');

    var keyToNodes = {
      home_hero: heroEl ? [heroEl] : [],
      home_manifesto: manifestoEl ? (dividerEl ? [manifestoEl, dividerEl] : [manifestoEl]) : [],
      home_work_gallery: workEl ? [workEl] : [],
      home_before_after: baProjectsEl ? (baCarouselEl ? [baProjectsEl, baCarouselEl] : [baProjectsEl]) : [],
      home_process: processEl ? [processEl] : [],
      home_studio: studioEl ? [studioEl] : [],
      home_approach: approachEl ? [approachEl] : [],
      home_contact: contactEl ? [contactEl] : [],
      home_reviews: reviewsEl ? [reviewsEl] : []
    };

    sections.forEach(function (sec) {
      var loc = sec.localized || {};
      var key = sec.sectionKey;

      if (key === 'home_hero' && heroEl) {
        setText(heroEl.querySelector('h1'), loc.title);
        setText(heroEl.querySelector('.hero__sub'), loc.subtitle);
        var heroActions = heroEl.querySelectorAll('.hero__actions a');
        if (heroActions[0]) {
          if (loc.primaryCtaUrl) heroActions[0].setAttribute('href', safeUrl(loc.primaryCtaUrl, '#work'));
          if (loc.primaryCtaText && heroActions[0].firstChild && heroActions[0].firstChild.nodeType === 3) {
            heroActions[0].firstChild.textContent = loc.primaryCtaText + ' ';
          } else if (loc.primaryCtaText && !heroActions[0].querySelector('svg')) {
            heroActions[0].textContent = loc.primaryCtaText;
          }
        }
        if (heroActions[1]) {
          if (loc.secondaryCtaUrl) heroActions[1].setAttribute('href', safeUrl(loc.secondaryCtaUrl, 'consultation.html'));
          setText(heroActions[1], loc.secondaryCtaText);
        }
        updatePictureAndImg(
          heroEl.querySelector('.hero__bg'),
          loc.imageUrl || sec.imageUrl,
          loc.mobileImageUrl || sec.mobileImageUrl,
          loc.imageAlt,
          sec.focalPoint,
          sec.objectFit,
          mediaStyles
        );
      } else if (key === 'home_manifesto' && manifestoEl) {
        setText(manifestoEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(manifestoEl.querySelector('.manifesto__lead'), loc.lead);
        if (loc.bodyHtml) {
          renderSanitizedRichHtml(manifestoEl.querySelector('.manifesto__body'), loc.bodyHtml);
        }
      } else if (key === 'home_work_gallery' && workEl) {
        setText(workEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(workEl.querySelector('.section-title'), loc.title);
      } else if (key === 'home_before_after' && baProjectsEl) {
        setText(baProjectsEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(baProjectsEl.querySelector('.section-title'), loc.title);
      } else if (key === 'home_process' && processEl) {
        setText(processEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(processEl.querySelector('.section-title'), loc.title);
        setText(processEl.querySelector('.section-lead'), loc.lead);
      } else if (key === 'home_studio' && studioEl) {
        setText(studioEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(studioEl.querySelector('.section-title'), loc.title);
        var studioLead = studioEl.querySelector('.about__body');
        if (studioLead && loc.bodyHtml) {
          var quoteBox = studioLead.querySelector('.about__quote');
          var sigBox = studioLead.querySelector('.about__signature');
          var bodyContainer = studioLead.querySelector('.cms-studio-body');
          if (!bodyContainer) {
            // Replace leading paragraphs without destroying quote/signature
            var ps = Array.from(studioLead.children).filter(function (ch) { return ch.tagName === 'P'; });
            ps.forEach(function (p) { p.remove(); });
            bodyContainer = document.createElement('div');
            bodyContainer.className = 'cms-studio-body';
            studioLead.insertBefore(bodyContainer, quoteBox || sigBox || studioLead.firstChild);
          }
          renderSanitizedRichHtml(bodyContainer, loc.bodyHtml);
        }
        setText(studioEl.querySelector('.about__quote'), loc.quote);
        setText(studioEl.querySelector('.about__sig-name'), loc.signName);
        setText(studioEl.querySelector('.about__sig-role'), loc.signRole);
        updatePictureAndImg(
          studioEl.querySelector('.about__media'),
          sec.imageUrl,
          sec.mobileImageUrl,
          loc.imageAlt,
          sec.focalPoint,
          sec.objectFit,
          mediaStyles
        );
      } else if (key === 'home_approach' && approachEl) {
        setText(approachEl.querySelector('.eyebrow'), loc.eyebrow);
      } else if (key === 'home_contact' && contactEl) {
        setText(contactEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(contactEl.querySelector('.section-title'), loc.title);
        setText(contactEl.querySelector('.section-lead'), loc.lead);
        var gw = contactEl.querySelector('.contact-gateway__btn span, .consultation-gateway__btn span');
        setText(gw, loc.gatewayCtaText);
      } else if (key === 'home_reviews' && reviewsEl) {
        setText(reviewsEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(reviewsEl.querySelector('.section-title'), loc.title);
      } else if (!sec.isCore) {
        var customEl = buildCustomSectionElement(sec, mediaStyles);
        keyToNodes[key] = [customEl];
      }
    });

    if (collections.process_steps) hydrateProcessSteps(collections.process_steps);
    if (collections.approach_slides) hydrateApproachSlides(collections.approach_slides);

    // Ordering & Visibility inside #main
    var order = (payload.page && Array.isArray(payload.page.sectionOrder) && payload.page.sectionOrder.length)
      ? payload.page.sectionOrder
      : sections.map(function (s) { return s.sectionKey; });

    order.forEach(function (key) {
      var nodes = keyToNodes[key];
      if (!nodes || !nodes.length) return;
      var isHidden = Boolean(hiddenSet[key]);
      nodes.forEach(function (node) {
        node.hidden = isHidden;
        main.appendChild(node);
      });
    });

    // Ensure custom sections not yet in sectionOrder are still appended
    sections.forEach(function (sec) {
      if (!sec.isCore && order.indexOf(sec.sectionKey) === -1 && keyToNodes[sec.sectionKey]) {
        var isHidden = Boolean(hiddenSet[sec.sectionKey]);
        keyToNodes[sec.sectionKey].forEach(function (node) {
          node.hidden = isHidden;
          main.appendChild(node);
        });
      }
    });
  }

  function hydrateAboutPage(payload) {
    var main = document.getElementById('main');
    if (!main) return;
    var sections = payload.sections || [];
    var collections = payload.collections || {};
    var mediaStyles = payload.mediaStyles || {};
    var hiddenSet = {};
    ((payload.page && payload.page.hiddenSections) || []).forEach(function (k) { hiddenSet[k] = true; });

    var heroEl = main.querySelector('.about-hero');
    var founderEl = document.getElementById('founder-story');
    var journeyEl = main.querySelector('.journey-section');
    var philosophyEl = main.querySelector('.philosophy-section');
    var servicesEl = main.querySelector('.services-section');
    var faqEl = main.querySelector('.faq-section');
    var bizEl = main.querySelector('.business-card-section');
    var ctaBanner = main.querySelector('.cta-banner');
    var ctaEl = ctaBanner ? ctaBanner.closest('section') : null;

    var keyToNodes = {
      about_hero: heroEl ? [heroEl] : [],
      about_founder_story: founderEl ? [founderEl] : [],
      about_journey: journeyEl ? [journeyEl] : [],
      about_philosophy: philosophyEl ? [philosophyEl] : [],
      about_services_preview: servicesEl ? [servicesEl] : [],
      about_faq: faqEl ? [faqEl] : [],
      about_business_card: bizEl ? [bizEl] : [],
      about_cta: ctaEl ? [ctaEl] : []
    };

    sections.forEach(function (sec) {
      var loc = sec.localized || {};
      var key = sec.sectionKey;

      if (key === 'about_hero' && heroEl) {
        setText(heroEl.querySelector('.about-hero__badge'), loc.eyebrow);
        setText(heroEl.querySelector('.about-hero__title'), loc.title);
        setText(heroEl.querySelector('.about-hero__subtitle'), loc.subtitle);
        if (sec.imageUrl) {
          updatePictureAndImg(heroEl.querySelector('.about-hero__bg'), sec.imageUrl, null, loc.imageAlt, sec.focalPoint, sec.objectFit, mediaStyles);
        }
      } else if (key === 'about_founder_story' && founderEl) {
        var contentCol = founderEl.querySelector('.founder-story__content');
        if (contentCol) {
          setText(contentCol.querySelector('.eyebrow'), loc.eyebrow);
          setText(contentCol.querySelector('.section-title'), loc.title);
          setText(contentCol.querySelector('.founder-story__pullquote'), loc.leadQuote);
          if (loc.bodyHtml) {
            var sig = contentCol.querySelector('.founder-story__signature');
            var pNodes = Array.from(contentCol.children).filter(function (c) {
              return c.tagName === 'P' && !c.classList.contains('founder-story__signature');
            });
            pNodes.forEach(function (p) { p.remove(); });
            var wrap = contentCol.querySelector('.cms-founder-body');
            if (!wrap) {
              wrap = document.createElement('div');
              wrap.className = 'cms-founder-body';
              contentCol.insertBefore(wrap, sig || null);
            }
            renderSanitizedRichHtml(wrap, loc.bodyHtml);
          }
          if (loc.signature) {
            setText(contentCol.querySelector('.founder-story__signature'), loc.signature);
          }
        }
        if (sec.imageUrl) {
          var firstSlide = founderEl.querySelector('.founder-slider__slide');
          if (firstSlide) {
            firstSlide.setAttribute('src', resolveAssetUrl(sec.imageUrl));
            if (loc.imageAlt) firstSlide.setAttribute('alt', loc.imageAlt);
            applyMediaStyling(firstSlide, mediaStyles, sec.focalPoint, sec.objectFit);
          }
        }
      } else if (key === 'about_journey' && journeyEl) {
        setText(journeyEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(journeyEl.querySelector('.section-title'), loc.title);
      } else if (key === 'about_philosophy' && philosophyEl) {
        setText(philosophyEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(philosophyEl.querySelector('.section-title'), loc.title);
        setText(philosophyEl.querySelector('.section-lead'), loc.lead);
      } else if (key === 'about_services_preview' && servicesEl) {
        setText(servicesEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(servicesEl.querySelector('.section-title'), loc.title);
      } else if (key === 'about_faq' && faqEl) {
        setText(faqEl.querySelector('.eyebrow'), loc.eyebrow);
        setText(faqEl.querySelector('.section-title'), loc.title);
      } else if (key === 'about_cta' && ctaEl) {
        setText(ctaEl.querySelector('.cta-banner__title'), loc.title);
        setText(ctaEl.querySelector('.cta-banner__lead'), loc.subtitle);
        var ctaBtn = ctaEl.querySelector('.cta-banner__buttons a.btn-brass');
        if (ctaBtn) {
          setText(ctaBtn, loc.ctaText);
          if (loc.ctaUrl) ctaBtn.setAttribute('href', safeUrl(loc.ctaUrl, 'consultation.html'));
        }
      } else if (!sec.isCore) {
        keyToNodes[key] = [buildCustomSectionElement(sec, mediaStyles)];
      }
    });

    if (collections.journey_milestones) hydrateJourneyMilestones(collections.journey_milestones);
    if (collections.philosophy_pillars) hydratePhilosophyPillars(collections.philosophy_pillars, mediaStyles);
    if (collections.services) hydrateAboutServicesCarousel(collections.services, mediaStyles);
    if (collections.faqs) hydrateFaqAccordion(collections.faqs);

    var order = (payload.page && Array.isArray(payload.page.sectionOrder) && payload.page.sectionOrder.length)
      ? payload.page.sectionOrder
      : sections.map(function (s) { return s.sectionKey; });

    order.forEach(function (key) {
      var nodes = keyToNodes[key];
      if (!nodes) return;
      var isHidden = Boolean(hiddenSet[key]);
      nodes.forEach(function (n) {
        n.hidden = isHidden;
        main.appendChild(n);
      });
    });

    sections.forEach(function (sec) {
      if (!sec.isCore && order.indexOf(sec.sectionKey) === -1 && keyToNodes[sec.sectionKey]) {
        var isHidden = Boolean(hiddenSet[sec.sectionKey]);
        keyToNodes[sec.sectionKey].forEach(function (n) {
          n.hidden = isHidden;
          main.appendChild(n);
        });
      }
    });
  }

  function hydrateServicePage(payload) {
    var main = document.getElementById('main');
    if (!main) return;
    var sections = payload.sections || [];
    var collections = payload.collections || {};
    var mediaStyles = payload.mediaStyles || {};
    var hiddenSet = {};
    ((payload.page && payload.page.hiddenSections) || []).forEach(function (k) { hiddenSet[k] = true; });

    var heroEl = main.querySelector('section.hero');
    var flexWrap = main.querySelector('.flex.flex-col.w-full') || main;
    var overviewEl = document.getElementById('overview');
    var tiersEl = document.getElementById('services');
    var ctaEl = document.getElementById('consultation');
    var exclEl = null;
    if (tiersEl && tiersEl.nextElementSibling && tiersEl.nextElementSibling !== ctaEl) {
      exclEl = tiersEl.nextElementSibling;
    }

    var keyToNodes = {
      service_hero: heroEl ? [heroEl] : [],
      service_overview: overviewEl ? [overviewEl] : [],
      service_tiers_list: tiersEl ? [tiersEl] : [],
      service_exclusions: exclEl ? [exclEl] : [],
      service_cta: ctaEl ? [ctaEl] : []
    };

    sections.forEach(function (sec) {
      var loc = sec.localized || {};
      var key = sec.sectionKey;

      if (key === 'service_hero' && heroEl) {
        setText(heroEl.querySelector('h1'), loc.title);
        setText(heroEl.querySelector('.hero__sub'), loc.subtitle);
        var heroActs = heroEl.querySelectorAll('.hero__actions a');
        if (heroActs[0]) {
          if (loc.primaryCtaUrl) heroActs[0].setAttribute('href', safeUrl(loc.primaryCtaUrl, '#services'));
          if (loc.primaryCtaText && heroActs[0].firstChild && heroActs[0].firstChild.nodeType === 3) {
            heroActs[0].firstChild.textContent = loc.primaryCtaText + ' ';
          }
        }
        if (heroActs[1]) {
          if (loc.secondaryCtaUrl) heroActs[1].setAttribute('href', safeUrl(loc.secondaryCtaUrl, 'consultation.html'));
          setText(heroActs[1], loc.secondaryCtaText);
        }
        updatePictureAndImg(
          heroEl.querySelector('.hero__bg'),
          loc.imageUrl || sec.imageUrl,
          loc.mobileImageUrl || sec.mobileImageUrl,
          loc.imageAlt,
          sec.focalPoint,
          sec.objectFit,
          mediaStyles
        );
      } else if (key === 'service_overview' && overviewEl) {
        setText(overviewEl.querySelector('h2'), loc.title);
        setText(overviewEl.querySelector('p'), loc.description || loc.lead);
      } else if (key === 'service_exclusions' && exclEl) {
        setText(exclEl.querySelector('.font-label-md'), loc.eyebrow);
        setText(exclEl.querySelector('h2'), loc.title);
        setText(exclEl.querySelector('p'), loc.lead || loc.description);
      } else if (key === 'service_cta' && ctaEl) {
        setText(ctaEl.querySelector('.font-label-md'), loc.eyebrow);
        setText(ctaEl.querySelector('h2'), loc.title);
        setText(ctaEl.querySelector('p'), loc.subtitle || loc.lead);
        var cBtn = ctaEl.querySelector('a');
        if (cBtn) {
          if (loc.ctaUrl) cBtn.setAttribute('href', safeUrl(loc.ctaUrl, 'mailto:klaproosinterieur@gmail.com'));
          var cSpan = cBtn.querySelector('span:first-child') || cBtn;
          setText(cSpan, loc.ctaText);
        }
      } else if (!sec.isCore) {
        keyToNodes[key] = [buildCustomSectionElement(sec, mediaStyles)];
      }
    });

    if (collections.services) hydrateServiceTiersList(collections.services, mediaStyles);
    if (collections.exclusions && exclEl) hydrateExclusionsList(exclEl, collections.exclusions);

    var order = (payload.page && Array.isArray(payload.page.sectionOrder) && payload.page.sectionOrder.length)
      ? payload.page.sectionOrder
      : sections.map(function (s) { return s.sectionKey; });

    order.forEach(function (key) {
      var nodes = keyToNodes[key];
      if (!nodes) return;
      var isHidden = Boolean(hiddenSet[key]);
      nodes.forEach(function (n) {
        n.hidden = isHidden;
        if (key === 'service_hero') main.insertBefore(n, flexWrap !== main ? flexWrap : n);
        else flexWrap.appendChild(n);
      });
    });

    sections.forEach(function (sec) {
      if (!sec.isCore && order.indexOf(sec.sectionKey) === -1 && keyToNodes[sec.sectionKey]) {
        var isHidden = Boolean(hiddenSet[sec.sectionKey]);
        keyToNodes[sec.sectionKey].forEach(function (n) {
          n.hidden = isHidden;
          flexWrap.appendChild(n);
        });
      }
    });
  }

  function hydrateConsultationPage(payload) {
    var main = document.getElementById('main');
    if (!main) return;
    var sections = payload.sections || [];
    var mediaStyles = payload.mediaStyles || {};
    var hiddenSet = {};
    ((payload.page && payload.page.hiddenSections) || []).forEach(function (k) { hiddenSet[k] = true; });

    var consSection = main.querySelector('.consultation-section');
    sections.forEach(function (sec) {
      var loc = sec.localized || {};
      if (sec.sectionKey === 'consultation_main' && consSection) {
        consSection.hidden = Boolean(hiddenSet.consultation_main);
        setText(consSection.querySelector('.consultation-header .eyebrow'), loc.eyebrow);
        setText(consSection.querySelector('.consultation-header .consultation-title'), loc.title);
        setText(consSection.querySelector('.consultation-header .consultation-lead'), loc.lead);
      } else if (!sec.isCore) {
        var customEl = buildCustomSectionElement(sec, mediaStyles);
        customEl.hidden = Boolean(hiddenSet[sec.sectionKey]);
        main.appendChild(customEl);
      }
    });
  }

  /* ------------------------------------------------------------------------
     NEWSLETTER BACKEND WIRING (#newsForm -> POST /api/newsletter)
     ------------------------------------------------------------------------ */
  function bindNewsletterForm(lang) {
    var form = document.getElementById('newsForm');
    if (!form || form.dataset.cmsNewsletterBound === '1') return;
    form.dataset.cmsNewsletterBound = '1';

    var emailInput = form.querySelector('input[type="email"]');
    var submitBtn = form.querySelector('button[type="submit"]');
    var statusEl = form.querySelector('[data-newsletter-status]');
    if (!statusEl) {
      statusEl = document.createElement('p');
      statusEl.setAttribute('role', 'status');
      statusEl.setAttribute('aria-live', 'polite');
      statusEl.className = 'newsletter-status';
      statusEl.style.cssText = 'margin:8px 0 0;font-size:13px;min-height:18px;';
      form.appendChild(statusEl);
    }

    var copy = lang === 'fa'
      ? {
          invalid: 'لطفاً یک نشانی ایمیل معتبر وارد کنید.',
          sending: 'در حال ثبت…',
          ok: 'سپاسگزاریم — ایمیل شما در خبرنامه ثبت شد.',
          fail: 'ثبت ایمیل با خطا روبرو شد. لطفاً دوباره تلاش کنید.'
        }
      : lang === 'en'
        ? {
            invalid: 'Please enter a valid email address.',
            sending: 'Subscribing…',
            ok: 'Thank you — your email has been subscribed.',
            fail: 'Unable to subscribe right now. Please try again.'
          }
        : {
            invalid: 'Vul alstublieft een geldig e-mailadres in.',
            sending: 'Bezig met aanmelden…',
            ok: 'Bedankt voor uw aanmelding voor de nieuwsbrief!',
            fail: 'Aanmelden is mislukt. Probeer het opnieuw.'
          };

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (!emailInput) return;
      var email = (emailInput.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        emailInput.style.borderColor = '#C6A56A';
        statusEl.textContent = copy.invalid;
        statusEl.style.color = '#9E3E35';
        emailInput.focus();
        return;
      }

      var origLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = copy.sending;
      }
      statusEl.textContent = '';

      try {
        var resp = await fetch('/api/newsletter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email, language: lang })
        });
        var data = await resp.json().catch(function () { return {}; });
        if (!resp.ok || !data.success) {
          throw new Error(data.error || copy.fail);
        }
        emailInput.value = '';
        emailInput.style.borderColor = '';
        emailInput.placeholder = copy.ok;
        statusEl.textContent = copy.ok;
        statusEl.style.color = '#3C5A40';
      } catch (err) {
        statusEl.textContent = (err && err.message) || copy.fail;
        statusEl.style.color = '#9E3E35';
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        }
      }
    }, true);
  }

  /* ------------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------------ */
  async function bootCmsRuntime() {
    var lang = detectLang();
    var pageKey = detectPageKey();
    var previewMode = isPreviewRequested();

    bindNewsletterForm(lang);

    var url = previewMode
      ? '/api/admin/site-cms/preview?page=' + encodeURIComponent(pageKey) + '&lang=' + encodeURIComponent(lang)
      : '/api/cms/site?page=' + encodeURIComponent(pageKey) + '&lang=' + encodeURIComponent(lang);

    try {
      var resp = await fetch(url, { credentials: 'same-origin' });
      if (!resp.ok && previewMode) {
        resp = await fetch('/api/cms/site?page=' + encodeURIComponent(pageKey) + '&lang=' + encodeURIComponent(lang));
      }
      if (!resp.ok) return;
      var payload = await resp.json();
      if (!payload || !payload.success) return;

      global.__kpCmsPayload = payload;

      hydrateSeo(payload.page, lang);
      hydrateGlobals(payload.globals, lang, payload.mediaStyles);

      if (pageKey === 'home') hydrateHomePage(payload, lang);
      else if (pageKey === 'about') hydrateAboutPage(payload);
      else if (pageKey === 'service') hydrateServicePage(payload);
      else if (pageKey === 'consultation') hydrateConsultationPage(payload);

      applyAllMediaStyles(payload.mediaStyles);

      if (previewMode) {
        showPreviewBanner(payload.mode, lang);
      }
    } catch (_) {
      // Progressive enhancement: static HTML fallback remains intact
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootCmsRuntime);
  } else {
    bootCmsRuntime();
  }
})(window);
