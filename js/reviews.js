/* ==========================================================================
   KLAPROOS INTERIEUR — Public Customer Reviews Widget & Carousel (NL / EN / FA)
   ========================================================================== */
(function (global) {
  'use strict';

  var STAR_FILLED_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" fill="currentColor"/></svg>';
  var STAR_EMPTY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  var CHECK_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';

  var STRINGS = {
    nl: {
      locale: 'nl-NL',
      basedOn: function (n) { return 'Gebaseerd op ' + n + (n === 1 ? ' beoordeling' : ' beoordelingen'); },
      inlineScore: function (avg, n) { return avg.toFixed(1) + ' uit 5 · ' + n + (n === 1 ? ' beoordeling' : ' beoordelingen'); },
      starLabel: function (n) { return n + (n === 1 ? ' ster' : ' sterren'); },
      featuredBadge: 'Uitgelicht',
      verifiedLabel: 'Geverifieerde klant',
      clientFallback: 'Opdrachtgever',
      charsCount: function (n) { return n + ' / 2000 tekens'; },
      ratingHints: {
        0: 'Selecteer uw beoordeling *',
        1: '1 / 5 — Zeer ontevreden',
        2: '2 / 5 — Kan beter',
        3: '3 / 5 — Goed',
        4: '4 / 5 — Erg tevreden',
        5: '5 / 5 — Uitstekende ervaring'
      },
      challengeQuestion: function (a, b) { return 'Beveiligingsvraag: hoeveel is ' + a + ' + ' + b + '?'; },
      submitting: 'Bezig met versturen…',
      submitDefault: 'Beoordeling versturen',
      errRating: 'Selecteer alstublieft eerst een aantal sterren.',
      errText: 'Schrijf alstublieft een beoordeling van minimaal 10 tekens.',
      errName: 'Vul alstublieft uw naam in.',
      errChallenge: 'Vul alstublieft het juiste antwoord op de beveiligingsvraag in.',
      errGeneric: 'Er ging iets mis bij het versturen. Probeer het opnieuw.',
      successMsg: 'Hartelijk dank! Uw beoordeling is ontvangen en wordt na controle gepubliceerd.'
    },
    en: {
      locale: 'en-GB',
      basedOn: function (n) { return 'Based on ' + n + (n === 1 ? ' verified review' : ' verified reviews'); },
      inlineScore: function (avg, n) { return avg.toFixed(1) + ' out of 5 · ' + n + (n === 1 ? ' review' : ' reviews'); },
      starLabel: function (n) { return n + (n === 1 ? ' star' : ' stars'); },
      featuredBadge: 'Featured',
      verifiedLabel: 'Verified client',
      clientFallback: 'Client',
      charsCount: function (n) { return n + ' / 2000 characters'; },
      ratingHints: {
        0: 'Select your rating *',
        1: '1 / 5 — Needs improvement',
        2: '2 / 5 — Fair',
        3: '3 / 5 — Good',
        4: '4 / 5 — Very pleased',
        5: '5 / 5 — Exceptional experience'
      },
      challengeQuestion: function (a, b) { return 'Security check: what is ' + a + ' + ' + b + '?'; },
      submitting: 'Submitting…',
      submitDefault: 'Submit Review',
      errRating: 'Please select a star rating first.',
      errText: 'Please write a review of at least 10 characters.',
      errName: 'Please enter your name.',
      errChallenge: 'Please answer the security check question.',
      errGeneric: 'Something went wrong while submitting. Please try again.',
      successMsg: 'Thank you! Your review has been submitted and will appear once approved.'
    },
    fa: {
      locale: 'fa-IR',
      basedOn: function (n) { return 'بر اساس ' + n.toLocaleString('fa-IR') + ' نظر تأییدشده'; },
      inlineScore: function (avg, n) { return avg.toFixed(1) + ' از ۵ · ' + n.toLocaleString('fa-IR') + ' دیدگاه'; },
      starLabel: function (n) { return n.toLocaleString('fa-IR') + ' ستاره'; },
      featuredBadge: 'برگزیده',
      verifiedLabel: 'مشتری تأییدشده',
      clientFallback: 'کارفرما',
      charsCount: function (n) { return n.toLocaleString('fa-IR') + ' / ۲۰۰۰ کاراکتر'; },
      ratingHints: {
        0: 'امتیاز خود را انتخاب کنید *',
        1: '۱ از ۵ — ضعیف',
        2: '۲ از ۵ — متوسط',
        3: '۳ از ۵ — خوب',
        4: '۴ از ۵ — بسیار راضی',
        5: '۵ از ۵ — تجربه فوق‌العاده'
      },
      challengeQuestion: function (a, b) { return 'پرسش امنیتی: حاصل ' + a.toLocaleString('fa-IR') + ' + ' + b.toLocaleString('fa-IR') + ' چند است؟'; },
      submitting: 'در حال ارسال…',
      submitDefault: 'ثبت نظر',
      errRating: 'لطفاً ابتدا امتیاز ستاره‌ای خود را انتخاب کنید.',
      errText: 'لطفاً متن نظر خود را حداقل در ۱۰ کاراکتر بنویسید.',
      errName: 'لطفاً نام خود را وارد کنید.',
      errChallenge: 'لطفاً پاسخ پرسش امنیتی را وارد کنید.',
      errGeneric: 'در ثبت نظر خطایی رخ داد. لطفاً دوباره تلاش کنید.',
      successMsg: 'سپاسگزاریم! نظر شما ثبت شد و پس از بررسی منتشر خواهد شد.'
    }
  };

  function detectLang() {
    var htmlLang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    if (htmlLang.indexOf('fa') === 0 || document.documentElement.dir === 'rtl' || global.location.pathname.indexOf('/fa') === 0) return 'fa';
    if (htmlLang.indexOf('en') === 0 || global.location.pathname.indexOf('/en') === 0) return 'en';
    return 'nl';
  }

  function renderStarsHtml(rating) {
    var r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    var html = '';
    for (var i = 1; i <= 5; i++) {
      html += i <= r ? STAR_FILLED_SVG : STAR_EMPTY_SVG;
    }
    return html;
  }

  function getInitials(name) {
    var parts = String(name || 'K').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'K';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function formatDate(iso, locale) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso));
    } catch (_) {
      return String(iso).slice(0, 10);
    }
  }

  function initReviewsSection() {
    var section = document.getElementById('klaproos-reviews-section');
    if (!section) return;

    var lang = detectLang();
    var T = STRINGS[lang] || STRINGS.nl;
    var isRtl = document.documentElement.dir === 'rtl' || lang === 'fa';

    var inlineStarsEl = document.getElementById('krInlineStars');
    var inlineScoreEl = document.getElementById('krInlineScore');
    var summaryCard = document.getElementById('krSummaryCard');
    var summaryBig = document.getElementById('krSummaryBig');
    var summaryStars = document.getElementById('krSummaryStars');
    var summaryBased = document.getElementById('krSummaryBased');
    var avatarStack = document.getElementById('krAvatarStack');
    var summaryBars = document.getElementById('krSummaryBars');
    var emptyState = document.getElementById('krEmptyState');
    var carouselWrap = document.getElementById('krCarouselWrap');
    var carouselTrack = document.getElementById('krCarouselTrack');
    var prevBtn = document.getElementById('krCarouselPrev');
    var nextBtn = document.getElementById('krCarouselNext');
    var dotsEl = document.getElementById('krCarouselDots');
    var jumpBtn = document.getElementById('krJumpToFormBtn');

    var form = document.getElementById('krReviewForm');
    var ratingInput = document.getElementById('krRatingValue');
    var websiteTrap = document.getElementById('krWebsiteTrap');
    var starBtns = Array.from(document.querySelectorAll('.kr-star-btn'));
    var ratingHint = document.getElementById('krRatingHint');
    var reviewTextEl = document.getElementById('krReviewText');
    var charCountEl = document.getElementById('krCharCount');
    var customerNameEl = document.getElementById('krCustomerName');
    var customerCityEl = document.getElementById('krCustomerCity');
    var challengeBox = document.getElementById('krChallengeBox');
    var challengeLabel = document.getElementById('krChallengeLabel');
    var challengeAnswer = document.getElementById('krChallengeAnswer');
    var challengeRefresh = document.getElementById('krChallengeRefresh');
    var submitBtn = document.getElementById('krSubmitBtn');
    var submitBtnLabel = document.getElementById('krSubmitBtnLabel');
    var formError = document.getElementById('krFormError');
    var formSuccess = document.getElementById('krFormSuccess');

    var lightbox = document.getElementById('krLightbox');
    var lightboxClose = document.getElementById('krLightboxClose');

    var reviewsList = [];
    var currentSlide = 0;
    var challengeToken = '';
    var selectedRating = 0;

    function cardsPerView() {
      var w = global.innerWidth || 1200;
      if (w <= 640) return 1;
      if (w <= 1023) return 2;
      return 3;
    }

    function maxSlideIndex() {
      return Math.max(0, reviewsList.length - cardsPerView());
    }

    function updateCarouselPosition() {
      if (!carouselTrack) return;
      var maxIdx = maxSlideIndex();
      if (currentSlide > maxIdx) currentSlide = maxIdx;
      if (currentSlide < 0) currentSlide = 0;

      var perView = cardsPerView();
      var cards = carouselTrack.children;
      if (cards.length > 0) {
        var firstCard = cards[0];
        var gapPx = 20;
        var cardW = firstCard.getBoundingClientRect().width || 300;
        var offsetPx = currentSlide * (cardW + gapPx);
        carouselTrack.style.transform = 'translateX(' + (isRtl ? offsetPx : -offsetPx) + 'px)';
      } else {
        var pct = (100 / perView) * currentSlide;
        carouselTrack.style.transform = 'translateX(' + (isRtl ? pct : -pct) + '%)';
      }

      if (prevBtn) prevBtn.disabled = currentSlide <= 0;
      if (nextBtn) nextBtn.disabled = currentSlide >= maxIdx;

      if (dotsEl) {
        var dots = dotsEl.querySelectorAll('.kr-dot');
        dots.forEach(function (dot, idx) {
          dot.classList.toggle('is-active', idx === currentSlide);
          dot.setAttribute('aria-pressed', idx === currentSlide ? 'true' : 'false');
        });
      }
    }

    function renderDots() {
      if (!dotsEl) return;
      dotsEl.textContent = '';
      var maxIdx = maxSlideIndex();
      if (maxIdx <= 0) {
        dotsEl.hidden = true;
        return;
      }
      dotsEl.hidden = false;
      for (var i = 0; i <= maxIdx; i++) {
        (function (idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = idx === currentSlide ? 'kr-dot is-active' : 'kr-dot';
          btn.setAttribute('aria-label', String(idx + 1));
          btn.setAttribute('aria-pressed', idx === currentSlide ? 'true' : 'false');
          btn.addEventListener('click', function () {
            currentSlide = idx;
            updateCarouselPosition();
          });
          dotsEl.appendChild(btn);
        })(i);
      }
    }

    function renderSummary(summary, items) {
      var total = Number(summary && summary.totalCount || 0);
      var avg = total > 0 ? Number(summary.averageRating || 0) : 0;

      if (inlineStarsEl) {
        inlineStarsEl.innerHTML = renderStarsHtml(Math.round(avg));
      }
      if (inlineScoreEl) {
        inlineScoreEl.textContent = '';
        var span = document.createElement('span');
        span.className = 'kr-reviews-score-count';
        span.textContent = total > 0 ? T.inlineScore(avg, total) : T.basedOn(0);
        inlineScoreEl.appendChild(span);
      }

      if (summaryCard) summaryCard.hidden = false;
      if (summaryBig) summaryBig.textContent = total > 0 ? avg.toFixed(1) : '—';
      if (summaryStars) summaryStars.innerHTML = renderStarsHtml(Math.round(avg));
      if (summaryBased) summaryBased.textContent = T.basedOn(total);

      if (avatarStack) {
        avatarStack.textContent = '';
        var shown = items.slice(0, 4);
        shown.forEach(function (rev) {
          var badge = document.createElement('span');
          badge.className = 'kr-avatar-stack__item';
          badge.textContent = getInitials(rev.customerName);
          avatarStack.appendChild(badge);
        });
        if (total > shown.length) {
          var more = document.createElement('span');
          more.className = 'kr-avatar-stack__item kr-avatar-stack__more';
          more.textContent = '+' + (total - shown.length);
          avatarStack.appendChild(more);
        }
      }

      if (summaryBars) {
        summaryBars.textContent = '';
        var bd = (summary && summary.breakdown) || {};
        for (var s = 5; s >= 1; s--) {
          var count = Number(bd[s] || 0);
          var pct = total > 0 ? Math.round((count / total) * 100) : 0;

          var row = document.createElement('div');
          row.className = 'kr-bar-row';

          var label = document.createElement('span');
          label.className = 'kr-bar-label';
          label.textContent = T.starLabel(s);

          var track = document.createElement('div');
          track.className = 'kr-bar-track';
          var fill = document.createElement('div');
          fill.className = 'kr-bar-fill';
          fill.style.width = pct + '%';
          track.appendChild(fill);

          var cnt = document.createElement('span');
          cnt.className = 'kr-bar-count';
          cnt.textContent = String(count);

          row.append(label, track, cnt);
          summaryBars.appendChild(row);
        }
      }
    }

    function renderReviews(items) {
      reviewsList = Array.isArray(items) ? items : [];
      if (!carouselTrack) return;
      carouselTrack.textContent = '';

      if (reviewsList.length === 0) {
        if (emptyState) emptyState.hidden = false;
        if (carouselWrap) carouselWrap.hidden = true;
        if (dotsEl) dotsEl.hidden = true;
        return;
      }

      if (emptyState) emptyState.hidden = true;
      if (carouselWrap) carouselWrap.hidden = false;

      reviewsList.forEach(function (rev) {
        var card = document.createElement('article');
        card.className = rev.isFeatured ? 'kr-review-card kr-review-card--featured' : 'kr-review-card';

        if (rev.isFeatured) {
          var feat = document.createElement('span');
          feat.className = 'kr-featured-label';
          feat.textContent = T.featuredBadge;
          card.appendChild(feat);
        }

        var top = document.createElement('div');
        top.className = 'kr-review-card__top';

        var avatar = document.createElement('div');
        avatar.className = 'kr-review-avatar';
        avatar.textContent = getInitials(rev.customerName);

        var starsWrap = document.createElement('div');
        starsWrap.className = 'kr-review-card__stars';
        var stars = document.createElement('div');
        stars.className = 'kr-stars';
        stars.innerHTML = renderStarsHtml(rev.rating);
        starsWrap.appendChild(stars);

        if (rev.isVerified) {
          var ver = document.createElement('span');
          ver.className = 'kr-verified-text';
          ver.innerHTML = CHECK_SVG;
          var verText = document.createElement('span');
          verText.textContent = T.verifiedLabel;
          ver.appendChild(verText);
          starsWrap.appendChild(ver);
        }

        top.append(avatar, starsWrap);

        var quote = document.createElement('blockquote');
        quote.className = 'kr-review-quote';
        quote.textContent = rev.reviewText || '';

        var footer = document.createElement('footer');
        footer.className = 'kr-review-card__footer';

        var authorBox = document.createElement('div');
        var author = document.createElement('div');
        author.className = 'kr-review-author';
        author.textContent = rev.customerName || T.clientFallback;
        authorBox.appendChild(author);

        if (rev.customerCity) {
          var city = document.createElement('div');
          city.className = 'kr-review-city';
          city.textContent = rev.customerCity;
          authorBox.appendChild(city);
        }

        var metaRight = document.createElement('div');
        metaRight.className = 'kr-review-meta-right';
        metaRight.textContent = formatDate(rev.publishedAt || rev.createdAt, T.locale);

        footer.append(authorBox, metaRight);
        card.append(top, quote, footer);
        carouselTrack.appendChild(card);
      });

      currentSlide = 0;
      renderDots();
      global.requestAnimationFrame(updateCarouselPosition);
    }

    async function loadReviews() {
      try {
        var resp = await fetch('/api/reviews/public?lang=' + encodeURIComponent(lang), { cache: 'no-store' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        var data = await resp.json();
        if (data && data.success) {
          renderSummary(data.summary, data.reviews || []);
          renderReviews(data.reviews || []);
        }
      } catch (err) {
        renderSummary({ totalCount: 0, averageRating: 0, breakdown: {} }, []);
        renderReviews([]);
      }
    }

    async function loadChallenge() {
      if (!challengeLabel) return;
      try {
        var resp = await fetch('/api/reviews/challenge', { cache: 'no-store' });
        var data = await resp.json();
        if (resp.ok && data && data.success) {
          challengeToken = data.challengeToken || '';
          challengeLabel.textContent = T.challengeQuestion(Number(data.a), Number(data.b));
          if (challengeBox) challengeBox.hidden = false;
        }
      } catch (_) {}
    }

    function applyStarVisuals(hoverVal) {
      var activeVal = hoverVal > 0 ? hoverVal : selectedRating;
      starBtns.forEach(function (btn) {
        var val = Number(btn.getAttribute('data-rating') || 0);
        btn.classList.toggle('is-selected', selectedRating > 0 && val <= selectedRating);
        btn.classList.toggle('is-hovered', hoverVal > 0 && val <= hoverVal);
        btn.setAttribute('aria-checked', val === selectedRating ? 'true' : 'false');
      });
      if (ratingHint) {
        ratingHint.textContent = T.ratingHints[activeVal] || T.ratingHints[0];
      }
    }

    starBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedRating = Number(btn.getAttribute('data-rating') || 0);
        if (ratingInput) ratingInput.value = String(selectedRating);
        applyStarVisuals(0);
      });
      btn.addEventListener('mouseenter', function () {
        applyStarVisuals(Number(btn.getAttribute('data-rating') || 0));
      });
      btn.addEventListener('mouseleave', function () {
        applyStarVisuals(0);
      });
    });

    if (reviewTextEl && charCountEl) {
      reviewTextEl.addEventListener('input', function () {
        charCountEl.textContent = T.charsCount(reviewTextEl.value.length);
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        currentSlide = Math.max(0, currentSlide - 1);
        updateCarouselPosition();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        currentSlide = Math.min(maxSlideIndex(), currentSlide + 1);
        updateCarouselPosition();
      });
    }

    global.addEventListener('resize', function () {
      renderDots();
      updateCarouselPosition();
    });

    if (jumpBtn && reviewTextEl) {
      jumpBtn.addEventListener('click', function () {
        var card = form ? form.closest('.kr-submit-card') : reviewTextEl;
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(function () { reviewTextEl.focus(); }, 350);
      });
    }

    if (challengeRefresh) {
      challengeRefresh.addEventListener('click', function () {
        if (challengeAnswer) challengeAnswer.value = '';
        loadChallenge();
      });
    }

    function showFormAlert(type, message) {
      if (formError) {
        formError.classList.toggle('is-visible', type === 'error');
        formError.textContent = type === 'error' ? message : '';
      }
      if (formSuccess) {
        formSuccess.classList.toggle('is-visible', type === 'success');
        formSuccess.textContent = type === 'success' ? message : '';
      }
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        showFormAlert('', '');

        if (!selectedRating || selectedRating < 1 || selectedRating > 5) {
          showFormAlert('error', T.errRating);
          return;
        }
        var reviewText = reviewTextEl ? reviewTextEl.value.trim() : '';
        if (reviewText.length < 10) {
          showFormAlert('error', T.errText);
          if (reviewTextEl) reviewTextEl.focus();
          return;
        }
        var customerName = customerNameEl ? customerNameEl.value.trim() : '';
        if (customerName.length < 2) {
          showFormAlert('error', T.errName);
          if (customerNameEl) customerNameEl.focus();
          return;
        }
        var ans = challengeAnswer ? challengeAnswer.value.trim() : '';
        if (!ans) {
          showFormAlert('error', T.errChallenge);
          if (challengeAnswer) challengeAnswer.focus();
          return;
        }

        if (submitBtn) submitBtn.disabled = true;
        if (submitBtnLabel) submitBtnLabel.textContent = T.submitting;

        try {
          var resp = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rating: selectedRating,
              reviewText: reviewText,
              customerName: customerName,
              customerCity: customerCityEl ? customerCityEl.value.trim() : '',
              language: lang,
              website: websiteTrap ? websiteTrap.value : '',
              challengeToken: challengeToken,
              challengeAnswer: ans
            })
          });
          var data = await resp.json().catch(function () { return {}; });
          if (!resp.ok || !data.success) {
            showFormAlert('error', data.error || T.errGeneric);
            loadChallenge();
            return;
          }

          form.reset();
          selectedRating = 0;
          if (ratingInput) ratingInput.value = '';
          applyStarVisuals(0);
          if (charCountEl) charCountEl.textContent = T.charsCount(0);
          showFormAlert('success', T.successMsg);
          loadChallenge();
        } catch (_) {
          showFormAlert('error', T.errGeneric);
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          if (submitBtnLabel) submitBtnLabel.textContent = T.submitDefault;
        }
      });
    }

    if (lightbox && lightboxClose) {
      lightboxClose.addEventListener('click', function () {
        lightbox.classList.remove('is-open');
      });
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) lightbox.classList.remove('is-open');
      });
    }

    loadReviews();
    loadChallenge();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReviewsSection);
  } else {
    initReviewsSection();
  }
})(window);
