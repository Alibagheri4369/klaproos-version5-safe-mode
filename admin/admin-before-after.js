/* ==========================================================================
   KLAPROOS INTERIEUR — Before & After Projects CMS Controller (Projects 01–12)
   Visual interactive comparison preview + dual independent uploaders +
   full NL/EN/FA project editing + individual & full-section Restore Default.
   ========================================================================== */
(function () {
  'use strict';

  const LANGS = ['nl', 'en', 'fa'];

  function admin() {
    return window.KlaproosAdmin;
  }

  function t(key, vars) {
    return admin() ? admin().t(key, vars) : key;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function resolveUrl(url) {
    if (!url) return '';
    if (url.charAt(0) === '/' || /^https?:\/\//i.test(url)) return url;
    return '/' + url;
  }

  function pad2(n) {
    const num = Math.max(1, Number(n) || 1);
    return num < 10 ? '0' + num : String(num);
  }

  const state = {
    loaded: false,
    chrome: null,
    chromeVersion: 1,
    chromeDefaults: null,
    projects: [],
    previewLang: 'nl',
    activeProjectId: '01',
    baInstance: null
  };

  // DOM References
  const previewStage = document.getElementById('cmsBaPreviewStage');
  const baSectionEl = document.getElementById('cmsBaSection');
  const baCarouselSectionEl = document.getElementById('cmsBaCarouselSection');
  const siteLangButtons = Array.from(document.querySelectorAll('[data-ba-site-lang]'));

  const editChromeBtn = document.getElementById('cmsBaEditChromeBtn');
  const restoreAllBtn = document.getElementById('cmsBaRestoreAllBtn');
  const editActiveBtn = document.getElementById('cmsBaEditActiveBtn');
  const restoreActiveBtn = document.getElementById('cmsBaRestoreActiveBtn');
  const quickJumpEl = document.getElementById('cmsBaQuickJump');
  const projectsGridEl = document.getElementById('cmsBaProjectsGrid');

  // Chrome Modal DOM
  const chromeModal = document.getElementById('cmsBaChromeModal');
  const chromeForm = document.getElementById('cmsBaChromeForm');
  const chromeLangTabs = Array.from(document.querySelectorAll('#cmsBaChromeLangTabs [data-modal-lang]'));
  const chromeFieldsWrap = document.getElementById('cmsBaChromeFields');
  const chromeErrorEl = document.getElementById('cmsBaChromeError');
  const chromeSaveBtn = document.getElementById('cmsBaChromeSaveBtn');
  const chromeRestoreBtn = document.getElementById('cmsBaChromeRestoreBtn');

  const bcInputs = {
    eyebrow: document.getElementById('bcEyebrow'),
    hint: document.getElementById('bcHint'),
    title: document.getElementById('bcTitle'),
    lead: document.getElementById('bcLead'),
    beforeBadge: document.getElementById('bcBeforeBadge'),
    afterBadge: document.getElementById('bcAfterBadge'),
    prevLabel: document.getElementById('bcPrevLabel'),
    nextLabel: document.getElementById('bcNextLabel')
  };

  // Project Modal DOM
  const projModal = document.getElementById('cmsBaProjectModal');
  const projModalTitle = document.getElementById('cmsBaProjectModalTitle');
  const projForm = document.getElementById('cmsBaProjectForm');
  const projLangTabs = Array.from(document.querySelectorAll('#cmsBaProjLangTabs [data-modal-lang]'));
  const projLangFieldsWrap = document.getElementById('cmsBaProjLangFields');
  const projErrorEl = document.getElementById('cmsBaProjectError');
  const projSaveBtn = document.getElementById('cmsBaProjectSaveBtn');
  const projRestoreBtn = document.getElementById('cmsBaProjectRestoreBtn');

  const projNumberInput = document.getElementById('baProjNumber');
  const projOrderInput = document.getElementById('baProjOrder');
  const projVisibleInput = document.getElementById('baProjVisible');

  const uploadSlots = {
    before: {
      dropzone: document.getElementById('baBeforeDropzone'),
      img: document.getElementById('baBeforePreviewImg'),
      meta: document.getElementById('baBeforeMeta'),
      input: document.getElementById('baBeforeFileInput'),
      pickBtn: document.getElementById('baBeforePickBtn'),
      resetBtn: document.getElementById('baBeforeResetBtn'),
      progress: document.getElementById('baBeforeUploadProgress'),
      progressBar: document.getElementById('baBeforeUploadProgressBar'),
      progressText: document.getElementById('baBeforeUploadProgressText')
    },
    after: {
      dropzone: document.getElementById('baAfterDropzone'),
      img: document.getElementById('baAfterPreviewImg'),
      meta: document.getElementById('baAfterMeta'),
      input: document.getElementById('baAfterFileInput'),
      pickBtn: document.getElementById('baAfterPickBtn'),
      resetBtn: document.getElementById('baAfterResetBtn'),
      progress: document.getElementById('baAfterUploadProgress'),
      progressBar: document.getElementById('baAfterUploadProgressBar'),
      progressText: document.getElementById('baAfterUploadProgressText')
    },
    thumb: {
      dropzone: document.getElementById('baThumbDropzone'),
      img: document.getElementById('baThumbPreviewImg'),
      meta: document.getElementById('baThumbMeta'),
      input: document.getElementById('baThumbFileInput'),
      pickBtn: document.getElementById('baThumbPickBtn'),
      clearBtn: document.getElementById('baThumbClearBtn'),
      progress: document.getElementById('baThumbUploadProgress'),
      progressBar: document.getElementById('baThumbUploadProgressBar'),
      progressText: document.getElementById('baThumbUploadProgressText')
    }
  };

  const bpInputs = {
    cat: document.getElementById('bpCat'),
    meta: document.getElementById('bpMeta'),
    title: document.getElementById('bpTitle'),
    desc: document.getElementById('bpDesc'),
    altBefore: document.getElementById('bpAltBefore'),
    altAfter: document.getElementById('bpAltAfter'),
    beforeLabel: document.getElementById('bpBeforeLabel'),
    afterLabel: document.getElementById('bpAfterLabel'),
    aboveText: document.getElementById('bpAboveText'),
    belowText: document.getElementById('bpBelowText'),
    ctaText: document.getElementById('bpCtaText'),
    ctaSubtext: document.getElementById('bpCtaSubtext'),
    ctaUrl: document.getElementById('bpCtaUrl')
  };

  let chromeDraft = null;
  let chromeModalLang = 'nl';

  let projModalState = {
    editingId: null,
    expectedVersion: null,
    projectNumber: 1,
    originalBeforeUrl: '',
    originalAfterUrl: '',
    originalThumbUrl: '',
    beforeImageUrl: '',
    afterImageUrl: '',
    thumbImageUrl: '',
    imageMeta: {},
    originalImageMeta: {},
    i18n: { nl: {}, en: {}, fa: {} },
    modalLang: 'nl',
    uploadingSlot: null
  };

  function getSortedProjects() {
    return state.projects.slice().sort((a, b) => (a.displayOrder - b.displayOrder) || (a.projectNumber - b.projectNumber));
  }

  function getProjectLocale(proj, lang) {
    const loc = proj.i18n && proj.i18n[lang] ? proj.i18n[lang] : {};
    if (loc.title || loc.cat) return loc;
    return proj.i18n?.nl?.title ? proj.i18n.nl : (proj.i18n?.en || proj.i18n?.fa || {});
  }

  async function loadBeforeAfter() {
    const res = await admin().apiFetch('/api/admin/before-after');
    if (!res.ok || !res.data.success) {
      admin().showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    state.loaded = true;
    state.chrome = res.data.chrome;
    state.chromeVersion = res.data.chromeVersion || 1;
    state.chromeDefaults = res.data.chromeDefaults || null;
    state.projects = Array.isArray(res.data.projects) ? res.data.projects : [];

    const sorted = getSortedProjects();
    if (sorted.length && !sorted.some((p) => p.id === state.activeProjectId)) {
      state.activeProjectId = sorted[0].id;
    }
    renderAll();
  }

  function renderPreview() {
    if (!baSectionEl || typeof window.KlaproosBeforeAfter !== 'function') return;
    if (previewStage) {
      previewStage.setAttribute('dir', state.previewLang === 'fa' ? 'rtl' : 'ltr');
    }

    if (!state.baInstance) {
      state.baInstance = new window.KlaproosBeforeAfter({
        sectionEl: baSectionEl,
        carouselSectionEl: baCarouselSectionEl,
        lang: state.previewLang,
        pathPrefix: '/',
        cmsMode: true,
        onEdit: (kind, projectObj) => {
          if (kind === 'chrome') {
            openChromeModal();
          } else if (projectObj && projectObj.id) {
            openProjectModal(projectObj.id, { focusTarget: 'text' });
          }
        },
        onSelectProject: (projectObj) => {
          if (!projectObj || !projectObj.id) return;
          if (state.activeProjectId !== projectObj.id) {
            state.activeProjectId = projectObj.id;
            updateActiveHighlight();
          }
        }
      });
    }

    state.baInstance.applyCmsData(
      {
        chrome: state.chrome,
        projects: getSortedProjects()
      },
      {
        lang: state.previewLang,
        activeProjectId: state.activeProjectId
      }
    );
  }

  function renderQuickJump() {
    if (!quickJumpEl) return;
    const sorted = getSortedProjects();
    quickJumpEl.textContent = '';

    sorted.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cms-ba-jump-btn' + (p.id === state.activeProjectId ? ' is-active' : '');
      btn.dataset.jumpProjectId = p.id;
      const loc = getProjectLocale(p, state.previewLang);
      btn.textContent = `${pad2(p.projectNumber)} · ${loc.title || ''}`.slice(0, 38);
      btn.title = loc.title || `Project ${pad2(p.projectNumber)}`;
      btn.addEventListener('click', () => selectActiveProject(p.id));
      quickJumpEl.appendChild(btn);
    });
  }

  function updateActiveHighlight() {
    if (quickJumpEl) {
      quickJumpEl.querySelectorAll('.cms-ba-jump-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.jumpProjectId === state.activeProjectId);
      });
    }
    if (projectsGridEl) {
      projectsGridEl.querySelectorAll('.cms-ba-card').forEach((card) => {
        card.classList.toggle('is-active-preview', card.dataset.projectId === state.activeProjectId);
      });
    }
  }

  function selectActiveProject(projectId, scrollStage) {
    state.activeProjectId = projectId;
    const sorted = getSortedProjects();
    const idx = sorted.findIndex((p) => p.id === projectId);
    if (idx >= 0 && state.baInstance) {
      state.baInstance.switchProject(idx, { immediate: true });
    }
    updateActiveHighlight();
    if (scrollStage && previewStage) {
      previewStage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function renderProjectsGrid() {
    if (!projectsGridEl) return;
    const sorted = getSortedProjects();
    projectsGridEl.textContent = '';

    sorted.forEach((p) => {
      const card = document.createElement('article');
      card.className = 'cms-ba-card' +
        (p.id === state.activeProjectId ? ' is-active-preview' : '') +
        (p.isVisible ? '' : ' is-hidden-item');
      card.dataset.projectId = p.id;

      const loc = getProjectLocale(p, state.previewLang);

      // Pair thumbnails (Before + After)
      const pair = document.createElement('div');
      pair.className = 'cms-ba-card__pair';

      const shotBefore = document.createElement('div');
      shotBefore.className = 'cms-ba-card__shot';
      const imgB = document.createElement('img');
      imgB.src = resolveUrl(p.beforeImageUrl);
      imgB.alt = loc.altBefore || loc.title || t('baBeforeLabel');
      imgB.loading = 'lazy';
      const badgeB = document.createElement('span');
      badgeB.className = 'cms-ba-card__shot-badge';
      badgeB.textContent = loc.beforeLabel || t('baBeforeLabel');
      shotBefore.append(imgB, badgeB);

      const shotAfter = document.createElement('div');
      shotAfter.className = 'cms-ba-card__shot';
      const imgA = document.createElement('img');
      imgA.src = resolveUrl(p.afterImageUrl);
      imgA.alt = loc.altAfter || loc.title || t('baAfterLabel');
      imgA.loading = 'lazy';
      const badgeA = document.createElement('span');
      badgeA.className = 'cms-ba-card__shot-badge';
      badgeA.textContent = loc.afterLabel || t('baAfterLabel');
      shotAfter.append(imgA, badgeA);

      pair.append(shotBefore, shotAfter);
      card.appendChild(pair);

      // Card Body
      const body = document.createElement('div');
      body.className = 'cms-ba-card__body';

      const top = document.createElement('div');
      top.className = 'cms-item-card__top';
      const numSpan = document.createElement('span');
      numSpan.className = 'cms-chip';
      numSpan.textContent = t('baProjectLabel', { num: pad2(p.projectNumber) });
      const catSpan = document.createElement('span');
      catSpan.textContent = `${loc.cat || ''}${!p.isVisible ? ' · ' + t('galleryHidden') : ''}`;
      top.append(numSpan, catSpan);
      body.appendChild(top);

      const titleEl = document.createElement('h3');
      titleEl.className = 'cms-item-card__title';
      titleEl.dir = state.previewLang === 'fa' ? 'rtl' : 'ltr';
      titleEl.textContent = loc.title || t('baProjectLabel', { num: pad2(p.projectNumber) });
      body.appendChild(titleEl);

      const metaEl = document.createElement('div');
      metaEl.className = 'cms-item-card__tag';
      metaEl.dir = state.previewLang === 'fa' ? 'rtl' : 'ltr';
      metaEl.textContent = loc.meta || loc.desc || '';
      body.appendChild(metaEl);

      const langsRow = document.createElement('div');
      langsRow.className = 'cms-item-card__langs';
      LANGS.forEach((l) => {
        const lObj = p.i18n?.[l];
        const ok = Boolean(lObj?.title?.trim() && lObj?.desc?.trim());
        const chip = document.createElement('span');
        chip.className = 'cms-chip ' + (ok ? 'cms-chip--ok' : 'cms-chip--warn');
        chip.textContent = l.toUpperCase();
        chip.title = ok ? t('completeTranslation') : t('missingTranslation');
        langsRow.appendChild(chip);
      });
      body.appendChild(langsRow);
      card.appendChild(body);

      // Actions
      const actions = document.createElement('div');
      actions.className = 'cms-item-card__actions';

      const btnPrev = document.createElement('button');
      btnPrev.type = 'button';
      btnPrev.className = 'adm-act-btn';
      btnPrev.textContent = t('baPreviewBtn');
      btnPrev.addEventListener('click', () => selectActiveProject(p.id, true));

      const btnBefore = document.createElement('button');
      btnBefore.type = 'button';
      btnBefore.className = 'adm-act-btn';
      btnBefore.textContent = t('baChangeBefore');
      btnBefore.addEventListener('click', () => openProjectModal(p.id, { focusTarget: 'before' }));

      const btnAfter = document.createElement('button');
      btnAfter.type = 'button';
      btnAfter.className = 'adm-act-btn';
      btnAfter.textContent = t('baChangeAfter');
      btnAfter.addEventListener('click', () => openProjectModal(p.id, { focusTarget: 'after' }));

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'adm-act-btn adm-act-btn--approve';
      btnEdit.textContent = t('baEditProject');
      btnEdit.addEventListener('click', () => openProjectModal(p.id, { focusTarget: 'text' }));

      const btnRestore = document.createElement('button');
      btnRestore.type = 'button';
      btnRestore.className = 'adm-act-btn adm-act-btn--reject';
      btnRestore.textContent = t('baRestoreProject');
      btnRestore.addEventListener('click', () => confirmRestoreProject(p));

      actions.append(btnPrev, btnEdit, btnBefore, btnAfter, btnRestore);
      card.appendChild(actions);

      projectsGridEl.appendChild(card);
    });
  }

  function renderAll() {
    siteLangButtons.forEach((btn) => {
      const isAct = btn.getAttribute('data-ba-site-lang') === state.previewLang;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
    renderPreview();
    renderQuickJump();
    renderProjectsGrid();
  }

  // =========================================================================
  // CHROME MODAL (Section Heading, Lead, Badges, Slider Hint in NL/EN/FA)
  // =========================================================================
  function syncChromeInputsFromDraft() {
    if (!chromeDraft) return;
    const loc = chromeDraft[chromeModalLang] || {};
    chromeFieldsWrap.setAttribute('dir', chromeModalLang === 'fa' ? 'rtl' : 'ltr');

    bcInputs.eyebrow.value = loc.eyebrow || '';
    bcInputs.hint.value = loc.hint || '';
    bcInputs.title.value = loc.title || '';
    bcInputs.lead.value = loc.lead || '';
    bcInputs.beforeBadge.value = loc.beforeBadge || '';
    bcInputs.afterBadge.value = loc.afterBadge || '';
    bcInputs.prevLabel.value = loc.prevLabel || '';
    bcInputs.nextLabel.value = loc.nextLabel || '';

    chromeLangTabs.forEach((tab) => {
      const l = tab.getAttribute('data-modal-lang');
      tab.classList.toggle('is-active', l === chromeModalLang);
      const dot = tab.querySelector('.cms-lang-dot');
      if (dot) {
        const ok = Boolean(chromeDraft[l]?.title?.trim() && chromeDraft[l]?.beforeBadge?.trim() && chromeDraft[l]?.afterBadge?.trim());
        dot.classList.toggle('is-complete', ok);
        dot.classList.toggle('is-incomplete', !ok);
      }
    });
  }

  function saveChromeInputsToDraft() {
    if (!chromeDraft) return;
    chromeDraft[chromeModalLang] = {
      eyebrow: bcInputs.eyebrow.value.trim(),
      hint: bcInputs.hint.value.trim(),
      title: bcInputs.title.value.trim(),
      lead: bcInputs.lead.value.trim(),
      beforeBadge: bcInputs.beforeBadge.value.trim(),
      afterBadge: bcInputs.afterBadge.value.trim(),
      prevLabel: bcInputs.prevLabel.value.trim(),
      nextLabel: bcInputs.nextLabel.value.trim()
    };
  }

  function openChromeModal() {
    chromeErrorEl.hidden = true;
    chromeDraft = deepClone(state.chrome || {});
    chromeModalLang = state.previewLang || 'nl';
    syncChromeInputsFromDraft();
    admin().setDirty('ba-chrome', false);
    chromeModal.hidden = false;
  }

  chromeLangTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      saveChromeInputsToDraft();
      chromeModalLang = tab.getAttribute('data-modal-lang') || 'nl';
      syncChromeInputsFromDraft();
    });
  });

  chromeForm.addEventListener('input', () => {
    saveChromeInputsToDraft();
    admin().setDirty('ba-chrome', true);
    chromeLangTabs.forEach((tab) => {
      const l = tab.getAttribute('data-modal-lang');
      const dot = tab.querySelector('.cms-lang-dot');
      if (dot && chromeDraft?.[l]) {
        const ok = Boolean(chromeDraft[l]?.title?.trim() && chromeDraft[l]?.beforeBadge?.trim() && chromeDraft[l]?.afterBadge?.trim());
        dot.classList.toggle('is-complete', ok);
        dot.classList.toggle('is-incomplete', !ok);
      }
    });
  });

  chromeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    chromeErrorEl.hidden = true;
    saveChromeInputsToDraft();

    chromeSaveBtn.disabled = true;
    chromeSaveBtn.textContent = t('saving');
    const res = await admin().apiFetch('/api/admin/before-after/chrome', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chrome: chromeDraft,
        expectedVersion: state.chromeVersion
      })
    });
    chromeSaveBtn.disabled = false;
    chromeSaveBtn.textContent = t('saveChanges');

    if (!res.ok || !res.data.success) {
      chromeErrorEl.textContent = res.data.error || t('errorGeneric');
      chromeErrorEl.hidden = false;
      return;
    }

    state.chrome = res.data.chrome;
    state.chromeVersion = res.data.chromeVersion;
    admin().setDirty('ba-chrome', false);
    chromeModal.hidden = true;
    renderAll();
    admin().showToast('success', t('baSavedChrome'));
  });

  if (chromeRestoreBtn) {
    chromeRestoreBtn.addEventListener('click', () => {
      admin().openConfirmDialog(
        t('baRestoreChromeTitle'),
        t('baRestoreChromeMsg'),
        async () => {
          const res = await admin().apiFetch('/api/admin/before-after/chrome/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          if (!res.ok || !res.data.success) {
            chromeErrorEl.textContent = res.data.error || t('errorGeneric');
            chromeErrorEl.hidden = false;
            return;
          }
          state.chrome = res.data.chrome;
          state.chromeVersion = res.data.chromeVersion;
          admin().setDirty('ba-chrome', false);
          chromeModal.hidden = true;
          renderAll();
          admin().showToast('success', t('baRestoredChrome'));
        }
      );
    });
  }

  // =========================================================================
  // PROJECT MODAL (Dual Independent Uploaders + All NL/EN/FA Fields)
  // =========================================================================
  function updateSlotMetaLabel(slotName, imageUrl, metaObj) {
    const slot = uploadSlots[slotName];
    if (!slot || !slot.meta) return;
    if (metaObj && metaObj.width && metaObj.height) {
      const sizeStr = metaObj.byteSize ? (window.AdminI18n ? window.AdminI18n.formatBytes(metaObj.byteSize) : admin().formatBytes(metaObj.byteSize)) : '—';
      slot.meta.textContent = t('uploadMetaFormat', { w: metaObj.width, h: metaObj.height, size: sizeStr });
      return;
    }
    slot.meta.textContent = imageUrl ? imageUrl.split('/').pop() : '';
    if (slot.img && imageUrl) {
      const onLoad = () => {
        if (slot.img.naturalWidth && slot.img.naturalHeight && (!metaObj || !metaObj.width)) {
          slot.meta.textContent = `${slot.img.naturalWidth} × ${slot.img.naturalHeight} px`;
        }
      };
      if (slot.img.complete && slot.img.naturalWidth) onLoad();
      else slot.img.addEventListener('load', onLoad, { once: true });
    }
  }

  function syncProjectDropzones() {
    uploadSlots.before.img.src = resolveUrl(projModalState.beforeImageUrl);
    updateSlotMetaLabel('before', projModalState.beforeImageUrl, projModalState.imageMeta?.before);
    if (uploadSlots.before.resetBtn) {
      uploadSlots.before.resetBtn.hidden = projModalState.beforeImageUrl === projModalState.originalBeforeUrl;
    }

    uploadSlots.after.img.src = resolveUrl(projModalState.afterImageUrl);
    updateSlotMetaLabel('after', projModalState.afterImageUrl, projModalState.imageMeta?.after);
    if (uploadSlots.after.resetBtn) {
      uploadSlots.after.resetBtn.hidden = projModalState.afterImageUrl === projModalState.originalAfterUrl;
    }

    const effectiveThumb = projModalState.thumbImageUrl || projModalState.afterImageUrl;
    uploadSlots.thumb.img.src = resolveUrl(effectiveThumb);
    updateSlotMetaLabel(
      'thumb',
      projModalState.thumbImageUrl || '',
      projModalState.thumbImageUrl ? projModalState.imageMeta?.thumb : null
    );
    uploadSlots.thumb.clearBtn.hidden = !projModalState.thumbImageUrl;
  }

  function syncProjectLangInputs() {
    const loc = projModalState.i18n[projModalState.modalLang] || {};
    projLangFieldsWrap.setAttribute('dir', projModalState.modalLang === 'fa' ? 'rtl' : 'ltr');

    bpInputs.cat.value = loc.cat || '';
    bpInputs.meta.value = loc.meta || '';
    bpInputs.title.value = loc.title || '';
    bpInputs.desc.value = loc.desc || '';
    bpInputs.altBefore.value = loc.altBefore || '';
    bpInputs.altAfter.value = loc.altAfter || '';
    bpInputs.beforeLabel.value = loc.beforeLabel || '';
    bpInputs.afterLabel.value = loc.afterLabel || '';
    bpInputs.aboveText.value = loc.aboveText || '';
    bpInputs.belowText.value = loc.belowText || '';
    bpInputs.ctaText.value = loc.ctaText || '';
    bpInputs.ctaSubtext.value = loc.ctaSubtext || '';
    bpInputs.ctaUrl.value = loc.ctaUrl || '';

    projLangTabs.forEach((tab) => {
      const l = tab.getAttribute('data-modal-lang');
      tab.classList.toggle('is-active', l === projModalState.modalLang);
      const dot = tab.querySelector('.cms-lang-dot');
      if (dot) {
        const lObj = projModalState.i18n[l];
        const ok = Boolean(lObj?.title?.trim() && lObj?.desc?.trim());
        dot.classList.toggle('is-complete', ok);
        dot.classList.toggle('is-incomplete', !ok);
      }
    });
  }

  function saveProjectLangInputsToDraft() {
    projModalState.i18n[projModalState.modalLang] = {
      cat: bpInputs.cat.value.trim(),
      meta: bpInputs.meta.value.trim(),
      title: bpInputs.title.value.trim(),
      desc: bpInputs.desc.value.trim(),
      altBefore: bpInputs.altBefore.value.trim(),
      altAfter: bpInputs.altAfter.value.trim(),
      beforeLabel: bpInputs.beforeLabel.value.trim(),
      afterLabel: bpInputs.afterLabel.value.trim(),
      aboveText: bpInputs.aboveText.value.trim(),
      belowText: bpInputs.belowText.value.trim(),
      ctaText: bpInputs.ctaText.value.trim(),
      ctaSubtext: bpInputs.ctaSubtext.value.trim(),
      ctaUrl: bpInputs.ctaUrl.value.trim()
    };
  }

  function openProjectModal(projectId, opts) {
    const p = state.projects.find((item) => item.id === projectId);
    if (!p) return;

    projErrorEl.hidden = true;
    Object.keys(uploadSlots).forEach((s) => {
      uploadSlots[s].progress.hidden = true;
    });

    projModalState = {
      editingId: p.id,
      expectedVersion: p.version,
      projectNumber: p.projectNumber,
      originalBeforeUrl: p.beforeImageUrl,
      originalAfterUrl: p.afterImageUrl,
      originalThumbUrl: p.thumbImageUrl || '',
      beforeImageUrl: p.beforeImageUrl,
      afterImageUrl: p.afterImageUrl,
      thumbImageUrl: p.thumbImageUrl || '',
      imageMeta: deepClone(p.imageMeta || {}),
      originalImageMeta: deepClone(p.imageMeta || {}),
      i18n: deepClone(p.i18n || { nl: {}, en: {}, fa: {} }),
      modalLang: state.previewLang || 'nl',
      uploadingSlot: null
    };

    projModalTitle.textContent = t('baProjectModalTitle', { num: pad2(p.projectNumber) });
    projNumberInput.value = String(p.projectNumber || 1);
    projOrderInput.value = String(p.displayOrder || 1);
    projVisibleInput.checked = Boolean(p.isVisible);

    syncProjectDropzones();
    syncProjectLangInputs();
    admin().setDirty('ba-project', false);
    projModal.hidden = false;

    const focusTarget = opts && opts.focusTarget;
    let focusEl = bpInputs.title;
    if (focusTarget === 'before') focusEl = uploadSlots.before.pickBtn;
    else if (focusTarget === 'after') focusEl = uploadSlots.after.pickBtn;

    if (focusEl) {
      setTimeout(() => {
        focusEl.focus();
        focusEl.classList.remove('cms-field-highlight');
        void focusEl.offsetWidth;
        focusEl.classList.add('cms-field-highlight');
      }, 40);
    }
  }

  async function handleSlotUpload(slotName, file) {
    if (!file || projModalState.uploadingSlot) return;
    const slot = uploadSlots[slotName];
    if (!slot) return;

    projErrorEl.hidden = true;
    projModalState.uploadingSlot = slotName;
    slot.pickBtn.disabled = true;
    slot.progress.hidden = false;
    slot.progressBar.style.width = '0%';
    slot.progressText.textContent = t('uploadUploading', { pct: 0 });

    try {
      const asset = await admin().uploadImage(file, `ba-${slotName}`, (pct) => {
        slot.progressBar.style.width = `${pct}%`;
        slot.progressText.textContent = t('uploadUploading', { pct });
      });

      const metaRecord = {
        assetId: asset.id,
        width: asset.width,
        height: asset.height,
        byteSize: asset.byteSize,
        mimeType: asset.mimeType,
        originalName: asset.originalName
      };

      if (slotName === 'before') {
        projModalState.beforeImageUrl = asset.url;
        projModalState.imageMeta.before = metaRecord;
      } else if (slotName === 'after') {
        projModalState.afterImageUrl = asset.url;
        projModalState.imageMeta.after = metaRecord;
      } else {
        projModalState.thumbImageUrl = asset.url;
        projModalState.imageMeta.thumb = metaRecord;
      }

      syncProjectDropzones();
      admin().setDirty('ba-project', true);
      admin().showToast('success', t('uploadSuccess'));
    } catch (err) {
      projErrorEl.textContent = err.message || t('uploadFailed');
      projErrorEl.hidden = false;
    } finally {
      projModalState.uploadingSlot = null;
      slot.pickBtn.disabled = false;
      setTimeout(() => {
        slot.progress.hidden = true;
      }, 650);
      slot.input.value = '';
    }
  }

  ['before', 'after', 'thumb'].forEach((slotName) => {
    const slot = uploadSlots[slotName];
    slot.pickBtn.addEventListener('click', () => slot.input.click());
    slot.input.addEventListener('change', () => {
      if (slot.input.files && slot.input.files[0]) {
        handleSlotUpload(slotName, slot.input.files[0]);
      }
    });
    slot.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      slot.dropzone.classList.add('is-dragover');
    });
    slot.dropzone.addEventListener('dragleave', () => {
      slot.dropzone.classList.remove('is-dragover');
    });
    slot.dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      slot.dropzone.classList.remove('is-dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleSlotUpload(slotName, file);
    });
  });

  if (uploadSlots.before.resetBtn) {
    uploadSlots.before.resetBtn.addEventListener('click', () => {
      projModalState.beforeImageUrl = projModalState.originalBeforeUrl;
      projModalState.imageMeta.before = deepClone(projModalState.originalImageMeta?.before || {});
      syncProjectDropzones();
    });
  }

  if (uploadSlots.after.resetBtn) {
    uploadSlots.after.resetBtn.addEventListener('click', () => {
      projModalState.afterImageUrl = projModalState.originalAfterUrl;
      projModalState.imageMeta.after = deepClone(projModalState.originalImageMeta?.after || {});
      syncProjectDropzones();
    });
  }

  uploadSlots.thumb.clearBtn.addEventListener('click', () => {
    projModalState.thumbImageUrl = '';
    if (projModalState.imageMeta) delete projModalState.imageMeta.thumb;
    syncProjectDropzones();
    admin().setDirty('ba-project', true);
  });

  projLangTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      saveProjectLangInputsToDraft();
      projModalState.modalLang = tab.getAttribute('data-modal-lang') || 'nl';
      syncProjectLangInputs();
    });
  });

  projForm.addEventListener('input', () => {
    saveProjectLangInputsToDraft();
    admin().setDirty('ba-project', true);
    projLangTabs.forEach((tab) => {
      const l = tab.getAttribute('data-modal-lang');
      const dot = tab.querySelector('.cms-lang-dot');
      if (dot && projModalState.i18n?.[l]) {
        const lObj = projModalState.i18n[l];
        const ok = Boolean(lObj?.title?.trim() && lObj?.desc?.trim());
        dot.classList.toggle('is-complete', ok);
        dot.classList.toggle('is-incomplete', !ok);
      }
    });
  });
  projForm.addEventListener('change', () => admin().setDirty('ba-project', true));

  projForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (projModalState.uploadingSlot) return;
    projErrorEl.hidden = true;
    saveProjectLangInputsToDraft();

    if (!projModalState.beforeImageUrl || !projModalState.afterImageUrl) {
      projErrorEl.textContent = t('validationBothBaImages');
      projErrorEl.hidden = false;
      return;
    }

    const hasTitle = LANGS.some((l) => Boolean(projModalState.i18n[l]?.title?.trim()));
    if (!hasTitle) {
      projErrorEl.textContent = t('validationTitleRequired');
      projErrorEl.hidden = false;
      return;
    }

    const payload = {
      expectedVersion: projModalState.expectedVersion,
      projectNumber: Math.max(1, Math.min(99, Number(projNumberInput.value) || projModalState.projectNumber || 1)),
      displayOrder: Math.max(1, Number(projOrderInput.value) || 1),
      isVisible: projVisibleInput.checked,
      beforeImageUrl: projModalState.beforeImageUrl,
      afterImageUrl: projModalState.afterImageUrl,
      thumbImageUrl: projModalState.thumbImageUrl || '',
      imageMeta: projModalState.imageMeta,
      i18n: projModalState.i18n
    };

    projSaveBtn.disabled = true;
    projSaveBtn.textContent = t('saving');

    const res = await admin().apiFetch(`/api/admin/before-after/projects/${encodeURIComponent(projModalState.editingId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    projSaveBtn.disabled = false;
    projSaveBtn.textContent = t('saveChanges');

    if (!res.ok || !res.data.success) {
      projErrorEl.textContent = res.data.error || t('errorGeneric');
      projErrorEl.hidden = false;
      return;
    }

    const idx = state.projects.findIndex((item) => item.id === projModalState.editingId);
    if (idx >= 0) {
      state.projects[idx] = {
        ...state.projects[idx],
        ...res.data.project
      };
    }

    state.activeProjectId = res.data.project.id;
    admin().setDirty('ba-project', false);
    projModal.hidden = true;
    renderAll();
    admin().showToast('success', t('baSavedProject', { num: pad2(res.data.project.projectNumber) }));
  });

  function confirmRestoreProject(proj, closeProjectModalOnDone) {
    if (!proj) return;
    const numStr = pad2(proj.projectNumber);
    admin().openConfirmDialog(
      t('baRestoreProjectTitle', { num: numStr }),
      t('baRestoreProjectMsg', { num: numStr }),
      async () => {
        const res = await admin().apiFetch(`/api/admin/before-after/projects/${encodeURIComponent(proj.id)}/restore`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope: 'all' })
        });
        if (!res.ok || !res.data.success) {
          admin().showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        const idx = state.projects.findIndex((item) => item.id === proj.id);
        if (idx >= 0) {
          state.projects[idx] = res.data.project;
        }
        if (closeProjectModalOnDone) {
          admin().setDirty('ba-project', false);
          projModal.hidden = true;
        }
        renderAll();
        admin().showToast('success', t('baRestoredProject', { num: pad2(res.data.project.projectNumber) }));
      }
    );
  }

  projRestoreBtn.addEventListener('click', () => {
    const p = state.projects.find((item) => item.id === projModalState.editingId);
    confirmRestoreProject(p, true);
  });

  // =========================================================================
  // PREVIEW PENCIL PINS & TOOLBAR WIRING
  // =========================================================================
  siteLangButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = btn.getAttribute('data-ba-site-lang');
      if (!LANGS.includes(nextLang)) return;
      state.previewLang = nextLang;
      renderAll();
    });
  });

  document.querySelectorAll('#cmsSectionBeforeAfter [data-ba-edit]').forEach((pin) => {
    pin.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = pin.getAttribute('data-ba-edit');
      if (target === 'chrome') {
        openChromeModal();
        return;
      }
      const activeProj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
      if (!activeProj) return;
      if (target === 'project-before') {
        openProjectModal(activeProj.id, { focusTarget: 'before' });
      } else if (target === 'project-after') {
        openProjectModal(activeProj.id, { focusTarget: 'after' });
      } else {
        openProjectModal(activeProj.id, { focusTarget: 'text' });
      }
    });
  });

  if (editChromeBtn) editChromeBtn.addEventListener('click', openChromeModal);
  if (editActiveBtn) {
    editActiveBtn.addEventListener('click', () => {
      const activeProj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
      if (activeProj) openProjectModal(activeProj.id, { focusTarget: 'text' });
    });
  }
  if (restoreActiveBtn) {
    restoreActiveBtn.addEventListener('click', () => {
      const activeProj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
      if (activeProj) confirmRestoreProject(activeProj, false);
    });
  }

  if (restoreAllBtn) {
    restoreAllBtn.addEventListener('click', () => {
      admin().openConfirmDialog(
        t('baRestoreAllTitle'),
        t('baRestoreAllMsg'),
        async () => {
          const res = await admin().apiFetch('/api/admin/before-after/restore-all', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          if (!res.ok || !res.data.success) {
            admin().showToast('error', res.data.error || t('errorGeneric'));
            return;
          }
          await loadBeforeAfter();
          admin().showToast('success', t('baRestoredAll'));
        }
      );
    });
  }

  // Register section lifecycle with core controller
  function registerWithCore() {
    if (!window.KlaproosAdmin) return;
    window.KlaproosAdmin.registerSection('before-after', {
      onShow: async (shouldReload) => {
        if (shouldReload || !state.loaded) {
          await loadBeforeAfter();
        } else {
          renderAll();
        }
      },
      onRefresh: async () => {
        await loadBeforeAfter();
      },
      onUiLangChange: () => {
        if (state.loaded) renderProjectsGrid();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', registerWithCore);
  } else {
    registerWithCore();
  }
})();
