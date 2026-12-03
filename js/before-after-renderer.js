/* ==========================================================================
   KLAPROOS INTERIEUR — Shared Interactive Before & After Renderer
   Used identically by the public website (nl/en/fa) and the CMS visual editor.
   ========================================================================== */
(function (global) {
  'use strict';

  if (!global.kpFetchPublicCms) {
    var cacheByLang = {};
    global.kpFetchPublicCms = function (lang, forceFresh) {
      var cleanLang = (lang === 'en' || lang === 'fa' || lang === 'nl') ? lang : 'nl';
      if (!forceFresh && cacheByLang[cleanLang]) {
        return cacheByLang[cleanLang];
      }
      var p = fetch('/api/cms/public?lang=' + encodeURIComponent(cleanLang) + '&_t=' + Date.now(), {
        cache: 'no-store'
      })
        .then(function (resp) {
          if (!resp.ok) throw new Error('CMS fetch failed');
          return resp.json();
        })
        .then(function (json) {
          if (!json || !json.success) throw new Error('Invalid CMS payload');
          return json;
        });
      cacheByLang[cleanLang] = p;
      return p;
    };
  }

  function detectLangFromPage() {
    var path = (global.location && global.location.pathname) || '';
    var htmlLang = (document.documentElement.lang || '').toLowerCase();
    if (path.indexOf('/fa/') !== -1 || htmlLang.indexOf('fa') === 0) return 'fa';
    if (path.indexOf('/en/') !== -1 || htmlLang.indexOf('en') === 0) return 'en';
    return 'nl';
  }

  function detectPathPrefix() {
    var path = (global.location && global.location.pathname) || '';
    if (path.indexOf('/admin') === 0) return '/';
    if (path.indexOf('/fa/') !== -1 || path.indexOf('/en/') !== -1 || path.indexOf('/nl/') !== -1) {
      return '../';
    }
    return '';
  }

  function resolveUrl(url, pathPrefix) {
    if (!url) return '';
    if (url.charAt(0) === '/' || /^https?:\/\//i.test(url)) return url;
    return (pathPrefix || '') + url;
  }

  function formatCounter(num, lang) {
    var n = Number(num) || 0;
    var str = (n < 10 ? '0' : '') + n;
    if (lang !== 'fa') return str;
    var faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return str.replace(/\d/g, function (d) { return faDigits[Number(d)]; });
  }

  var DEFAULT_CTA_BY_LANG = {
    nl: {
      text: 'Vraag een Consultatie aan',
      subtext: 'Persoonlijk advies voor een vergelijkbare transformatie',
      url: 'consultation.html'
    },
    en: {
      text: 'Request a Consultation',
      subtext: 'Personal interior advice for a similar transformation',
      url: 'consultation.html'
    },
    fa: {
      text: 'درخواست مشاوره اختصاصی',
      subtext: 'مشاوره تخصصی برای طراحی مشابه فضای شما',
      url: 'consultation.html'
    }
  };

  function resolveProjectCta(p, lang) {
    var def = DEFAULT_CTA_BY_LANG[lang] || DEFAULT_CTA_BY_LANG.nl;
    var customText = p && typeof p.ctaText === 'string' ? p.ctaText.trim() : '';
    var customSub = p && typeof p.ctaSubtext === 'string' ? p.ctaSubtext.trim() : '';
    var customUrl = p && typeof p.ctaUrl === 'string' ? p.ctaUrl.trim() : '';
    return {
      text: customText || def.text,
      subtext: customSub || (customText ? '' : def.subtext),
      url: customUrl || def.url
    };
  }

  var DEFAULT_CTA_BY_LANG = {
    nl: {
      text: 'Vraag een Consultatie aan',
      subtext: 'Persoonlijk advies voor een vergelijkbare transformatie',
      url: 'consultation.html'
    },
    en: {
      text: 'Request a Consultation',
      subtext: 'Personal interior advice for a similar transformation',
      url: 'consultation.html'
    },
    fa: {
      text: 'درخواست مشاوره اختصاصی',
      subtext: 'مشاوره تخصصی برای طراحی مشابه فضای شما',
      url: 'consultation.html'
    }
  };

  function resolveProjectCta(p, lang) {
    var def = DEFAULT_CTA_BY_LANG[lang] || DEFAULT_CTA_BY_LANG.nl;
    var customText = p && typeof p.ctaText === 'string' ? p.ctaText.trim() : '';
    var customSub = p && typeof p.ctaSubtext === 'string' ? p.ctaSubtext.trim() : '';
    var customUrl = p && typeof p.ctaUrl === 'string' ? p.ctaUrl.trim() : '';
    return {
      text: customText || def.text,
      subtext: customSub || (customText ? '' : def.subtext),
      url: customUrl || def.url
    };
  }

  function createSvgArrow(d) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
    return svg;
  }

  function KlaproosBeforeAfter(options) {
    this.opts = Object.assign({
      sectionEl: null,
      carouselSectionEl: null,
      lang: detectLangFromPage(),
      pathPrefix: detectPathPrefix(),
      cmsMode: false,
      onEdit: null,
      onSelectProject: null
    }, options || {});

    this.section = this.opts.sectionEl || document.getElementById('projects');
    this.carouselSection = this.opts.carouselSectionEl || document.getElementById('projects-carousel');
    if (!this.section) return;

    this.scope = this.section.parentElement || document;
    this.stage = this.section.querySelector('.ba-stage') || document.getElementById('baStage');
    if (!this.stage) return;

    this.divider = this.section.querySelector('.ba-divider') || document.getElementById('baDivider');
    this.imgBefore = this.section.querySelector('.ba-layer--before .ba-img') || document.getElementById('baImgBefore');
    this.imgAfter = this.section.querySelector('.ba-layer--after .ba-img') || document.getElementById('baImgAfter');
    this.badgeBefore = this.section.querySelector('.ba-badge--before');
    this.badgeAfter = this.section.querySelector('.ba-badge--after');
    this.hint = this.section.querySelector('.ba-hint') || document.getElementById('baHint');
    this.eyebrowEl = this.section.querySelector('.ba-header__intro .eyebrow');
    this.titleEl = this.section.querySelector('.ba-header__intro .section-title');
    this.leadEl = this.section.querySelector('.ba-header__intro .section-lead');
    this.currEl = this.section.querySelector('.ba-counter__curr') || document.getElementById('baCounterCurr');
    this.totalEl = this.section.querySelector('.ba-counter__total') || document.getElementById('baCounterTotal');
    this.prevBtn = this.section.querySelector('.ba-nav-btn--prev') || document.getElementById('baPrevBtn');
    this.nextBtn = this.section.querySelector('.ba-nav-btn--next') || document.getElementById('baNextBtn');

    var carouselScope = this.carouselSection || this.scope;
    this.track = carouselScope.querySelector('.ba-thumbs-track') || document.getElementById('baThumbsTrack');
    this.carouselPrevBtn = carouselScope.querySelector('.ba-carousel-btn--prev') || document.getElementById('baCarouselPrev');
    this.carouselNextBtn = carouselScope.querySelector('.ba-carousel-btn--next') || document.getElementById('baCarouselNext');
    this.editorialEl = carouselScope.querySelector('.ba-editorial') || document.getElementById('baEditorial');
    this.catEl = carouselScope.querySelector('.ba-editorial__cat') || document.getElementById('baCat');
    this.editorialTitleEl = carouselScope.querySelector('.ba-editorial__title') || document.getElementById('baTitle');
    this.metaEl = carouselScope.querySelector('.ba-editorial__meta') || document.getElementById('baMeta');
    this.descEl = carouselScope.querySelector('.ba-editorial__desc') || document.getElementById('baDesc');

    this.lang = this.opts.lang;
    this.isRTL = this.lang === 'fa' || (!this.opts.cmsMode && (document.documentElement.dir === 'rtl' || document.documentElement.lang === 'fa'));
    this.currentIdx = 0;
    this.currentPos = 50;
    this.isDragging = false;
    this.hasInteracted = false;
    this.chrome = null;
    this.projects = [];
    this.thumbs = [];
    this.switchTimer1 = null;
    this.switchTimer2 = null;

    this.readInitialDomProjects();
    this.bindControls();
    this.switchProject(0, { immediate: true });
    this.setPosition(50, { silent: true });
    this.setupResizeHandling();
  }

  KlaproosBeforeAfter.prototype.readInitialDomProjects = function () {
    var self = this;
    if (!this.track) return;
    var domThumbs = Array.from(this.track.querySelectorAll('.ba-thumb'));
    this.thumbs = domThumbs;
    this.projects = domThumbs.map(function (thumb, idx) {
      return {
        id: String(idx + 1).padStart(2, '0'),
        projectNumber: idx + 1,
        before: thumb.getAttribute('data-before') || '',
        after: thumb.getAttribute('data-after') || '',
        thumb: '',
        cat: thumb.getAttribute('data-cat') || '',
        title: thumb.getAttribute('data-title') || '',
        meta: thumb.getAttribute('data-meta') || '',
        desc: thumb.getAttribute('data-desc') || '',
        altBefore: thumb.getAttribute('data-alt-before') || 'Before renovation',
        altAfter: thumb.getAttribute('data-alt-after') || 'After renovation',
        aboveText: '',
        belowText: '',
        beforeLabel: '',
        afterLabel: '',
        ctaText: '',
        ctaSubtext: '',
        ctaUrl: '',
        isVisible: true
      };
    });
    if (this.totalEl && this.projects.length) {
      this.totalEl.textContent = formatCounter(this.projects.length, this.lang);
    }
    this.bindThumbClicks();
  };

  KlaproosBeforeAfter.prototype.setPosition = function (pct, opts) {
    pct = Math.max(0, Math.min(100, pct));
    this.currentPos = pct;
    this.stage.style.setProperty('--ba-pos', pct + '%');
    if (this.divider) {
      this.divider.setAttribute('aria-valuenow', Math.round(pct));
    }
    if (!opts?.silent && !this.hasInteracted && this.hint) {
      this.hasInteracted = true;
      this.hint.classList.add('is-hidden');
    }
  };

  KlaproosBeforeAfter.prototype.getPointerPercentage = function (e) {
    var rect = this.stage.getBoundingClientRect();
    var x = e.clientX - rect.left;
    var pct = rect.width ? (x / rect.width) * 100 : 50;
    if (this.isRTL) pct = 100 - pct;
    return pct;
  };

  KlaproosBeforeAfter.prototype.bindControls = function () {
    var self = this;

    this.stage.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.cms-edit-pin')) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      self.isDragging = true;
      if (self.divider) self.divider.classList.add('is-dragging');
      try { self.stage.setPointerCapture(e.pointerId); } catch (_) {}
      self.setPosition(self.getPointerPercentage(e));
    });

    this.stage.addEventListener('pointermove', function (e) {
      if (!self.isDragging) return;
      self.setPosition(self.getPointerPercentage(e));
    });

    function onPointerUp(e) {
      if (!self.isDragging) return;
      self.isDragging = false;
      if (self.divider) self.divider.classList.remove('is-dragging');
      try { self.stage.releasePointerCapture(e.pointerId); } catch (_) {}
    }

    this.stage.addEventListener('pointerup', onPointerUp);
    this.stage.addEventListener('pointercancel', onPointerUp);

    if (this.divider) {
      this.divider.addEventListener('keydown', function (e) {
        var step = e.shiftKey ? 10 : 3;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          self.setPosition(self.isRTL ? self.currentPos + step : self.currentPos - step);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          self.setPosition(self.isRTL ? self.currentPos - step : self.currentPos + step);
        } else if (e.key === 'Home') {
          e.preventDefault();
          self.setPosition(0);
        } else if (e.key === 'End') {
          e.preventDefault();
          self.setPosition(100);
        }
      });
    }

    function moveLeft() {
      self.switchProject(self.isRTL ? self.currentIdx + 1 : self.currentIdx - 1);
    }
    function moveRight() {
      self.switchProject(self.isRTL ? self.currentIdx - 1 : self.currentIdx + 1);
    }

    if (this.prevBtn) {
      this.prevBtn.addEventListener('click', function (e) {
        e.preventDefault();
        moveLeft();
      });
    }
    if (this.nextBtn) {
      this.nextBtn.addEventListener('click', function (e) {
        e.preventDefault();
        moveRight();
      });
    }
    if (this.carouselPrevBtn) {
      this.carouselPrevBtn.addEventListener('click', function (e) {
        e.preventDefault();
        moveLeft();
      });
    }
    if (this.carouselNextBtn) {
      this.carouselNextBtn.addEventListener('click', function (e) {
        e.preventDefault();
        moveRight();
      });
    }
  };

  KlaproosBeforeAfter.prototype.bindThumbClicks = function () {
    var self = this;
    this.thumbs.forEach(function (thumb, i) {
      thumb.addEventListener('click', function (e) {
        if (e.target.closest('.cms-edit-pin')) return;
        e.preventDefault();
        self.switchProject(i);
      });
    });
  };

  KlaproosBeforeAfter.prototype.scrollToActiveThumb = function (index) {
    if (!this.thumbs[index] || !this.track) return;
    var targetThumb = this.thumbs[index];
    var trackRect = this.track.getBoundingClientRect();
    var thumbRect = targetThumb.getBoundingClientRect();
    var scrollLeft = this.track.scrollLeft + (thumbRect.left - trackRect.left) - (trackRect.width / 2) + (thumbRect.width / 2);
    this.track.scrollTo({ left: scrollLeft, behavior: 'smooth' });
  };

  KlaproosBeforeAfter.prototype.ensureOptionalDomNodes = function () {
    if (!this.stageWrap) {
      this.stageWrap = this.section.querySelector('.ba-stage-wrap');
    }
    if (this.stageWrap && !this.aboveCaptionEl) {
      this.aboveCaptionEl = this.stageWrap.querySelector('.ba-caption-above');
      if (!this.aboveCaptionEl) {
        this.aboveCaptionEl = document.createElement('p');
        this.aboveCaptionEl.className = 'ba-caption-above';
        this.aboveCaptionEl.hidden = true;
        this.stageWrap.insertBefore(this.aboveCaptionEl, this.stage);
      }
    }
    if (this.stageWrap && !this.belowCaptionEl) {
      this.belowCaptionEl = this.stageWrap.querySelector('.ba-caption-below');
      if (!this.belowCaptionEl) {
        this.belowCaptionEl = document.createElement('p');
        this.belowCaptionEl.className = 'ba-caption-below';
        this.belowCaptionEl.hidden = true;
        this.stageWrap.appendChild(this.belowCaptionEl);
      }
    }
    if (this.editorialEl && !this.ctaWrapEl) {
      var narrative = this.editorialEl.querySelector('.ba-editorial__narrative');
      if (narrative) {
        this.ctaWrapEl = narrative.querySelector('.ba-editorial__cta-wrap');
        if (!this.ctaWrapEl) {
          this.ctaWrapEl = document.createElement('div');
          this.ctaWrapEl.className = 'ba-editorial__cta-wrap';
          this.ctaWrapEl.hidden = true;

          this.ctaLinkEl = document.createElement('a');
          this.ctaLinkEl.className = 'ba-editorial__cta';
          this.ctaLinkEl.href = 'consultation.html';

          this.ctaSubEl = document.createElement('span');
          this.ctaSubEl.className = 'ba-editorial__cta-sub';

          this.ctaWrapEl.appendChild(this.ctaLinkEl);
          this.ctaWrapEl.appendChild(this.ctaSubEl);
          narrative.appendChild(this.ctaWrapEl);
        } else {
          this.ctaLinkEl = this.ctaWrapEl.querySelector('.ba-editorial__cta');
          this.ctaSubEl = this.ctaWrapEl.querySelector('.ba-editorial__cta-sub');
        }
      }
    }
  };

  function setCtaButtonContent(anchorEl, text) {
    if (!anchorEl) return;
    var labelEl = anchorEl.querySelector('.ba-editorial__cta-label');
    var iconEl = anchorEl.querySelector('.ba-editorial__cta-icon');
    if (!labelEl || !iconEl) {
      while (anchorEl.firstChild) anchorEl.removeChild(anchorEl.firstChild);
      labelEl = document.createElement('span');
      labelEl.className = 'ba-editorial__cta-label';

      iconEl = document.createElement('span');
      iconEl.className = 'ba-editorial__cta-icon';
      iconEl.setAttribute('aria-hidden', 'true');

      var svgNS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');

      var line = document.createElementNS(svgNS, 'path');
      line.setAttribute('d', 'M5 12h14');
      var head = document.createElementNS(svgNS, 'path');
      head.setAttribute('d', 'M13 6l6 6-6 6');
      svg.appendChild(line);
      svg.appendChild(head);
      iconEl.appendChild(svg);

      anchorEl.appendChild(labelEl);
      anchorEl.appendChild(iconEl);
    }
    labelEl.textContent = text || '';
  }

  KlaproosBeforeAfter.prototype.applyProjectToView = function (p, index) {
    this.ensureOptionalDomNodes();
    var prefix = this.opts.pathPrefix;
    var beforeSrc = resolveUrl(p.before, prefix);
    var afterSrc = resolveUrl(p.after, prefix);

    if (this.imgBefore) {
      this.imgBefore.src = beforeSrc;
      this.imgBefore.alt = p.altBefore || 'Before renovation';
    }
    if (this.imgAfter) {
      this.imgAfter.src = afterSrc;
      this.imgAfter.alt = p.altAfter || 'After renovation';
    }
    if (this.badgeBefore) {
      this.badgeBefore.textContent = p.beforeLabel || (this.chrome && this.chrome.beforeBadge) || this.badgeBefore.textContent;
    }
    if (this.badgeAfter) {
      this.badgeAfter.textContent = p.afterLabel || (this.chrome && this.chrome.afterBadge) || this.badgeAfter.textContent;
    }
    if (this.aboveCaptionEl) {
      if (p.aboveText) {
        this.aboveCaptionEl.textContent = p.aboveText;
        this.aboveCaptionEl.hidden = false;
      } else {
        this.aboveCaptionEl.textContent = '';
        this.aboveCaptionEl.hidden = true;
      }
    }
    if (this.belowCaptionEl) {
      if (p.belowText) {
        this.belowCaptionEl.textContent = p.belowText;
        this.belowCaptionEl.hidden = false;
      } else {
        this.belowCaptionEl.textContent = '';
        this.belowCaptionEl.hidden = true;
      }
    }
    if (this.catEl) this.catEl.textContent = p.cat || '';
    if (this.editorialTitleEl) this.editorialTitleEl.textContent = p.title || '';
    if (this.metaEl) this.metaEl.textContent = p.meta || '';
    if (this.descEl) this.descEl.textContent = p.desc || '';

    if (this.ctaWrapEl && this.ctaLinkEl) {
      var cta = resolveProjectCta(p, this.lang);
      setCtaButtonContent(this.ctaLinkEl, cta.text);
      this.ctaLinkEl.href = resolveUrl(cta.url, prefix);
      this.ctaLinkEl.setAttribute('aria-label', cta.text);
      if (this.ctaSubEl) {
        this.ctaSubEl.textContent = cta.subtext || '';
        this.ctaSubEl.hidden = !cta.subtext;
      }
      this.ctaWrapEl.hidden = false;
    }

    if (this.currEl) {
      this.currEl.textContent = formatCounter(p.projectNumber || (index + 1), this.lang);
    }

    this.thumbs.forEach(function (t, i) {
      var active = i === index;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (typeof this.opts.onSelectProject === 'function') {
      this.opts.onSelectProject(p, index);
    }
  };

  KlaproosBeforeAfter.prototype.switchProject = function (idx, opts) {
    if (!this.projects.length) return;
    var total = this.projects.length;
    this.currentIdx = ((idx % total) + total) % total;
    var p = this.projects[this.currentIdx];
    var self = this;

    clearTimeout(this.switchTimer1);
    clearTimeout(this.switchTimer2);

    this.setPosition(50, { silent: true });

    if (opts && opts.immediate) {
      this.applyProjectToView(p, this.currentIdx);
      return;
    }

    if (this.editorialEl) this.editorialEl.classList.add('is-updating');

    var tempBefore = new Image();
    var tempAfter = new Image();
    tempBefore.src = resolveUrl(p.before, this.opts.pathPrefix);
    tempAfter.src = resolveUrl(p.after, this.opts.pathPrefix);

    this.switchTimer1 = setTimeout(function () {
      self.applyProjectToView(p, self.currentIdx);
      self.scrollToActiveThumb(self.currentIdx);

      self.switchTimer2 = setTimeout(function () {
        if (self.editorialEl) self.editorialEl.classList.remove('is-updating');
      }, 50);
    }, 150);
  };

  KlaproosBeforeAfter.prototype.adjustEditorialHeight = function () {
    if (!this.editorialEl || !this.projects.length) return;
    var currentWidth = this.editorialEl.getBoundingClientRect().width;
    if (!currentWidth) return;

    var clone = this.editorialEl.cloneNode(true);
    clone.style.position = 'absolute';
    clone.style.visibility = 'hidden';
    clone.style.height = 'auto';
    clone.style.minHeight = '0px';
    clone.style.maxHeight = 'none';
    clone.style.width = currentWidth + 'px';
    clone.style.pointerEvents = 'none';
    clone.style.zIndex = '-9999';
    document.body.appendChild(clone);

    var cloneCat = clone.querySelector('.ba-editorial__cat');
    var cloneTitle = clone.querySelector('.ba-editorial__title');
    var cloneMeta = clone.querySelector('.ba-editorial__meta');
    var cloneDesc = clone.querySelector('.ba-editorial__desc');
    var cloneCta = clone.querySelector('.ba-editorial__cta-wrap');
    var cloneCtaLink = clone.querySelector('.ba-editorial__cta');
    var cloneCtaSub = clone.querySelector('.ba-editorial__cta-sub');
    var maxHeight = 0;

    var self = this;
    this.projects.forEach(function (p) {
      if (cloneCat) cloneCat.textContent = p.cat || '';
      if (cloneTitle) cloneTitle.textContent = p.title || '';
      if (cloneMeta) cloneMeta.textContent = p.meta || '';
      if (cloneDesc) cloneDesc.textContent = p.desc || '';
      if (cloneCta) {
        var cta = resolveProjectCta(p, self.lang);
        setCtaButtonContent(cloneCtaLink, cta.text);
        if (cloneCtaSub) {
          cloneCtaSub.textContent = cta.subtext || '';
          cloneCtaSub.hidden = !cta.subtext;
        }
        cloneCta.hidden = false;
      }
      var h = clone.offsetHeight;
      if (h > maxHeight) maxHeight = h;
    });

    document.body.removeChild(clone);

    if (maxHeight > 0) {
      this.editorialEl.style.minHeight = Math.ceil(maxHeight) + 'px';
    }
  };

  KlaproosBeforeAfter.prototype.setupResizeHandling = function () {
    var self = this;
    var debounceTimer = null;
    function schedule() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        self.adjustEditorialHeight();
      }, 100);
    }
    this.adjustEditorialHeight();
    global.addEventListener('resize', schedule);
    if (global.ResizeObserver && this.editorialEl) {
      var ro = new ResizeObserver(schedule);
      ro.observe(this.editorialEl.parentElement || this.section);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { self.adjustEditorialHeight(); }).catch(function () {});
    }
    global.addEventListener('load', function () { self.adjustEditorialHeight(); }, { once: true });
  };

  /**
   * Apply dynamic CMS payload (chrome + projects) to live DOM & thumbs carousel.
   */
  KlaproosBeforeAfter.prototype.applyCmsData = function (baPayload, options) {
    if (!baPayload) return;
    var opts = options || {};
    var prevSelectedId = opts.activeProjectId || (this.projects[this.currentIdx] && this.projects[this.currentIdx].id);

    if (opts.lang) {
      this.lang = opts.lang;
      this.isRTL = opts.lang === 'fa';
      var dir = this.isRTL ? 'rtl' : 'ltr';
      this.section.setAttribute('dir', dir);
      if (this.carouselSection) this.carouselSection.setAttribute('dir', dir);
    }

    var chrome = baPayload.chrome && baPayload.chrome[this.lang]
      ? baPayload.chrome[this.lang]
      : baPayload.chrome;

    if (chrome) {
      this.chrome = chrome;
      if (this.eyebrowEl && chrome.eyebrow) this.eyebrowEl.textContent = chrome.eyebrow;
      if (this.titleEl && chrome.title) this.titleEl.textContent = chrome.title;
      if (this.leadEl && chrome.lead) this.leadEl.textContent = chrome.lead;
      if (this.hint && chrome.hint) this.hint.textContent = chrome.hint;
      if (this.prevBtn && chrome.prevLabel) this.prevBtn.setAttribute('aria-label', chrome.prevLabel);
      if (this.nextBtn && chrome.nextLabel) this.nextBtn.setAttribute('aria-label', chrome.nextLabel);
      if (this.carouselPrevBtn && chrome.prevLabel) this.carouselPrevBtn.setAttribute('aria-label', chrome.prevLabel);
      if (this.carouselNextBtn && chrome.nextLabel) this.carouselNextBtn.setAttribute('aria-label', chrome.nextLabel);
    }

    var rawProjects = Array.isArray(baPayload.projects) ? baPayload.projects : [];
    var lang = this.lang;
    var mapped = rawProjects.map(function (proj, idx) {
      var loc = proj.i18n && proj.i18n[lang] ? proj.i18n[lang] : (proj.i18n || {});
      return {
        id: proj.id || String(idx + 1).padStart(2, '0'),
        projectNumber: proj.projectNumber || (idx + 1),
        before: proj.beforeImageUrl || '',
        after: proj.afterImageUrl || '',
        thumb: proj.thumbImageUrl || '',
        cat: loc.cat || '',
        title: loc.title || '',
        meta: loc.meta || '',
        desc: loc.desc || '',
        altBefore: loc.altBefore || '',
        altAfter: loc.altAfter || '',
        aboveText: loc.aboveText || '',
        belowText: loc.belowText || '',
        beforeLabel: loc.beforeLabel || '',
        afterLabel: loc.afterLabel || '',
        ctaText: loc.ctaText || '',
        ctaSubtext: loc.ctaSubtext || '',
        ctaUrl: loc.ctaUrl || '',
        isVisible: proj.isVisible !== false
      };
    });

    if (mapped.length > 0) {
      this.projects = mapped;
      this.rebuildThumbs();
    }

    if (this.totalEl) {
      this.totalEl.textContent = formatCounter(this.projects.length, this.lang);
    }

    var nextIdx = 0;
    if (prevSelectedId) {
      var found = this.projects.findIndex(function (p) { return p.id === prevSelectedId; });
      if (found >= 0) nextIdx = found;
    }

    this.switchProject(nextIdx, { immediate: true });
    this.adjustEditorialHeight();
  };

  KlaproosBeforeAfter.prototype.rebuildThumbs = function () {
    if (!this.track) return;
    var self = this;
    var prefix = this.opts.pathPrefix;
    this.track.textContent = '';
    this.thumbs = [];

    this.projects.forEach(function (p, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ba-thumb' + (idx === self.currentIdx ? ' is-active' : '') + (!p.isVisible ? ' is-cms-hidden' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', idx === self.currentIdx ? 'true' : 'false');
      btn.setAttribute('aria-label', 'Project ' + (p.projectNumber || (idx + 1)) + ': ' + p.title);
      btn.dataset.index = String(idx);
      btn.dataset.projectId = p.id;

      var media = document.createElement('div');
      media.className = 'ba-thumb__media';
      var img = document.createElement('img');
      img.className = 'ba-thumb__img';
      img.src = resolveUrl(p.thumb || p.after, prefix);
      img.alt = p.title || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 188;
      img.height = 250;
      media.appendChild(img);

      var info = document.createElement('div');
      info.className = 'ba-thumb__info';
      var num = document.createElement('span');
      num.className = 'ba-thumb__num';
      num.textContent = formatCounter(p.projectNumber || (idx + 1), self.lang) + (p.cat ? ' · ' + p.cat : '');
      var title = document.createElement('span');
      title.className = 'ba-thumb__title';
      title.textContent = p.title || '';
      info.appendChild(num);
      info.appendChild(title);

      btn.appendChild(media);
      btn.appendChild(info);

      if (self.opts.cmsMode && typeof self.opts.onEdit === 'function') {
        var pin = document.createElement('span');
        pin.className = 'cms-edit-pin cms-edit-pin--thumb';
        pin.title = 'Edit Project';
        pin.setAttribute('role', 'button');
        pin.setAttribute('tabindex', '0');
        pin.appendChild(createSvgArrow('M12 20h9M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z'));
        pin.addEventListener('click', function (ev) {
          ev.stopPropagation();
          ev.preventDefault();
          self.opts.onEdit('project', p, idx);
        });
        btn.appendChild(pin);
      }

      self.track.appendChild(btn);
      self.thumbs.push(btn);
    });

    this.bindThumbClicks();
  };

  KlaproosBeforeAfter.prototype.getActiveProject = function () {
    return this.projects[this.currentIdx] || null;
  };

  global.KlaproosBeforeAfter = KlaproosBeforeAfter;
})(window);
