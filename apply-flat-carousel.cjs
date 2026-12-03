const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

/* ---------- 1. UPDATE CSS (css/style.css) ---------- */
const cssPath = path.join(ROOT, 'css', 'style.css');
let css = fs.readFileSync(cssPath, 'utf8');

// Replace or append clean flat 2D carousel styles for .ba-carousel-wrap & .ba-thumbs
const flatCarouselCss = `/* ==========================================================================
   FLAT CAROUSEL ACCORDION FOR BEFORE & AFTER THUMBNAILS
   ========================================================================== */
.ba-carousel-wrap {
  position: relative;
  display: flex;
  align-items: center;
  margin-top: clamp(1.8rem, 3vw, 2.8rem);
  width: 100%;
}

.ba-thumbs-track {
  display: flex;
  gap: 1rem;
  overflow-x: auto;
  scroll-behavior: smooth;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  padding: 0.5rem 0.25rem 0.75rem 0.25rem;
  width: 100%;
  /* Hide scrollbar */
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.ba-thumbs-track::-webkit-scrollbar {
  display: none;
}

.ba-thumb {
  flex: 0 0 clamp(140px, 20vw, 220px);
  scroll-snap-align: center;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  cursor: pointer;
  text-align: left;
  transition: all 0.25s var(--ease);
  position: relative;
  overflow: hidden;
  user-select: none;
}

[dir="rtl"] .ba-thumb {
  text-align: right;
}

.ba-thumb:hover {
  border-color: rgba(198, 165, 106, 0.65);
  transform: translateY(-3px);
  box-shadow: 0 10px 24px -6px rgba(35, 33, 28, 0.1);
}

.ba-thumb.is-active {
  border-color: var(--brass);
  background: rgba(198, 165, 106, 0.08);
  box-shadow: 0 12px 28px -6px rgba(198, 165, 106, 0.24), 0 0 0 1px var(--brass);
}

.ba-thumb__media {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 4px;
  overflow: hidden;
  background: #23211c;
}

.ba-thumb__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s var(--ease);
}

.ba-thumb:hover .ba-thumb__img {
  transform: scale(1.04);
}

.ba-thumb__info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.ba-thumb__num {
  font-family: var(--sans);
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--brass);
  text-transform: uppercase;
}

.ba-thumb__title {
  font-family: var(--serif);
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Nav arrows for carousel track */
.ba-carousel-btn {
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: rgba(251, 249, 245, 0.95);
  border: 1px solid var(--line);
  color: var(--ink);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.25s var(--ease);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  z-index: 10;
  margin: 0 0.4rem;
  touch-action: manipulation;
}

.ba-carousel-btn:hover {
  background: var(--brass);
  border-color: var(--brass);
  color: #ffffff;
  transform: scale(1.06);
}

.ba-carousel-btn svg {
  width: 20px;
  height: 20px;
  stroke-width: 2;
}

[dir="rtl"] .ba-carousel-btn--prev svg,
[dir="rtl"] .ba-carousel-btn--next svg {
  transform: rotate(180deg);
}

@media (max-width: 640px) {
  .ba-thumb {
    flex: 0 0 135px;
    padding: 0.5rem;
  }
  .ba-thumb__title {
    font-size: 0.8rem;
  }
  .ba-carousel-btn {
    flex: 0 0 36px;
    width: 36px;
    height: 36px;
    margin: 0 0.2rem;
  }
}`;

// Remove old .ba-thumbs rules if present and append flatCarouselCss
if (css.includes('.ba-thumbs {')) {
  const startIdx = css.indexOf('.ba-thumbs {');
  // Find where media queries or other rules start after .ba-thumbs
  const oldThumbBlockRegex = /\.ba-thumbs\s*\{[\s\S]*?\.ba-thumb__title\s*\{[\s\S]*?\}\s*\}/;
  css = css.replace(oldThumbBlockRegex, '');
}

// Check if flat carousel is already present
if (!css.includes('FLAT CAROUSEL ACCORDION')) {
  css += '\n\n' + flatCarouselCss;
}

fs.writeFileSync(cssPath, css, 'utf8');
console.log('Updated css/style.css with Flat Carousel Accordion');


/* ---------- 2. UPDATE JS (js/main.js) ---------- */
const jsPath = path.join(ROOT, 'js', 'main.js');
let js = fs.readFileSync(jsPath, 'utf8');

const newGalleryJs = `  function initBeforeAfterGallery() {
    var stage = document.getElementById("baStage");
    var section = document.getElementById("projects");
    if (!stage || !section) return;

    var divider = document.getElementById("baDivider");
    var imgBefore = document.getElementById("baImgBefore");
    var imgAfter = document.getElementById("baImgAfter");
    var catEl = document.getElementById("baCat");
    var titleEl = document.getElementById("baTitle");
    var metaEl = document.getElementById("baMeta");
    var descEl = document.getElementById("baDesc");
    var currEl = document.getElementById("baCounterCurr");
    var totalEl = document.getElementById("baCounterTotal");
    var prevBtn = document.getElementById("baPrevBtn");
    var nextBtn = document.getElementById("baNextBtn");
    var track = document.getElementById("baThumbsTrack") || document.getElementById("baThumbs");
    var thumbs = Array.from(document.querySelectorAll(".ba-thumb"));
    var hint = document.getElementById("baHint");
    var isRTL = document.documentElement.dir === "rtl" || document.documentElement.lang === "fa" || section.getAttribute("dir") === "rtl";

    var currentIdx = 0;
    var currentPos = 50;
    var isDragging = false;
    var hasInteracted = false;

    // Parse projects from thumbnail buttons
    var projects = thumbs.map(function (thumb, idx) {
      return {
        index: idx,
        before: thumb.getAttribute("data-before") || "",
        after: thumb.getAttribute("data-after") || "",
        cat: thumb.getAttribute("data-cat") || "",
        title: thumb.getAttribute("data-title") || "",
        meta: thumb.getAttribute("data-meta") || "",
        desc: thumb.getAttribute("data-desc") || "",
        altBefore: thumb.getAttribute("data-alt-before") || "Before renovation",
        altAfter: thumb.getAttribute("data-alt-after") || "After renovation"
      };
    });

    if (totalEl && projects.length) {
      totalEl.textContent = (projects.length < 10 ? "0" : "") + projects.length;
    }

    function setPosition(pct) {
      pct = Math.max(0, Math.min(100, pct));
      currentPos = pct;
      stage.style.setProperty("--ba-pos", pct + "%");
      if (divider) {
        divider.setAttribute("aria-valuenow", Math.round(pct));
      }
      if (!hasInteracted && hint) {
        hasInteracted = true;
        hint.classList.add("is-hidden");
      }
    }

    function getPointerPercentage(e) {
      var rect = stage.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var pct = (x / rect.width) * 100;
      if (isRTL) {
        pct = 100 - pct;
      }
      return pct;
    }

    function onPointerDown(e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      isDragging = true;
      if (divider) divider.classList.add("is-dragging");
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (err) {}
      setPosition(getPointerPercentage(e));
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      setPosition(getPointerPercentage(e));
    }

    function onPointerUp(e) {
      if (!isDragging) return;
      isDragging = false;
      if (divider) divider.classList.remove("is-dragging");
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch (err) {}
    }

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("pointermove", onPointerMove);
    stage.addEventListener("pointerup", onPointerUp);
    stage.addEventListener("pointercancel", onPointerUp);

    // Keyboard support on divider
    if (divider) {
      divider.addEventListener("keydown", function (e) {
        var step = e.shiftKey ? 10 : 3;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setPosition(isRTL ? currentPos + step : currentPos - step);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setPosition(isRTL ? currentPos - step : currentPos + step);
        } else if (e.key === "Home") {
          e.preventDefault();
          setPosition(0);
        } else if (e.key === "End") {
          e.preventDefault();
          setPosition(100);
        }
      });
    }

    function scrollToActiveThumb(index) {
      if (!thumbs[index] || !track) return;
      var targetThumb = thumbs[index];
      var trackRect = track.getBoundingClientRect();
      var thumbRect = targetThumb.getBoundingClientRect();
      var scrollLeft = track.scrollLeft + (thumbRect.left - trackRect.left) - (trackRect.width / 2) + (thumbRect.width / 2);
      track.scrollTo({
        left: scrollLeft,
        behavior: "smooth"
      });
    }

    // Infinite project switching
    function switchProject(idx) {
      if (!projects.length) return;
      var total = projects.length;
      currentIdx = ((idx % total) + total) % total;
      var p = projects[currentIdx];
      var editorial = document.getElementById("baEditorial");

      if (editorial) editorial.classList.add("is-updating");

      // Reset divider smoothly to center
      setPosition(50);

      // Preload then update
      var tempBefore = new Image();
      var tempAfter = new Image();
      tempBefore.src = p.before;
      tempAfter.src = p.after;

      setTimeout(function () {
        if (imgBefore) {
          imgBefore.src = p.before;
          imgBefore.alt = p.altBefore;
        }
        if (imgAfter) {
          imgAfter.src = p.after;
          imgAfter.alt = p.altAfter;
        }
        if (catEl) catEl.textContent = p.cat;
        if (titleEl) titleEl.textContent = p.title;
        if (metaEl) metaEl.textContent = p.meta;
        if (descEl) descEl.textContent = p.desc;
        if (currEl) currEl.textContent = (currentIdx + 1 < 10 ? "0" : "") + (currentIdx + 1);

        thumbs.forEach(function (t, i) {
          var active = i === currentIdx;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });

        scrollToActiveThumb(currentIdx);

        if (editorial) editorial.classList.remove("is-updating");
      }, 120);
    }

    function moveLeft() {
      switchProject(isRTL ? currentIdx + 1 : currentIdx - 1);
    }

    function moveRight() {
      switchProject(isRTL ? currentIdx - 1 : currentIdx + 1);
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", function (e) {
        e.preventDefault();
        moveLeft();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function (e) {
        e.preventDefault();
        moveRight();
      });
    }

    var carouselPrevBtn = document.getElementById("baCarouselPrev");
    var carouselNextBtn = document.getElementById("baCarouselNext");

    if (carouselPrevBtn) {
      carouselPrevBtn.addEventListener("click", function (e) {
        e.preventDefault();
        moveLeft();
      });
    }

    if (carouselNextBtn) {
      carouselNextBtn.addEventListener("click", function (e) {
        e.preventDefault();
        moveRight();
      });
    }

    thumbs.forEach(function (thumb, i) {
      thumb.addEventListener("click", function (e) {
        e.preventDefault();
        switchProject(i);
      });
    });

    // Touch swipe gesture support on main comparison stage
    var touchStartX = 0;
    var touchStartY = 0;
    var touchStartTime = 0;

    stage.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
      }
    }, { passive: true });

    stage.addEventListener("touchend", function (e) {
      if (e.changedTouches.length === 1) {
        var dx = e.changedTouches[0].clientX - touchStartX;
        var dy = e.changedTouches[0].clientY - touchStartY;
        var dt = Date.now() - touchStartTime;
        if (dt < 300 && Math.abs(dx) > 80 && Math.abs(dy) < 50) {
          dx < 0 ? moveRight() : moveLeft();
        }
      }
    }, { passive: true });

    // Initialize
    setPosition(50);
  }`;

// Replace initBeforeAfterGallery in main.js
const galleryStartStr = '  function initBeforeAfterGallery() {';
const galleryStartIdx = js.indexOf(galleryStartStr);
const galleryEndStr = '  /* ---------- Testimonial slider ---------- */';
const galleryEndIdx = js.indexOf(galleryEndStr);

if (galleryStartIdx !== -1 && galleryEndIdx !== -1) {
  js = js.slice(0, galleryStartIdx) + newGalleryJs + '\n\n' + js.slice(galleryEndIdx);
  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('Updated js/main.js with Flat Carousel Accordion logic');
}


/* ---------- 3. UPDATE HTML STRUCTURE ---------- */
const htmlFiles = [
  'index.html', 'nl/index.html', 'en/index.html', 'fa/index.html',
  'dist/index.html', 'dist/nl/index.html', 'dist/en/index.html', 'dist/fa/index.html'
];

for (const f of htmlFiles) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) continue;
  let html = fs.readFileSync(p, 'utf8');

  // Wrap thumbnail section in .ba-carousel-wrap with nav buttons if not already wrapped
  if (!html.includes('id="baCarouselPrev"')) {
    // Replace <div class="ba-thumbs"...> or <div class="ba-thumbs-3d-stage"...>
    const oldThumbsRegex = /<div class="(?:ba-thumbs|ba-thumbs-3d-stage)" id="(?:baThumbs|baThumbsStage)" role="tablist" aria-label="Projectselectie" data-reveal=""? data-delay="3"?>([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/;
    
    const match = html.match(oldThumbsRegex);
    if (match) {
      const innerButtons = match[1].trim();
      const newCarouselHtml = `<div class="ba-carousel-wrap" data-reveal data-delay="3">
          <button class="ba-carousel-btn ba-carousel-btn--prev" id="baCarouselPrev" aria-label="Vorig project">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div class="ba-thumbs-track" id="baThumbsTrack" role="tablist" aria-label="Projectselectie">
            ${innerButtons}
          </div>
          <button class="ba-carousel-btn ba-carousel-btn--next" id="baCarouselNext" aria-label="Volgend project">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
      </div>
    </section>`;

      html = html.replace(match[0], newCarouselHtml);
      // Clean up any remaining <span class="ba-thumb__shade"></span>
      html = html.split('<span class="ba-thumb__shade"></span>').join('');
      fs.writeFileSync(p, html, 'utf8');
      console.log('Updated HTML carousel markup:', f);
    }
  }
}
