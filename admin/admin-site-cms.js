/* ==========================================================================
   KLAPROOS INTERIEUR — Full Studio Site CMS Module
   - Dashboard Overview & Snapshot Export
   - Pages & Visual Section Editor (Draft/Publish/Compare/Restore/Reorder/Custom)
   - Bound Collections CRUD (Process, Approach, Milestones, Pillars, Services, FAQs, Exclusions)
   - Responsive Live Preview Modal (Desktop 1440 / Tablet 768 / Mobile 375 · Draft vs Live)
   - Global Settings Editor (Identity, Header, Footer, Contact, Widget, Forms)
   - SEO & OpenGraph Manager with Live Google SERP Preview & Char Counters
   - Centralized Media Library + Interactive Focal Point Inspector + Orphan Cleanup + Shared Picker
   - History Workspace (Revision History Restore, Database Backups, Leads & Newsletter, Audit Log)
   ========================================================================== */
(function (global) {
  'use strict';

  var Admin = null;
  var I18n = null;
  var LANGS = ['nl', 'en', 'fa'];
  var PAGE_KEYS = ['home', 'about', 'service', 'consultation'];
  var GLOBAL_KEYS = ['site_identity', 'header_nav', 'footer', 'contact_info', 'floating_widget', 'forms'];

  function t(key, vars) {
    return Admin ? Admin.t(key, vars) : key;
  }

  function deepClone(obj) {
    return obj ? JSON.parse(JSON.stringify(obj)) : {};
  }

  function resolveUrl(u) {
    return Admin ? Admin.resolvePublicAssetUrl(u) : u;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setDir(node, lang) {
    if (!node) return;
    node.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
  }

  // =========================================================================
  // STATE
  // =========================================================================
  var dashState = null;

  var activePageKey = 'home';
  var pagesState = null; // { page, sections, deletedSections, collections, templates }
  var selectedSectionId = null;
  var sectionDraft = null;
  var sectionLang = 'nl';
  var compareVisible = false;

  var globalsList = [];
  var activeGlobalKey = 'site_identity';
  var globalDraft = null;
  var globalLang = 'nl';

  var seoPagesList = [];
  var activeSeoPageKey = 'home';
  var seoDraft = null;
  var seoLang = 'nl';

  var mediaState = { items: [], folders: [], orphans: null };
  var activeMediaPickerCb = null;
  var inspectingMediaItem = null;
  var inspectorFocal = { x: 50, y: 50 };

  var editingColContext = null; // { collectionKey, itemId, version }
  var colDraft = null;
  var colLang = 'nl';

  var activeHistorySubtab = 'revisions';

  var previewState = {
    pageKey: 'home',
    lang: 'nl',
    mode: 'draft',
    viewport: 'desktop'
  };

  // =========================================================================
  // 1. DASHBOARD OVERVIEW
  // =========================================================================
  async function loadDashboardOverview() {
    var res = await Admin.apiFetch('/api/admin/site-cms/dashboard');
    if (!res.ok || !res.data.success) return;
    dashState = res.data;
    renderDashboardOverview();
  }

  function renderDashboardOverview() {
    if (!dashState) return;
    var s = dashState.stats || {};
    var setTxt = function (id, val) {
      var node = document.getElementById(id);
      if (node) node.textContent = String(val);
    };
    setTxt('cmsDashKpiPages', s.pagesCount || 0);
    setTxt('cmsDashKpiSections', s.sectionsCount || 0);
    setTxt('cmsDashKpiCols', s.collectionsCount || 0);
    setTxt('cmsDashKpiMedia', s.totalMediaCount || 0);
    setTxt('cmsDashKpiUnpub', s.unpublishedTotal || 0);
    setTxt('cmsDashKpiComp', (s.translationCompletenessPct != null ? s.translationCompletenessPct : 100) + '%');

    var healthGrid = document.getElementById('cmsDashPagesHealth');
    if (healthGrid) {
      healthGrid.textContent = '';
      (dashState.pages || []).forEach(function (pg) {
        var card = el('div', 'cms-health-card');
        var head = el('div', 'cms-health-card__head');
        var pageTitleKey = 'page' + pg.pageKey.charAt(0).toUpperCase() + pg.pageKey.slice(1);
        head.appendChild(el('span', null, t(pageTitleKey) + ' (' + pg.slug + ')'));
        var totalDirty = (pg.hasUnpublishedChanges ? 1 : 0) + (pg.unpublishedSectionCount || 0);
        var badge = el(
          'span',
          totalDirty > 0 ? 'cms-badge cms-badge--warn' : 'cms-badge cms-badge--ok',
          totalDirty > 0 ? t('dashDraftPending', { n: totalDirty }) : t('dashAllSynced')
        );
        head.appendChild(badge);
        card.appendChild(head);

        var meta = el('div', 'adm-customer-city', pg.sectionCount + ' ' + t('dashSectionsCount').toLowerCase());
        card.appendChild(meta);

        var actions = el('div', 'cms-item-card__actions');
        var editBtn = el('button', 'adm-act-btn', t('btnEdit'));
        editBtn.type = 'button';
        editBtn.addEventListener('click', function () {
          activePageKey = pg.pageKey;
          selectedSectionId = null;
          Admin.activateSection('pages');
        });
        actions.appendChild(editBtn);

        if (totalDirty > 0) {
          var pubBtn = el('button', 'adm-act-btn adm-act-btn--approve', t('pagesPublishAll'));
          pubBtn.type = 'button';
          pubBtn.addEventListener('click', async function () {
            var pRes = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(pg.pageKey) + '/publish', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            if (!pRes.ok || !pRes.data.success) {
              Admin.showToast('error', pRes.data.error || t('errorGeneric'));
              return;
            }
            Admin.showToast('success', t('pagesPublishSuccess'));
            loadDashboardOverview();
          });
          actions.appendChild(pubBtn);
        }

        card.appendChild(actions);
        healthGrid.appendChild(card);
      });
    }

    var recentBody = document.getElementById('cmsDashRecentBody');
    if (recentBody) {
      recentBody.textContent = '';
      var versions = dashState.recentVersions || [];
      if (!versions.length) {
        var trEmpty = el('tr');
        var tdEmpty = el('td', 'adm-table-empty', t('historyEmpty'));
        tdEmpty.colSpan = 4;
        trEmpty.appendChild(tdEmpty);
        recentBody.appendChild(trEmpty);
      } else {
        versions.forEach(function (v) {
          var tr = el('tr');
          tr.appendChild(el('td', null, Admin.formatDate(v.createdAt)));
          tr.appendChild(el('td', null, v.action));
          tr.appendChild(el('td', null, v.summary || (v.entityType + ':' + v.entityId)));
          var tdAct = el('td');
          var resBtn = el('button', 'adm-act-btn', t('historyRestoreBtn'));
          resBtn.type = 'button';
          resBtn.addEventListener('click', function () { confirmRestoreVersion(v); });
          tdAct.appendChild(resBtn);
          tr.appendChild(tdAct);
          recentBody.appendChild(tr);
        });
      }
    }
  }

  // =========================================================================
  // 2. PAGES & VISUAL SECTION EDITOR + COLLECTIONS + RESPONSIVE PREVIEW
  // =========================================================================
  async function loadPageWorkspace(pageKey) {
    if (pageKey) activePageKey = pageKey;
    document.querySelectorAll('#cmsPagesTabs [data-site-page]').forEach(function (btn) {
      var match = btn.getAttribute('data-site-page') === activePageKey;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    });

    var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(activePageKey));
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    pagesState = res.data;

    // Select active section cleanly
    var ordered = getOrderedActiveSections();
    var stillExists = ordered.find(function (s) { return s.id === selectedSectionId; });
    if (!stillExists) {
      selectedSectionId = ordered.length ? ordered[0].id : null;
    }
    loadActiveSectionIntoDraft();
    renderSectionsSidebar();
    renderSectionInspector();
    renderBoundCollections();
  }

  function getOrderedActiveSections() {
    if (!pagesState || !pagesState.sections) return [];
    var order = (pagesState.page && pagesState.page.sectionOrderDraft) || [];
    var idxMap = new Map(order.map(function (k, i) { return [k, i]; }));
    return pagesState.sections.slice().sort(function (a, b) {
      var ia = idxMap.has(a.sectionKey) ? idxMap.get(a.sectionKey) : 999 + a.displayOrder;
      var ib = idxMap.has(b.sectionKey) ? idxMap.get(b.sectionKey) : 999 + b.displayOrder;
      return ia - ib;
    });
  }

  function loadActiveSectionIntoDraft() {
    Admin.setDirty('pageSection', false);
    compareVisible = false;
    var sec = (pagesState && pagesState.sections || []).find(function (s) { return s.id === selectedSectionId; });
    if (!sec) {
      sectionDraft = null;
      return;
    }
    sectionDraft = deepClone({
      id: sec.id,
      pageKey: sec.pageKey,
      sectionKey: sec.sectionKey,
      sectionType: sec.sectionType,
      titleLabel: sec.titleLabel,
      isVisibleDraft: sec.isVisibleDraft,
      isVisiblePublished: sec.isVisiblePublished,
      isCore: sec.isCore,
      hasUnpublishedChanges: sec.hasUnpublishedChanges,
      version: sec.version,
      draft: sec.draft || {},
      published: sec.published || {}
    });
    if (!sectionDraft.draft.i18n) sectionDraft.draft.i18n = { nl: {}, en: {}, fa: {} };
    LANGS.forEach(function (l) {
      if (!sectionDraft.draft.i18n[l]) sectionDraft.draft.i18n[l] = {};
    });
  }

  function renderSectionsSidebar() {
    var listEl = document.getElementById('cmsPagesSectionList');
    var delWrap = document.getElementById('cmsPagesDeletedWrap');
    var delList = document.getElementById('cmsPagesDeletedList');
    if (!listEl) return;

    listEl.textContent = '';
    var ordered = getOrderedActiveSections();

    ordered.forEach(function (sec, idx) {
      var row = el('div', 'cms-sec-row' + (sec.id === selectedSectionId ? ' is-active' : '') + (!sec.isVisibleDraft ? ' is-hidden-sec' : ''));
      row.addEventListener('click', function () {
        if (sec.id === selectedSectionId) return;
        var selectFn = function () {
          selectedSectionId = sec.id;
          loadActiveSectionIntoDraft();
          renderSectionsSidebar();
          renderSectionInspector();
        };
        if (Admin.hasUnsavedChanges()) {
          Admin.openConfirmDialog(t('unsavedChangesTitle'), t('unsavedChangesMsg'), selectFn);
        } else {
          selectFn();
        }
      });

      var top = el('div', 'cms-sec-row__top');
      top.appendChild(el('span', 'cms-sec-row__title', sec.titleLabel || sec.sectionKey));
      var badgeCls = sec.hasUnpublishedChanges ? 'cms-badge cms-badge--warn' : 'cms-badge cms-badge--ok';
      top.appendChild(el('span', badgeCls, sec.hasUnpublishedChanges ? t('secStatusDraft') : t('secStatusPublished')));
      row.appendChild(top);

      var meta = el('div', 'cms-sec-row__meta');
      meta.appendChild(el('span', null, sec.sectionType + ' · #' + (idx + 1)));
      if (!sec.isVisibleDraft) meta.appendChild(el('span', 'cms-badge cms-badge--muted', t('galleryHidden')));
      row.appendChild(meta);

      var act = el('div', 'cms-sec-row__actions');
      var stop = function (fn) {
        return function (e) {
          e.stopPropagation();
          fn();
        };
      };

      var upBtn = el('button', 'cms-mini-btn', t('pagesMoveUp'));
      upBtn.type = 'button';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', stop(function () { movePageSection(idx, -1); }));

      var dnBtn = el('button', 'cms-mini-btn', t('pagesMoveDown'));
      dnBtn.type = 'button';
      dnBtn.disabled = idx === ordered.length - 1;
      dnBtn.addEventListener('click', stop(function () { movePageSection(idx, 1); }));

      var visBtn = el('button', 'cms-mini-btn', sec.isVisibleDraft ? t('pagesHideSection') : t('pagesShowSection'));
      visBtn.type = 'button';
      visBtn.addEventListener('click', stop(function () { toggleSectionVisible(sec); }));

      var dupBtn = el('button', 'cms-mini-btn', t('pagesDuplicate'));
      dupBtn.type = 'button';
      dupBtn.addEventListener('click', stop(function () { duplicatePageSection(sec); }));

      var delBtn = el('button', 'cms-mini-btn cms-mini-btn--danger', t('pagesDeleteSection'));
      delBtn.type = 'button';
      delBtn.addEventListener('click', stop(function () { confirmDeletePageSection(sec); }));

      act.append(upBtn, dnBtn, visBtn, dupBtn, delBtn);
      row.appendChild(act);
      listEl.appendChild(row);
    });

    var deleted = (pagesState && pagesState.deletedSections) || [];
    if (delWrap && delList) {
      delWrap.hidden = deleted.length === 0;
      delList.textContent = '';
      deleted.forEach(function (sec) {
        var row = el('div', 'cms-sec-row is-hidden-sec');
        var top = el('div', 'cms-sec-row__top');
        top.appendChild(el('span', 'cms-sec-row__title', sec.titleLabel || sec.sectionKey));
        var restoreBtn = el('button', 'adm-act-btn adm-act-btn--approve', t('pagesRestoreDeleted'));
        restoreBtn.type = 'button';
        restoreBtn.addEventListener('click', async function () {
          var res = await Admin.apiFetch('/api/admin/site-cms/sections/' + encodeURIComponent(sec.id) + '/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scope: 'undelete' })
          });
          if (!res.ok || !res.data.success) {
            Admin.showToast('error', res.data.error || t('errorGeneric'));
            return;
          }
          Admin.showToast('success', t('secRestoredMsg'));
          loadPageWorkspace();
        });
        top.appendChild(restoreBtn);
        row.appendChild(top);
        delList.appendChild(row);
      });
    }
  }

  async function movePageSection(index, delta) {
    var ordered = getOrderedActiveSections();
    var target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    var keys = ordered.map(function (s) { return s.sectionKey; });
    var tmp = keys[target];
    keys[target] = keys[index];
    keys[index] = tmp;

    var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(activePageKey) + '/order', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order: keys,
        expectedVersion: pagesState && pagesState.page ? pagesState.page.version : undefined
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.showToast('success', t('orderSaved'));
    loadPageWorkspace();
  }

  async function toggleSectionVisible(sec) {
    var res = await Admin.apiFetch('/api/admin/site-cms/sections/' + encodeURIComponent(sec.id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'saveDraft',
        isVisibleDraft: !sec.isVisibleDraft,
        expectedVersion: sec.version
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.showToast('success', t('secSavedDraftMsg'));
    loadPageWorkspace();
  }

  async function duplicatePageSection(sec) {
    var res = await Admin.apiFetch('/api/admin/site-cms/sections/' + encodeURIComponent(sec.id) + '/duplicate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    selectedSectionId = res.data.section ? res.data.section.id : selectedSectionId;
    Admin.showToast('success', t('secSavedDraftMsg'));
    loadPageWorkspace();
  }

  function confirmDeletePageSection(sec) {
    Admin.openConfirmDialog(
      t('pagesDeleteSectionConfirmTitle'),
      t('pagesDeleteSectionConfirmMsg', { name: sec.titleLabel || sec.sectionKey }),
      async function () {
        var res = await Admin.apiFetch('/api/admin/site-cms/sections/' + encodeURIComponent(sec.id), { method: 'DELETE' });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        if (selectedSectionId === sec.id) selectedSectionId = null;
        Admin.showToast('success', t('pagesDeleteSection'));
        loadPageWorkspace();
      }
    );
  }

  function createImagePickerControl(labelText, currentUrl, onChange) {
    var field = el('div', 'adm-field');
    field.appendChild(el('label', 'adm-label', labelText));
    var row = el('div', 'cms-img-picker-row');
    var img = el('img', 'cms-img-picker-thumb');
    img.src = resolveUrl(currentUrl || '/img/hero.webp');
    img.alt = '';
    if (!currentUrl) img.style.opacity = '0.3';

    var pathSpan = el('span', 'adm-customer-city', currentUrl || '—');
    pathSpan.style.flex = '1';
    pathSpan.style.wordBreak = 'break-all';
    pathSpan.dir = 'ltr';

    var pickBtn = el('button', 'adm-btn adm-btn--secondary', t('secPickFromMedia'));
    pickBtn.type = 'button';
    pickBtn.addEventListener('click', function () {
      openMediaPicker(function (pickedUrl) {
        onChange(pickedUrl);
        img.src = resolveUrl(pickedUrl || '/img/hero.webp');
        img.style.opacity = pickedUrl ? '1' : '0.3';
        pathSpan.textContent = pickedUrl || '—';
      });
    });

    var clrBtn = el('button', 'adm-btn adm-btn--ghost', t('secClearImage'));
    clrBtn.type = 'button';
    clrBtn.hidden = !currentUrl;
    clrBtn.addEventListener('click', function () {
      onChange('');
      img.src = resolveUrl('/img/hero.webp');
      img.style.opacity = '0.3';
      pathSpan.textContent = '—';
      clrBtn.hidden = true;
    });

    row.append(img, pathSpan, pickBtn, clrBtn);
    field.appendChild(row);
    return field;
  }

  function createRichTextareaField(labelText, value, onInput) {
    var field = el('div', 'adm-field');
    field.appendChild(el('label', 'adm-label', labelText));
    var wrap = el('div', 'cms-rte-wrap');
    var tb = el('div', 'cms-rte-toolbar');
    var ta = el('textarea', 'cms-rte-textarea');
    ta.rows = 4;
    ta.value = value || '';

    var wrapSelection = function (before, after) {
      var start = ta.selectionStart || 0;
      var end = ta.selectionEnd || 0;
      var sel = ta.value.slice(start, end) || 'Text';
      var nextVal = ta.value.slice(0, start) + before + sel + after + ta.value.slice(end);
      ta.value = nextVal;
      onInput(nextVal);
      ta.focus();
    };

    var btns = [
      { lbl: t('secRichBold'), fn: function () { wrapSelection('<strong>', '</strong>'); } },
      { lbl: t('secRichItalic'), fn: function () { wrapSelection('<em>', '</em>'); } },
      { lbl: t('secRichParagraph'), fn: function () { wrapSelection('<p>', '</p>'); } },
      { lbl: t('secRichList'), fn: function () { wrapSelection('<ul><li>', '</li></ul>'); } },
      {
        lbl: t('secRichLink'),
        fn: function () {
          var start = ta.selectionStart || 0;
          var end = ta.selectionEnd || 0;
          var sel = ta.value.slice(start, end) || 'Link';
          var href = '/consultation.html';
          wrapSelection('<a href="' + href + '">', '</a>');
        }
      }
    ];

    btns.forEach(function (b) {
      var button = el('button', 'cms-rte-btn', b.lbl);
      button.type = 'button';
      button.addEventListener('click', b.fn);
      tb.appendChild(button);
    });

    ta.addEventListener('input', function () {
      onInput(ta.value);
    });

    wrap.append(tb, ta);
    field.appendChild(wrap);
    return field;
  }

  function collectSectionFieldKeys() {
    var keys = new Set();
    var i18n = (sectionDraft && sectionDraft.draft && sectionDraft.draft.i18n) || {};
    LANGS.forEach(function (l) {
      if (i18n[l] && typeof i18n[l] === 'object') {
        Object.keys(i18n[l]).forEach(function (k) { keys.add(k); });
      }
    });
    if (keys.size === 0) {
      ['eyebrow', 'title', 'subtitle', 'lead', 'bodyHtml', 'ctaText', 'ctaUrl'].forEach(function (k) { keys.add(k); });
    }
    return Array.from(keys);
  }

  function renderSectionInspector() {
    var container = document.getElementById('cmsSectionInspectorBody');
    if (!container) return;
    container.textContent = '';

    if (!sectionDraft) {
      container.appendChild(el('p', 'adm-panel__sub', t('pagesSelectPrompt')));
      return;
    }

    // Header Bar
    var head = el('div', 'adm-panel__head');
    var titleWrap = el('div');
    titleWrap.appendChild(el('h2', null, sectionDraft.titleLabel || sectionDraft.sectionKey));
    var subMeta = el('div', 'adm-customer-city', sectionDraft.sectionKey + ' · v' + sectionDraft.version);
    titleWrap.appendChild(subMeta);

    var rightHead = el('div', 'cms-modal__foot-right');
    rightHead.appendChild(el(
      'span',
      sectionDraft.hasUnpublishedChanges ? 'cms-badge cms-badge--warn' : 'cms-badge cms-badge--ok',
      sectionDraft.hasUnpublishedChanges ? t('secStatusDraft') : t('secStatusPublished')
    ));
    var cmpBtn = el('button', 'adm-btn adm-btn--secondary', compareVisible ? t('secCompareClose') : t('secCompareToggle'));
    cmpBtn.type = 'button';
    cmpBtn.addEventListener('click', function () {
      compareVisible = !compareVisible;
      renderSectionInspector();
    });
    rightHead.appendChild(cmpBtn);
    head.append(titleWrap, rightHead);
    container.appendChild(head);

    if (compareVisible) {
      var cmpGrid = el('div', 'cms-compare-grid');
      var makeCol = function (title, data) {
        var col = el('div', 'cms-compare-col');
        col.appendChild(el('h4', null, title));
        var pre = el('pre', 'cms-compare-pre', JSON.stringify(data || {}, null, 2));
        col.appendChild(pre);
        return col;
      };
      cmpGrid.append(
        makeCol(t('secCompareDraft'), sectionDraft.draft),
        makeCol(t('secComparePublished'), sectionDraft.published),
        makeCol(t('secCompareBaseline'), { note: sectionDraft.isCore ? t('secRestoreSection') : 'Custom section' })
      );
      container.appendChild(cmpGrid);
    }

    // Structural Settings (Title label, Visibility, Theme, Image Side, Section Images)
    var topGrid = el('div', 'adm-form-grid');
    var lblField = el('div', 'adm-field');
    lblField.appendChild(el('label', 'adm-label', t('secTitleLabelField')));
    var lblInput = el('input', 'adm-input');
    lblInput.type = 'text';
    lblInput.value = sectionDraft.titleLabel || '';
    lblInput.addEventListener('input', function () {
      sectionDraft.titleLabel = lblInput.value;
      Admin.setDirty('pageSection', true);
    });
    lblField.appendChild(lblInput);
    topGrid.appendChild(lblField);

    var visField = el('div', 'adm-field cms-field-center-check');
    var visLbl = el('label', 'adm-checkbox');
    var visCb = el('input');
    visCb.type = 'checkbox';
    visCb.checked = Boolean(sectionDraft.isVisibleDraft);
    visCb.addEventListener('change', function () {
      sectionDraft.isVisibleDraft = visCb.checked;
      Admin.setDirty('pageSection', true);
    });
    visLbl.append(visCb, el('span', null, t('secVisibleLabel')));
    visField.appendChild(visLbl);
    topGrid.appendChild(visField);
    container.appendChild(topGrid);

    if (sectionDraft.draft.styleTone !== undefined || sectionDraft.sectionType === 'editorial_banner') {
      var toneGrid = el('div', 'adm-form-grid');
      var toneField = el('div', 'adm-field');
      toneField.appendChild(el('label', 'adm-label', t('secStyleToneField')));
      var toneSel = el('select', 'adm-select');
      [
        { v: 'paper', l: t('secTonePaper') },
        { v: 'dark', l: t('secToneDark') }
      ].forEach(function (opt) {
        var o = el('option', null, opt.l);
        o.value = opt.v;
        toneSel.appendChild(o);
      });
      toneSel.value = sectionDraft.draft.styleTone || 'paper';
      toneSel.addEventListener('change', function () {
        sectionDraft.draft.styleTone = toneSel.value;
        Admin.setDirty('pageSection', true);
      });
      toneField.appendChild(toneSel);
      toneGrid.appendChild(toneField);

      if (sectionDraft.draft.imageSide !== undefined || sectionDraft.sectionType === 'split_feature') {
        var sideField = el('div', 'adm-field');
        sideField.appendChild(el('label', 'adm-label', t('secImageSideField')));
        var sideSel = el('select', 'adm-select');
        [
          { v: 'left', l: t('secSideLeft') },
          { v: 'right', l: t('secSideRight') }
        ].forEach(function (opt) {
          var o = el('option', null, opt.l);
          o.value = opt.v;
          sideSel.appendChild(o);
        });
        sideSel.value = sectionDraft.draft.imageSide || 'left';
        sideSel.addEventListener('change', function () {
          sectionDraft.draft.imageSide = sideSel.value;
          Admin.setDirty('pageSection', true);
        });
        sideField.appendChild(sideSel);
        toneGrid.appendChild(sideField);
      }
      container.appendChild(toneGrid);
    }

    if (sectionDraft.draft.imageUrl !== undefined || ['hero', 'studio_about', 'founder_story', 'split_feature'].includes(sectionDraft.sectionType)) {
      var imgGrid = el('div', 'adm-form-grid');
      imgGrid.appendChild(createImagePickerControl(t('secDesktopImage'), sectionDraft.draft.imageUrl || '', function (u) {
        sectionDraft.draft.imageUrl = u;
        Admin.setDirty('pageSection', true);
      }));
      if (sectionDraft.draft.mobileImageUrl !== undefined || sectionDraft.sectionType === 'hero') {
        imgGrid.appendChild(createImagePickerControl(t('secMobileImage'), sectionDraft.draft.mobileImageUrl || '', function (u) {
          sectionDraft.draft.mobileImageUrl = u;
          Admin.setDirty('pageSection', true);
        }));
      }
      container.appendChild(imgGrid);
    }

    // Language Tabs (NL / EN / FA)
    var langTabs = el('div', 'cms-lang-tabs');
    LANGS.forEach(function (l) {
      var tab = el('button', 'cms-lang-tab' + (l === sectionLang ? ' is-active' : ''));
      tab.type = 'button';
      tab.appendChild(el('span', 'cms-lang-tab__label', l === 'nl' ? 'Nederlands' : l === 'en' ? 'English' : 'فارسی'));
      tab.addEventListener('click', function () {
        sectionLang = l;
        renderSectionInspector();
      });
      langTabs.appendChild(tab);
    });
    container.appendChild(langTabs);

    var fieldsWrap = el('div');
    setDir(fieldsWrap, sectionLang);
    var locData = sectionDraft.draft.i18n[sectionLang] || {};
    sectionDraft.draft.i18n[sectionLang] = locData;

    var fieldKeys = collectSectionFieldKeys();
    fieldKeys.forEach(function (fKey) {
      var val = locData[fKey] !== undefined ? locData[fKey] : '';
      if (fKey === 'bodyHtml') {
        fieldsWrap.appendChild(createRichTextareaField('Body HTML (' + sectionLang.toUpperCase() + ')', val, function (next) {
          locData[fKey] = next;
          Admin.setDirty('pageSection', true);
        }));
      } else if (fKey === 'imageUrl' || fKey === 'mobileImageUrl') {
        fieldsWrap.appendChild(createImagePickerControl(
          (fKey === 'imageUrl' ? t('secDesktopImage') : t('secMobileImage')) + ' (' + sectionLang.toUpperCase() + ')',
          val,
          function (next) {
            locData[fKey] = next;
            Admin.setDirty('pageSection', true);
          }
        ));
      } else if (fKey === 'description' || fKey === 'subtitle' || fKey === 'lead' || fKey === 'answer' || fKey === 'quote') {
        var taField = el('div', 'adm-field');
        taField.appendChild(el('label', 'adm-label', fKey));
        var ta = el('textarea', 'adm-textarea');
        ta.rows = 3;
        ta.value = val;
        ta.addEventListener('input', function () {
          locData[fKey] = ta.value;
          Admin.setDirty('pageSection', true);
        });
        taField.appendChild(ta);
        fieldsWrap.appendChild(taField);
      } else {
        var inField = el('div', 'adm-field');
        inField.appendChild(el('label', 'adm-label', fKey));
        var inp = el('input', 'adm-input');
        inp.type = 'text';
        inp.value = val;
        if (/url$/i.test(fKey)) inp.dir = 'ltr';
        inp.addEventListener('input', function () {
          locData[fKey] = inp.value;
          Admin.setDirty('pageSection', true);
        });
        inField.appendChild(inp);
        fieldsWrap.appendChild(inField);
      }
    });
    container.appendChild(fieldsWrap);

    // Action Footer
    var foot = el('div', 'cms-modal__foot-split');
    foot.style.display = 'flex';
    foot.style.marginTop = '1rem';
    foot.style.paddingTop = '1rem';
    foot.style.borderTop = '1px solid var(--line)';

    var leftBtns = el('div', 'cms-modal__foot-left');
    if (sectionDraft.isCore) {
      var resLangBtn = el('button', 'adm-btn adm-btn--secondary', t('secRestoreLang'));
      resLangBtn.type = 'button';
      resLangBtn.addEventListener('click', function () { restoreSectionScope('language', sectionLang); });

      var resSecBtn = el('button', 'adm-btn adm-btn--danger-outline', t('secRestoreSection'));
      resSecBtn.type = 'button';
      resSecBtn.addEventListener('click', function () { restoreSectionScope('section'); });
      leftBtns.append(resLangBtn, resSecBtn);
    }

    var rightBtns = el('div', 'cms-modal__foot-right');
    if (sectionDraft.hasUnpublishedChanges) {
      var discardBtn = el('button', 'adm-btn adm-btn--ghost', t('secDiscardDraft'));
      discardBtn.type = 'button';
      discardBtn.addEventListener('click', function () { saveActiveSection('discardDraft'); });
      rightBtns.appendChild(discardBtn);
    }
    var saveDraftBtn = el('button', 'adm-btn adm-btn--secondary', t('secSaveDraft'));
    saveDraftBtn.type = 'button';
    saveDraftBtn.addEventListener('click', function () { saveActiveSection('saveDraft'); });

    var pubBtn = el('button', 'adm-btn adm-btn--primary', t('secPublishNow'));
    pubBtn.type = 'button';
    pubBtn.addEventListener('click', function () { saveActiveSection('publish'); });

    rightBtns.append(saveDraftBtn, pubBtn);
    foot.append(leftBtns, rightBtns);
    container.appendChild(foot);
  }

  async function saveActiveSection(action) {
    if (!sectionDraft) return;
    var res = await Admin.apiFetch('/api/admin/site-cms/sections/' + encodeURIComponent(sectionDraft.id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: action,
        titleLabel: sectionDraft.titleLabel,
        isVisibleDraft: sectionDraft.isVisibleDraft,
        content: sectionDraft.draft,
        expectedVersion: sectionDraft.version
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.setDirty('pageSection', false);
    Admin.showToast('success', action === 'publish' ? t('secPublishedMsg') : action === 'discardDraft' ? t('secDiscardedMsg') : t('secSavedDraftMsg'));
    loadPageWorkspace();
  }

  async function restoreSectionScope(scope, lang) {
    if (!sectionDraft) return;
    var res = await Admin.apiFetch('/api/admin/site-cms/sections/' + encodeURIComponent(sectionDraft.id) + '/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: scope, lang: lang || 'nl' })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.setDirty('pageSection', false);
    Admin.showToast('success', t('secRestoredMsg'));
    loadPageWorkspace();
  }

  // =========================================================================
  // 2B. BOUND COLLECTIONS CRUD
  // =========================================================================
  function getCollectionItemTitle(item) {
    var loc = (item.draft && item.draft.i18n && (item.draft.i18n[sectionLang] || item.draft.i18n.nl || item.draft.i18n.en)) || {};
    return loc.title || loc.question || loc.quote || loc.label || item.itemKey;
  }

  function renderBoundCollections() {
    var wrap = document.getElementById('cmsPagesCollectionsWrap');
    if (!wrap) return;
    wrap.textContent = '';

    var cols = (pagesState && pagesState.collections) || {};
    var colKeys = Object.keys(cols);
    if (!colKeys.length) return;

    wrap.appendChild(el('h2', null, t('colSectionTitle')));

    colKeys.forEach(function (colKey) {
      var panel = el('div', 'cms-collection-panel');
      var head = el('div', 'adm-panel__head');
      head.appendChild(el('h3', null, t('colKey_' + colKey)));

      var headBtns = el('div', 'cms-modal__foot-right');
      var addBtn = el('button', 'adm-btn adm-btn--primary', t('colAddItem'));
      addBtn.type = 'button';
      addBtn.addEventListener('click', function () { openCollectionItemModal(colKey, null); });

      var restoreBtn = el('button', 'adm-btn adm-btn--danger-outline', t('colRestoreAll'));
      restoreBtn.type = 'button';
      restoreBtn.addEventListener('click', function () {
        Admin.openConfirmDialog(t('colRestoreConfirmTitle'), t('colRestoreConfirmMsg'), async function () {
          var res = await Admin.apiFetch('/api/admin/site-cms/collections/' + encodeURIComponent(colKey) + '/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scope: 'baseline' })
          });
          if (!res.ok || !res.data.success) {
            Admin.showToast('error', res.data.error || t('errorGeneric'));
            return;
          }
          Admin.showToast('success', t('secRestoredMsg'));
          loadPageWorkspace();
        });
      });

      headBtns.append(addBtn, restoreBtn);
      head.appendChild(headBtns);
      panel.appendChild(head);

      var items = (cols[colKey] && cols[colKey].items) || [];
      var grid = el('div', 'cms-collection-items');

      items.forEach(function (item, idx) {
        var card = el('div', 'cms-col-card');
        var top = el('div', 'cms-sec-row__top');
        top.appendChild(el('strong', null, getCollectionItemTitle(item)));
        var badgeCls = item.hasUnpublishedChanges ? 'cms-badge cms-badge--warn' : 'cms-badge cms-badge--ok';
        top.appendChild(el('span', badgeCls, item.hasUnpublishedChanges ? t('secStatusDraft') : t('secStatusPublished')));
        card.appendChild(top);

        var loc = (item.draft && item.draft.i18n && (item.draft.i18n[sectionLang] || item.draft.i18n.nl)) || {};
        var snippet = loc.subtitle || loc.description || loc.answer || '';
        if (snippet) {
          var snipEl = el('div', 'adm-customer-city', snippet.slice(0, 110) + (snippet.length > 110 ? '…' : ''));
          card.appendChild(snipEl);
        }

        var acts = el('div', 'cms-sec-row__actions');
        acts.style.marginTop = 'auto';

        var editBtn = el('button', 'cms-mini-btn', t('btnEdit'));
        editBtn.type = 'button';
        editBtn.addEventListener('click', function () { openCollectionItemModal(colKey, item); });

        var upBtn = el('button', 'cms-mini-btn', t('pagesMoveUp'));
        upBtn.type = 'button';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', function () { reorderCollectionItem(colKey, items, idx, -1); });

        var dnBtn = el('button', 'cms-mini-btn', t('pagesMoveDown'));
        dnBtn.type = 'button';
        dnBtn.disabled = idx === items.length - 1;
        dnBtn.addEventListener('click', function () { reorderCollectionItem(colKey, items, idx, 1); });

        var dupBtn = el('button', 'cms-mini-btn', t('pagesDuplicate'));
        dupBtn.type = 'button';
        dupBtn.addEventListener('click', async function () {
          var dRes = await Admin.apiFetch('/api/admin/site-cms/collections/' + encodeURIComponent(colKey) + '/items/' + encodeURIComponent(item.id) + '/duplicate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          if (dRes.ok && dRes.data.success) {
            Admin.showToast('success', t('secSavedDraftMsg'));
            loadPageWorkspace();
          }
        });

        var delBtn = el('button', 'cms-mini-btn cms-mini-btn--danger', t('btnDelete'));
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          Admin.openConfirmDialog(
            t('colDeleteConfirmTitle'),
            t('colDeleteConfirmMsg', { name: getCollectionItemTitle(item) }),
            async function () {
              var r = await Admin.apiFetch('/api/admin/site-cms/collections/' + encodeURIComponent(colKey) + '/items/' + encodeURIComponent(item.id), { method: 'DELETE' });
              if (!r.ok || !r.data.success) {
                Admin.showToast('error', r.data.error || t('errorGeneric'));
                return;
              }
              Admin.showToast('success', t('btnDelete'));
              loadPageWorkspace();
            }
          );
        });

        acts.append(editBtn, upBtn, dnBtn, dupBtn, delBtn);
        card.appendChild(acts);
        grid.appendChild(card);
      });

      panel.appendChild(grid);
      wrap.appendChild(panel);
    });
  }

  async function reorderCollectionItem(colKey, items, idx, delta) {
    var target = idx + delta;
    if (target < 0 || target >= items.length) return;
    var order = items.map(function (it) { return it.id; });
    var tmp = order[target];
    order[target] = order[idx];
    order[idx] = tmp;

    var res = await Admin.apiFetch('/api/admin/site-cms/collections/' + encodeURIComponent(colKey) + '/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: order })
    });
    if (res.ok && res.data.success) {
      Admin.showToast('success', t('orderSaved'));
      loadPageWorkspace();
    }
  }

  function openCollectionItemModal(colKey, item) {
    var modal = document.getElementById('cmsCollectionItemModal');
    if (!modal) return;
    editingColContext = {
      collectionKey: colKey,
      itemId: item ? item.id : null,
      version: item ? item.version : undefined
    };
    colLang = sectionLang;
    Admin.setDirty('collectionItem', false);

    colDraft = item ? deepClone(item.draft || {}) : { i18n: { nl: {}, en: {}, fa: {} } };
    if (!colDraft.i18n) colDraft.i18n = {};
    LANGS.forEach(function (l) { if (!colDraft.i18n[l]) colDraft.i18n[l] = {}; });

    document.getElementById('cmsCollectionItemTitle').textContent = item ? t('colItemModalEdit') : t('colItemModalNew');
    renderCollectionModalBody();
    modal.hidden = false;
  }

  function renderCollectionModalBody() {
    var body = document.getElementById('cmsCollectionItemBody');
    if (!body || !colDraft || !editingColContext) return;
    body.textContent = '';

    var colKey = editingColContext.collectionKey;
    var topGrid = el('div', 'adm-form-grid');

    if (colKey === 'process_steps' || colKey === 'philosophy_pillars' || colKey === 'services') {
      var numKey = colKey === 'process_steps' ? 'stepNumber' : colKey === 'services' ? 'tierNumber' : 'number';
      var nf = el('div', 'adm-field');
      nf.appendChild(el('label', 'adm-label', t('colItemNumber')));
      var ni = el('input', 'adm-input');
      ni.value = colDraft[numKey] || '';
      ni.addEventListener('input', function () { colDraft[numKey] = ni.value; Admin.setDirty('collectionItem', true); });
      nf.appendChild(ni);
      topGrid.appendChild(nf);
    }
    if (colKey === 'services') {
      var sf = el('div', 'adm-field');
      sf.appendChild(el('label', 'adm-label', t('colItemCategory')));
      var si = el('input', 'adm-input');
      si.value = colDraft.canonicalServiceValue || '';
      si.addEventListener('input', function () { colDraft.canonicalServiceValue = si.value; Admin.setDirty('collectionItem', true); });
      sf.appendChild(si);
      topGrid.appendChild(sf);
    }
    if (topGrid.children.length) body.appendChild(topGrid);

    if (colKey === 'philosophy_pillars' || colKey === 'services' || colDraft.imageUrl) {
      body.appendChild(createImagePickerControl(t('colItemImage'), colDraft.imageUrl || '', function (u) {
        colDraft.imageUrl = u;
        Admin.setDirty('collectionItem', true);
      }));
    }

    var langTabs = el('div', 'cms-lang-tabs');
    LANGS.forEach(function (l) {
      var btn = el('button', 'cms-lang-tab' + (l === colLang ? ' is-active' : ''));
      btn.type = 'button';
      btn.appendChild(el('span', 'cms-lang-tab__label', l === 'nl' ? 'Nederlands' : l === 'en' ? 'English' : 'فارسی'));
      btn.addEventListener('click', function () {
        colLang = l;
        renderCollectionModalBody();
      });
      langTabs.appendChild(btn);
    });
    body.appendChild(langTabs);

    var wrap = el('div');
    setDir(wrap, colLang);
    var loc = colDraft.i18n[colLang] || {};
    colDraft.i18n[colLang] = loc;

    var fieldDefs = {
      process_steps: ['stepNumber', 'title', 'description'],
      approach_slides: ['quote', 'description'],
      journey_milestones: ['title', 'description'],
      philosophy_pillars: ['title', 'description'],
      faqs: ['question', 'answer'],
      services: ['badge', 'title', 'subtitle', 'description', 'aboutSummary', 'ctaText', 'ctaUrl'],
      exclusions: ['label']
    }[colKey] || ['title', 'description'];

    fieldDefs.forEach(function (fk) {
      var f = el('div', 'adm-field');
      f.appendChild(el('label', 'adm-label', fk));
      var useTa = fk === 'description' || fk === 'answer' || fk === 'aboutSummary' || fk === 'subtitle';
      var ctrl = el(useTa ? 'textarea' : 'input', useTa ? 'adm-textarea' : 'adm-input');
      if (useTa) ctrl.rows = 3;
      else ctrl.type = 'text';
      if (fk === 'ctaUrl') ctrl.dir = 'ltr';
      ctrl.value = loc[fk] || '';
      ctrl.addEventListener('input', function () {
        loc[fk] = ctrl.value;
        Admin.setDirty('collectionItem', true);
      });
      f.appendChild(ctrl);
      wrap.appendChild(f);
    });

    body.appendChild(wrap);
  }

  async function saveCollectionItem(publishNow) {
    if (!editingColContext || !colDraft) return;
    var url = editingColContext.itemId
      ? '/api/admin/site-cms/collections/' + encodeURIComponent(editingColContext.collectionKey) + '/items/' + encodeURIComponent(editingColContext.itemId)
      : '/api/admin/site-cms/collections/' + encodeURIComponent(editingColContext.collectionKey) + '/items';

    var res = await Admin.apiFetch(url, {
      method: editingColContext.itemId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: colDraft,
        action: publishNow ? 'publish' : 'saveDraft',
        publishNow: Boolean(publishNow),
        expectedVersion: editingColContext.version
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.setDirty('collectionItem', false);
    Admin.closeModalSafely('cmsCollectionItemModal', true);
    Admin.showToast('success', publishNow ? t('secPublishedMsg') : t('secSavedDraftMsg'));
    loadPageWorkspace();
  }

  // =========================================================================
  // 2C. RESPONSIVE LIVE WEBSITE PREVIEW
  // =========================================================================
  function computePreviewUrl() {
    var lang = previewState.lang || 'nl';
    var page = previewState.pageKey || 'home';
    var slug = page === 'home' ? 'index.html' : page + '.html';
    var base = lang === 'nl' ? '/' + slug : '/' + lang + '/' + slug;
    return previewState.mode === 'draft' ? base + '?cmsPreview=1' : base;
  }

  function updateResponsivePreviewFrame() {
    var iframe = document.getElementById('cmsResponsivePreviewIframe');
    var openTab = document.getElementById('cmsPreviewOpenTabLink');
    if (!iframe) return;
    var targetUrl = computePreviewUrl();
    if (iframe.getAttribute('src') !== targetUrl) {
      iframe.setAttribute('src', targetUrl);
    }
    if (openTab) openTab.href = targetUrl;

    var widths = { desktop: '100%', tablet: '768px', mobile: '375px' };
    iframe.style.width = widths[previewState.viewport] || '100%';

    document.querySelectorAll('[data-preview-vp]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-preview-vp') === previewState.viewport);
    });
    document.querySelectorAll('[data-preview-mode]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-preview-mode') === previewState.mode);
    });
    document.querySelectorAll('[data-preview-lang]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-preview-lang') === previewState.lang);
    });
  }

  function openResponsivePreviewModal(pageKey, lang) {
    previewState.pageKey = pageKey || activePageKey || 'home';
    previewState.lang = lang || sectionLang || 'nl';
    previewState.mode = 'draft';
    previewState.viewport = 'desktop';
    var modal = document.getElementById('cmsResponsivePreviewModal');
    if (!modal) return;
    updateResponsivePreviewFrame();
    modal.hidden = false;
  }

  // =========================================================================
  // 3. GLOBAL SETTINGS
  // =========================================================================
  async function loadGlobalsWorkspace() {
    var res = await Admin.apiFetch('/api/admin/site-cms/globals');
    if (!res.ok || !res.data.success) return;
    globalsList = res.data.globals || [];
    selectGlobalSetting(activeGlobalKey);
  }

  function selectGlobalSetting(key) {
    activeGlobalKey = key || GLOBAL_KEYS[0];
    var found = globalsList.find(function (g) { return g.settingKey === activeGlobalKey; }) || globalsList[0];
    if (!found) return;
    activeGlobalKey = found.settingKey;
    globalDraft = deepClone(found.draft || {});
    if (!globalDraft.i18n) globalDraft.i18n = { nl: {}, en: {}, fa: {} };
    LANGS.forEach(function (l) { if (!globalDraft.i18n[l]) globalDraft.i18n[l] = {}; });
    Admin.setDirty('globalSettings', false);
    renderGlobalsNav();
    renderGlobalsEditor(found);
  }

  function renderGlobalsNav() {
    var nav = document.getElementById('cmsGlobalsNav');
    if (!nav) return;
    nav.textContent = '';
    globalsList.forEach(function (g) {
      var btn = el('button', 'cms-globals-nav-btn' + (g.settingKey === activeGlobalKey ? ' is-active' : ''));
      btn.type = 'button';
      btn.appendChild(el('span', null, t('global_' + g.settingKey)));
      if (g.hasUnpublishedChanges) {
        btn.appendChild(el('span', 'cms-badge cms-badge--warn', '●'));
      }
      btn.addEventListener('click', function () {
        if (g.settingKey === activeGlobalKey) return;
        selectGlobalSetting(g.settingKey);
      });
      nav.appendChild(btn);
    });
  }

  function renderGlobalsEditor(record) {
    var box = document.getElementById('cmsGlobalsEditorBody');
    if (!box || !globalDraft) return;
    box.textContent = '';

    var head = el('div', 'adm-panel__head');
    head.appendChild(el('h2', null, t('global_' + record.settingKey)));
    head.appendChild(el(
      'span',
      record.hasUnpublishedChanges ? 'cms-badge cms-badge--warn' : 'cms-badge cms-badge--ok',
      record.hasUnpublishedChanges ? t('secStatusDraft') : t('secStatusPublished')
    ));
    box.appendChild(head);

    // Top-level non-i18n keys
    var topKeys = Object.keys(globalDraft).filter(function (k) { return k !== 'i18n'; });
    if (topKeys.length) {
      var topGrid = el('div', 'adm-form-grid');
      topKeys.forEach(function (k) {
        var v = globalDraft[k];
        if (typeof v === 'boolean') {
          var cbWrap = el('div', 'adm-field cms-field-center-check');
          var lbl = el('label', 'adm-checkbox');
          var cb = el('input');
          cb.type = 'checkbox';
          cb.checked = v;
          cb.addEventListener('change', function () { globalDraft[k] = cb.checked; Admin.setDirty('globalSettings', true); });
          lbl.append(cb, el('span', null, k === 'enabled' ? t('globalWidgetEnabled') : k));
          cbWrap.appendChild(lbl);
          topGrid.appendChild(cbWrap);
        } else if (/url$/i.test(k) && (k === 'logoUrl' || k === 'faviconUrl')) {
          topGrid.appendChild(createImagePickerControl(k, v || '', function (u) {
            globalDraft[k] = u;
            Admin.setDirty('globalSettings', true);
          }));
        } else if (typeof v === 'string' || typeof v === 'number') {
          var f = el('div', 'adm-field');
          f.appendChild(el('label', 'adm-label', k));
          var inp = el('input', 'adm-input');
          inp.type = 'text';
          inp.dir = 'ltr';
          inp.value = String(v);
          inp.addEventListener('input', function () { globalDraft[k] = inp.value; Admin.setDirty('globalSettings', true); });
          f.appendChild(inp);
          topGrid.appendChild(f);
        }
      });
      box.appendChild(topGrid);
    }

    // Localized fields
    var langTabs = el('div', 'cms-lang-tabs');
    LANGS.forEach(function (l) {
      var tab = el('button', 'cms-lang-tab' + (l === globalLang ? ' is-active' : ''));
      tab.type = 'button';
      tab.appendChild(el('span', 'cms-lang-tab__label', l === 'nl' ? 'Nederlands' : l === 'en' ? 'English' : 'فارسی'));
      tab.addEventListener('click', function () {
        globalLang = l;
        renderGlobalsEditor(record);
      });
      langTabs.appendChild(tab);
    });
    box.appendChild(langTabs);

    var wrap = el('div');
    setDir(wrap, globalLang);
    var loc = globalDraft.i18n[globalLang] || {};
    globalDraft.i18n[globalLang] = loc;

    Object.keys(loc).forEach(function (fk) {
      var fv = loc[fk];
      if (fk === 'serviceLabels' && fv && typeof fv === 'object') {
        wrap.appendChild(el('div', 'cms-fieldset-title', 'Service Labels (' + globalLang.toUpperCase() + ')'));
        var slGrid = el('div', 'adm-form-grid');
        Object.keys(fv).forEach(function (canonKey) {
          var sf = el('div', 'adm-field');
          sf.appendChild(el('label', 'adm-label', canonKey));
          var sinp = el('input', 'adm-input');
          sinp.value = fv[canonKey] || '';
          sinp.addEventListener('input', function () { fv[canonKey] = sinp.value; Admin.setDirty('globalSettings', true); });
          sf.appendChild(sinp);
          slGrid.appendChild(sf);
        });
        wrap.appendChild(slGrid);
        return;
      }
      var f = el('div', 'adm-field');
      f.appendChild(el('label', 'adm-label', fk));
      var isLong = String(fv || '').length > 90 || /A$|Message$|Summary$/.test(fk);
      var ctrl = el(isLong ? 'textarea' : 'input', isLong ? 'adm-textarea' : 'adm-input');
      if (isLong) ctrl.rows = 2;
      else ctrl.type = 'text';
      ctrl.value = fv || '';
      ctrl.addEventListener('input', function () { loc[fk] = ctrl.value; Admin.setDirty('globalSettings', true); });
      f.appendChild(ctrl);
      wrap.appendChild(f);
    });
    box.appendChild(wrap);

    var foot = el('div', 'cms-modal__foot-split');
    foot.style.display = 'flex';
    foot.style.marginTop = '1rem';
    foot.style.paddingTop = '1rem';
    foot.style.borderTop = '1px solid var(--line)';

    var leftBtns = el('div', 'cms-modal__foot-left');
    var restBtn = el('button', 'adm-btn adm-btn--danger-outline', t('galleryRestoreItem'));
    restBtn.type = 'button';
    restBtn.addEventListener('click', function () {
      Admin.openConfirmDialog(
        t('globalRestoreConfirmTitle'),
        t('globalRestoreConfirmMsg', { name: t('global_' + record.settingKey) }),
        async function () {
          var r = await Admin.apiFetch('/api/admin/site-cms/globals/' + encodeURIComponent(record.settingKey) + '/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          if (!r.ok || !r.data.success) {
            Admin.showToast('error', r.data.error || t('errorGeneric'));
            return;
          }
          Admin.showToast('success', t('globalRestored'));
          loadGlobalsWorkspace();
        }
      );
    });
    leftBtns.appendChild(restBtn);

    var rightBtns = el('div', 'cms-modal__foot-right');
    if (record.hasUnpublishedChanges) {
      var disc = el('button', 'adm-btn adm-btn--ghost', t('secDiscardDraft'));
      disc.type = 'button';
      disc.addEventListener('click', function () { saveGlobalSetting(record, 'discardDraft'); });
      rightBtns.appendChild(disc);
    }
    var draftBtn = el('button', 'adm-btn adm-btn--secondary', t('secSaveDraft'));
    draftBtn.type = 'button';
    draftBtn.addEventListener('click', function () { saveGlobalSetting(record, 'saveDraft'); });

    var pubBtn = el('button', 'adm-btn adm-btn--primary', t('secPublishNow'));
    pubBtn.type = 'button';
    pubBtn.addEventListener('click', function () { saveGlobalSetting(record, 'publish'); });
    rightBtns.append(draftBtn, pubBtn);

    foot.append(leftBtns, rightBtns);
    box.appendChild(foot);
  }

  async function saveGlobalSetting(record, action) {
    var res = await Admin.apiFetch('/api/admin/site-cms/globals/' + encodeURIComponent(record.settingKey), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: action,
        data: globalDraft,
        expectedVersion: record.version
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.setDirty('globalSettings', false);
    Admin.showToast('success', action === 'publish' ? t('globalPublished') : action === 'discardDraft' ? t('secDiscardedMsg') : t('globalSavedDraft'));
    loadGlobalsWorkspace();
  }

  // =========================================================================
  // 4. SEO & METADATA MANAGER
  // =========================================================================
  async function loadSeoWorkspace() {
    var res = await Admin.apiFetch('/api/admin/site-cms/pages');
    if (!res.ok || !res.data.success) return;
    seoPagesList = res.data.pages || [];
    selectSeoPage(activeSeoPageKey);
  }

  function selectSeoPage(pageKey) {
    activeSeoPageKey = pageKey || 'home';
    var page = seoPagesList.find(function (p) { return p.pageKey === activeSeoPageKey; }) || seoPagesList[0];
    if (!page) return;
    activeSeoPageKey = page.pageKey;
    seoDraft = deepClone(page.seoDraft || {});
    LANGS.forEach(function (l) { if (!seoDraft[l]) seoDraft[l] = {}; });
    Admin.setDirty('seo', false);
    renderSeoWorkspace(page);
  }

  function renderSeoWorkspace(page) {
    document.querySelectorAll('#cmsSeoPageTabs [data-seo-page]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-seo-page') === activeSeoPageKey);
    });
    document.querySelectorAll('#cmsSeoLangTabs [data-seo-lang]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-seo-lang') === seoLang);
    });

    var formBody = document.getElementById('cmsSeoEditorBody');
    if (!formBody || !seoDraft) return;
    formBody.textContent = '';

    var loc = seoDraft[seoLang] || {};
    seoDraft[seoLang] = loc;

    // Live Google SERP Preview
    var serp = el('div', 'cms-serp-box' + (seoLang === 'fa' ? ' is-rtl' : ''));
    var serpUrl = el('div', 'cms-serp-url', loc.canonicalUrl || 'https://klaproosinterieur.nl/');
    var serpTitle = el('div', 'cms-serp-title', loc.title || 'Klaproos Interieur');
    var serpDesc = el('div', 'cms-serp-desc', loc.description || '');
    serp.append(serpUrl, serpTitle, serpDesc);

    var serpHead = el('div', 'cms-fieldset-title', t('seoSerpTitle'));
    formBody.append(serpHead, serp);

    var fieldsWrap = el('div');
    fieldsWrap.style.marginTop = '1rem';
    setDir(fieldsWrap, seoLang);

    // Title with live char counter
    var tf = el('div', 'adm-field');
    tf.appendChild(el('label', 'adm-label', t('seoFieldTitle')));
    var tInp = el('input', 'adm-input');
    tInp.value = loc.title || '';
    var tCnt = el('div', 'cms-seo-counter' + ((loc.title || '').length > 65 ? ' is-over' : ''), (loc.title || '').length + ' / 65');
    tInp.addEventListener('input', function () {
      loc.title = tInp.value;
      serpTitle.textContent = loc.title || 'Klaproos Interieur';
      tCnt.textContent = loc.title.length + ' / 65';
      tCnt.classList.toggle('is-over', loc.title.length > 65);
      Admin.setDirty('seo', true);
    });
    tf.append(tInp, tCnt);
    fieldsWrap.appendChild(tf);

    // Description with live char counter
    var df = el('div', 'adm-field');
    df.appendChild(el('label', 'adm-label', t('seoFieldDesc')));
    var dTa = el('textarea', 'adm-textarea');
    dTa.rows = 3;
    dTa.value = loc.description || '';
    var dCnt = el('div', 'cms-seo-counter' + ((loc.description || '').length > 160 ? ' is-over' : ''), (loc.description || '').length + ' / 160');
    dTa.addEventListener('input', function () {
      loc.description = dTa.value;
      serpDesc.textContent = loc.description || '';
      dCnt.textContent = loc.description.length + ' / 160';
      dCnt.classList.toggle('is-over', loc.description.length > 160);
      Admin.setDirty('seo', true);
    });
    df.append(dTa, dCnt);
    fieldsWrap.appendChild(df);

    var ogGrid = el('div', 'adm-form-grid');
    var ogtF = el('div', 'adm-field');
    ogtF.appendChild(el('label', 'adm-label', t('seoFieldOgTitle')));
    var ogtI = el('input', 'adm-input');
    ogtI.value = loc.ogTitle || '';
    ogtI.addEventListener('input', function () { loc.ogTitle = ogtI.value; Admin.setDirty('seo', true); });
    ogtF.appendChild(ogtI);

    var canF = el('div', 'adm-field');
    canF.appendChild(el('label', 'adm-label', t('seoFieldCanonical')));
    var canI = el('input', 'adm-input');
    canI.dir = 'ltr';
    canI.value = loc.canonicalUrl || '';
    canI.addEventListener('input', function () {
      loc.canonicalUrl = canI.value;
      serpUrl.textContent = loc.canonicalUrl || '';
      Admin.setDirty('seo', true);
    });
    canF.appendChild(canI);
    ogGrid.append(ogtF, canF);
    fieldsWrap.appendChild(ogGrid);

    var ogdF = el('div', 'adm-field');
    ogdF.appendChild(el('label', 'adm-label', t('seoFieldOgDesc')));
    var ogdT = el('textarea', 'adm-textarea');
    ogdT.rows = 2;
    ogdT.value = loc.ogDescription || '';
    ogdT.addEventListener('input', function () { loc.ogDescription = ogdT.value; Admin.setDirty('seo', true); });
    ogdF.appendChild(ogdT);
    fieldsWrap.appendChild(ogdF);

    fieldsWrap.appendChild(createImagePickerControl(t('seoFieldOgImage'), loc.ogImageUrl || '', function (u) {
      loc.ogImageUrl = u;
      Admin.setDirty('seo', true);
    }));

    formBody.appendChild(fieldsWrap);

    var foot = el('div', 'cms-modal__foot-split');
    foot.style.display = 'flex';
    foot.style.marginTop = '1rem';
    foot.style.paddingTop = '1rem';
    foot.style.borderTop = '1px solid var(--line)';

    var leftBtns = el('div', 'cms-modal__foot-left');
    var restBtn = el('button', 'adm-btn adm-btn--danger-outline', t('galleryRestoreItem'));
    restBtn.type = 'button';
    restBtn.addEventListener('click', async function () {
      var r = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(page.pageKey) + '/seo/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      if (r.ok && r.data.success) {
        Admin.showToast('success', t('seoRestored'));
        loadSeoWorkspace();
      }
    });
    leftBtns.appendChild(restBtn);

    var rightBtns = el('div', 'cms-modal__foot-right');
    var saveBtn = el('button', 'adm-btn adm-btn--secondary', t('secSaveDraft'));
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () { saveSeoPage(page, 'saveDraft'); });

    var pubBtn = el('button', 'adm-btn adm-btn--primary', t('secPublishNow'));
    pubBtn.type = 'button';
    pubBtn.addEventListener('click', function () { saveSeoPage(page, 'publish'); });

    rightBtns.append(saveBtn, pubBtn);
    foot.append(leftBtns, rightBtns);
    formBody.appendChild(foot);
  }

  async function saveSeoPage(page, action) {
    var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(page.pageKey) + '/seo', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seo: seoDraft,
        action: action,
        expectedVersion: page.version
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.setDirty('seo', false);
    Admin.showToast('success', action === 'publish' ? t('seoPublished') : t('seoSavedDraft'));
    loadSeoWorkspace();
  }

  // =========================================================================
  // 5. CENTRALIZED MEDIA LIBRARY + FOCAL POINT + SHARED PICKER
  // =========================================================================
  async function loadMediaLibrary(paramsOverride) {
    var search = (document.getElementById('cmsMediaSearchInput')?.value || '').trim();
    var source = document.getElementById('cmsMediaSourceSelect')?.value || '';
    var folder = document.getElementById('cmsMediaFolderSelect')?.value || '';
    var unused = document.getElementById('cmsMediaUnusedCheck')?.checked ? '1' : '';

    var qs = new URLSearchParams(paramsOverride || {});
    if (search) qs.set('search', search);
    if (source) qs.set('source', source);
    if (folder) qs.set('folder', folder);
    if (unused) qs.set('unused', unused);

    var res = await Admin.apiFetch('/api/admin/site-cms/media?' + qs.toString());
    if (!res.ok || !res.data.success) return;

    mediaState.items = res.data.items || [];
    mediaState.folders = res.data.folders || [];
    syncMediaFolderSelect();
    renderMediaGrid();
  }

  function syncMediaFolderSelect() {
    var sel = document.getElementById('cmsMediaFolderSelect');
    if (!sel) return;
    var cur = sel.value;
    sel.textContent = '';
    var allOpt = el('option', null, t('mediaFolderAll'));
    allOpt.value = '';
    sel.appendChild(allOpt);
    mediaState.folders.forEach(function (f) {
      var o = el('option', null, f);
      o.value = f;
      sel.appendChild(o);
    });
    if (cur && mediaState.folders.includes(cur)) sel.value = cur;
  }

  function renderMediaGrid() {
    var grid = document.getElementById('cmsMediaLibraryGrid');
    if (!grid) return;
    grid.textContent = '';

    mediaState.items.forEach(function (item) {
      var card = el('div', 'cms-media-card');
      var thumb = el('div', 'cms-media-card__thumb');
      var img = el('img');
      img.src = resolveUrl(item.publicUrl);
      img.alt = item.originalName || item.filename;
      img.loading = 'lazy';
      if (item.focalPoint) {
        img.style.objectPosition = item.focalPoint.x + '% ' + item.focalPoint.y + '%';
      }
      thumb.appendChild(img);
      card.appendChild(thumb);

      var body = el('div', 'cms-media-card__body');
      body.appendChild(el('div', 'cms-media-card__name', item.originalName || item.filename));
      var metaParts = [];
      if (item.width && item.height) metaParts.push(item.width + '×' + item.height);
      if (item.byteSize) metaParts.push(Admin.formatBytes(item.byteSize));
      metaParts.push(item.source === 'uploaded' ? t('mediaSourceUploaded') : '/img');
      body.appendChild(el('div', 'cms-media-card__meta', metaParts.join(' · ')));

      var usageBadge = el(
        'span',
        item.usageCount > 0 ? 'cms-badge cms-badge--ok' : 'cms-badge cms-badge--muted',
        item.usageCount > 0 ? t('mediaUsedIn', { n: item.usageCount }) : t('mediaUnusedBadge')
      );
      body.appendChild(usageBadge);

      var acts = el('div', 'cms-media-card__actions');
      var propsBtn = el('button', 'adm-act-btn', t('mediaEditPropsBtn'));
      propsBtn.type = 'button';
      propsBtn.addEventListener('click', function () { openMediaInspector(item); });
      acts.appendChild(propsBtn);

      if (item.source === 'uploaded' && item.usageCount === 0) {
        var delBtn = el('button', 'adm-act-btn adm-act-btn--reject', t('mediaDeleteBtn'));
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () { confirmDeleteMediaAsset(item); });
        acts.appendChild(delBtn);
      }
      body.appendChild(acts);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function confirmDeleteMediaAsset(item) {
    Admin.openConfirmDialog(
      t('mediaDeleteConfirmTitle'),
      t('mediaDeleteConfirmMsg', { name: item.originalName || item.filename }),
      async function () {
        var res = await Admin.apiFetch('/api/admin/site-cms/media/' + encodeURIComponent(item.id), { method: 'DELETE' });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.showToast('success', t('mediaDeletedMsg'));
        loadMediaLibrary();
      }
    );
  }

  function openMediaInspector(item) {
    var modal = document.getElementById('cmsMediaInspectorModal');
    if (!modal) return;
    inspectingMediaItem = deepClone(item);
    inspectorFocal = deepClone(item.focalPoint || { x: 50, y: 50 });
    Admin.setDirty('mediaInspector', false);

    var stageImg = document.getElementById('cmsMediaInspectorImg');
    var pin = document.getElementById('cmsMediaFocalPin');
    var fitSel = document.getElementById('cmsMediaObjectFit');
    var folderInp = document.getElementById('cmsMediaFolderInput');
    var refsList = document.getElementById('cmsMediaReferencesList');

    stageImg.src = resolveUrl(item.publicUrl);
    pin.style.left = inspectorFocal.x + '%';
    pin.style.top = inspectorFocal.y + '%';
    fitSel.value = item.objectFit || 'cover';
    folderInp.value = item.folder || 'general';

    document.getElementById('cmsMediaAltNl').value = (item.altI18n && item.altI18n.nl) || '';
    document.getElementById('cmsMediaAltEn').value = (item.altI18n && item.altI18n.en) || '';
    document.getElementById('cmsMediaAltFa').value = (item.altI18n && item.altI18n.fa) || '';

    refsList.textContent = '';
    var refs = item.references || [];
    if (!refs.length) {
      refsList.appendChild(el('div', 'adm-customer-city', t('mediaNoReferences')));
    } else {
      refs.forEach(function (r) {
        refsList.appendChild(el('span', 'cms-badge', r));
      });
    }
    modal.hidden = false;
  }

  async function scanOrphanUploads() {
    var banner = document.getElementById('cmsMediaOrphansBanner');
    var res = await Admin.apiFetch('/api/admin/site-cms/media/orphans');
    if (!res.ok || !res.data.success) return;
    mediaState.orphans = res.data;
    if (!banner) return;
    banner.textContent = '';
    banner.hidden = false;

    if (res.data.count === 0) {
      banner.appendChild(el('span', null, t('orphansNone')));
    } else {
      banner.appendChild(el('span', null, t('orphansFound', { count: res.data.count })));
      var cleanBtn = el('button', 'adm-btn adm-btn--danger', t('orphansCleanupBtn'));
      cleanBtn.type = 'button';
      cleanBtn.style.marginInlineStart = '1rem';
      cleanBtn.addEventListener('click', function () {
        Admin.openConfirmDialog(
          t('orphansCleanupBtn'),
          t('orphansCleanConfirm', { count: res.data.count }),
          async function () {
            var cRes = await Admin.apiFetch('/api/admin/site-cms/media/orphans/cleanup', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            if (cRes.ok && cRes.data.success) {
              Admin.showToast('success', t('orphansCleaned', { count: cRes.data.deletedCount || 0 }));
              banner.hidden = true;
              loadMediaLibrary();
            }
          }
        );
      });
      banner.appendChild(cleanBtn);
    }
  }

  async function openMediaPicker(onSelect) {
    activeMediaPickerCb = onSelect;
    var modal = document.getElementById('cmsMediaPickerModal');
    if (!modal) return;
    modal.hidden = false;
    await loadPickerGrid('');
  }

  async function loadPickerGrid(search) {
    var grid = document.getElementById('cmsMediaPickerGrid');
    if (!grid) return;
    var qs = search ? '?search=' + encodeURIComponent(search) : '';
    var res = await Admin.apiFetch('/api/admin/site-cms/media' + qs);
    if (!res.ok || !res.data.success) return;

    grid.textContent = '';
    (res.data.items || []).forEach(function (item) {
      var card = el('div', 'cms-media-card');
      var thumb = el('div', 'cms-media-card__thumb');
      var img = el('img');
      img.src = resolveUrl(item.publicUrl);
      img.alt = item.originalName || item.filename;
      img.loading = 'lazy';
      thumb.appendChild(img);
      card.appendChild(thumb);

      var body = el('div', 'cms-media-card__body');
      body.appendChild(el('div', 'cms-media-card__name', item.originalName || item.filename));
      var selBtn = el('button', 'adm-btn adm-btn--primary', t('mediaSelectBtn'));
      selBtn.type = 'button';
      selBtn.style.marginTop = 'auto';
      selBtn.addEventListener('click', function () {
        Admin.closeModalSafely('cmsMediaPickerModal', true);
        if (typeof activeMediaPickerCb === 'function') {
          activeMediaPickerCb(item.publicUrl, item);
        }
      });
      body.appendChild(selBtn);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  // =========================================================================
  // 6. VERSION HISTORY, DATABASE BACKUPS, LEADS & AUDIT LOG
  // =========================================================================
  async function loadHistoryWorkspace(subtab) {
    if (subtab) activeHistorySubtab = subtab;
    document.querySelectorAll('#cmsHistorySubtabs [data-history-tab]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-history-tab') === activeHistorySubtab);
    });

    ['revisions', 'backups', 'leads', 'audit'].forEach(function (k) {
      var pane = document.getElementById('cmsHistoryPane_' + k);
      if (pane) pane.hidden = k !== activeHistorySubtab;
    });

    if (activeHistorySubtab === 'revisions') await loadRevisionHistory();
    else if (activeHistorySubtab === 'backups') await loadBackupsPane();
    else if (activeHistorySubtab === 'leads') await loadLeadsPane();
    else if (activeHistorySubtab === 'audit') await loadAuditPane();
  }

  async function loadRevisionHistory() {
    var tbody = document.getElementById('cmsHistoryTableBody');
    if (!tbody) return;
    var res = await Admin.apiFetch('/api/admin/site-cms/history?limit=80');
    tbody.textContent = '';
    var list = (res.ok && res.data.versions) || [];
    if (!list.length) {
      var tr = el('tr');
      var td = el('td', 'adm-table-empty', t('historyEmpty'));
      td.colSpan = 6;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    list.forEach(function (v) {
      var tr = el('tr');
      tr.appendChild(el('td', null, Admin.formatDate(v.createdAt)));
      tr.appendChild(el('td', null, v.entityType));
      tr.appendChild(el('td', null, v.action));
      tr.appendChild(el('td', null, v.summary || v.entityId));
      tr.appendChild(el('td', null, v.createdBy || 'admin'));
      var tdAct = el('td', 'adm-actions-cell');
      var btn = el('button', 'adm-act-btn', t('historyRestoreBtn'));
      btn.type = 'button';
      btn.addEventListener('click', function () { confirmRestoreVersion(v); });
      tdAct.appendChild(btn);
      tr.appendChild(tdAct);
      tbody.appendChild(tr);
    });
  }

  function confirmRestoreVersion(v) {
    Admin.openConfirmDialog(
      t('historyRestoreConfirmTitle'),
      t('historyRestoreConfirmMsg', { summary: v.summary || v.action }),
      async function () {
        var res = await Admin.apiFetch('/api/admin/site-cms/history/' + encodeURIComponent(v.id) + '/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.showToast('success', t('historyRestoredMsg'));
        loadHistoryWorkspace('revisions');
      }
    );
  }

  async function loadBackupsPane() {
    var tbody = document.getElementById('cmsBackupsTableBody');
    if (!tbody) return;
    var res = await Admin.apiFetch('/api/admin/site-cms/backups');
    tbody.textContent = '';
    var list = (res.ok && res.data.backups) || [];
    if (!list.length) {
      var tr = el('tr');
      var td = el('td', 'adm-table-empty', t('historyEmpty'));
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    list.forEach(function (b) {
      var tr = el('tr');
      tr.appendChild(el('td', null, b.name));
      tr.appendChild(el('td', null, b.label || 'manual'));
      tr.appendChild(el('td', null, Admin.formatBytes(b.byteSize || 0)));
      tr.appendChild(el('td', null, Admin.formatDate(b.createdAt)));
      var tdAct = el('td', 'adm-actions-cell');
      var resBtn = el('button', 'adm-act-btn adm-act-btn--approve', t('backupRestoreBtn'));
      resBtn.type = 'button';
      resBtn.addEventListener('click', function () {
        Admin.openConfirmDialog(
          t('backupRestoreConfirmTitle'),
          t('backupRestoreConfirmMsg', { name: b.name }),
          async function () {
            var r = await Admin.apiFetch('/api/admin/site-cms/backups/' + encodeURIComponent(b.name) + '/restore', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            if (!r.ok || !r.data.success) {
              Admin.showToast('error', r.data.error || t('errorGeneric'));
              return;
            }
            Admin.showToast('success', t('backupRestoredMsg'));
            loadBackupsPane();
          }
        );
      });
      tdAct.appendChild(resBtn);
      tr.appendChild(tdAct);
      tbody.appendChild(tr);
    });
  }

  async function loadLeadsPane() {
    var cBody = document.getElementById('cmsLeadsConsultationsBody');
    var nBody = document.getElementById('cmsLeadsNewsletterBody');
    if (!cBody || !nBody) return;
    var res = await Admin.apiFetch('/api/admin/site-cms/leads');
    cBody.textContent = '';
    nBody.textContent = '';

    var consultations = (res.ok && res.data.consultations) || [];
    if (!consultations.length) {
      var tr = el('tr');
      var td = el('td', 'adm-table-empty', t('leadsEmpty'));
      td.colSpan = 6;
      tr.appendChild(td);
      cBody.appendChild(tr);
    } else {
      consultations.forEach(function (c) {
        var tr = el('tr');
        tr.appendChild(el('td', null, c.requestRef || c.id));
        tr.appendChild(el('td', null, c.name + ' (' + c.email + ')'));
        tr.appendChild(el('td', null, c.service || '—'));
        tr.appendChild(el('td', null, c.budget || c.timing || '—'));
        tr.appendChild(el('td', null, (c.projectDescription || c.notes || '').slice(0, 120)));
        tr.appendChild(el('td', null, Admin.formatDate(c.createdAt)));
        cBody.appendChild(tr);
      });
    }

    var subs = (res.ok && res.data.newsletter) || [];
    if (!subs.length) {
      var ntr = el('tr');
      var ntd = el('td', 'adm-table-empty', t('leadsEmpty'));
      ntd.colSpan = 4;
      ntr.appendChild(ntd);
      nBody.appendChild(ntr);
    } else {
      subs.forEach(function (s) {
        var tr = el('tr');
        tr.appendChild(el('td', null, s.email));
        tr.appendChild(el('td', null, (s.language || 'nl').toUpperCase()));
        tr.appendChild(el('td', null, s.status || 'SUBSCRIBED'));
        tr.appendChild(el('td', null, Admin.formatDate(s.createdAt)));
        nBody.appendChild(tr);
      });
    }
  }

  async function loadAuditPane() {
    var tbody = document.getElementById('cmsAuditTableBody');
    if (!tbody) return;
    var res = await Admin.apiFetch('/api/admin/site-cms/audit-logs?limit=100');
    tbody.textContent = '';
    var logs = (res.ok && res.data.logs) || [];
    if (!logs.length) {
      var tr = el('tr');
      var td = el('td', 'adm-table-empty', t('auditEmpty'));
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    logs.forEach(function (log) {
      var tr = el('tr');
      tr.appendChild(el('td', null, Admin.formatDate(log.createdAt)));
      tr.appendChild(el('td', null, log.actor || 'admin'));
      tr.appendChild(el('td', null, log.action));
      tr.appendChild(el('td', null, log.entityType + (log.entityId ? ':' + log.entityId : '')));
      tr.appendChild(el('td', null, log.ipAddress || '—'));
      tbody.appendChild(tr);
    });
  }

  // =========================================================================
  // INITIALIZE & BIND EVENTS
  // =========================================================================
  function bindEvents() {
    Admin = global.KlaproosAdmin;
    I18n = global.AdminI18n;
    if (!Admin) return;

    Admin.registerMediaPicker(openMediaPicker);

    // Register Section Show & Refresh Callbacks
    Admin.registerSection('dashboard', { onShow: loadDashboardOverview, onRefresh: loadDashboardOverview });
    Admin.registerSection('pages', { onShow: function () { loadPageWorkspace(activePageKey); }, onRefresh: function () { loadPageWorkspace(activePageKey); } });
    Admin.registerSection('globals', { onShow: loadGlobalsWorkspace, onRefresh: loadGlobalsWorkspace });
    Admin.registerSection('seo', { onShow: loadSeoWorkspace, onRefresh: loadSeoWorkspace });
    Admin.registerSection('media', { onShow: function () { loadMediaLibrary(); }, onRefresh: function () { loadMediaLibrary(); } });
    Admin.registerSection('history', { onShow: function () { loadHistoryWorkspace(activeHistorySubtab); }, onRefresh: function () { loadHistoryWorkspace(activeHistorySubtab); } });

    Admin.onAuthReady(function () {
      if (Admin.getActiveSection() === 'dashboard') {
        loadDashboardOverview();
      }
    });

    // Dashboard Quick Actions
    var openPagesBtn = document.getElementById('cmsDashOpenPagesBtn');
    if (openPagesBtn) openPagesBtn.addEventListener('click', function () { Admin.activateSection('pages'); });
    var openGlobalsBtn = document.getElementById('cmsDashOpenGlobalsBtn');
    if (openGlobalsBtn) openGlobalsBtn.addEventListener('click', function () { Admin.activateSection('globals'); });
    var openMediaBtn = document.getElementById('cmsDashOpenMediaBtn');
    if (openMediaBtn) openMediaBtn.addEventListener('click', function () { Admin.activateSection('media'); });

    var exportBtn = document.getElementById('cmsDashExportBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', async function () {
        var res = await Admin.apiFetch('/api/admin/site-cms/export-published');
        if (res.ok && res.data.success) {
          Admin.showToast('success', t('dashExportSuccess'));
        } else {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
        }
      });
    }

    // Pages Toolbar & Page Tabs
    document.querySelectorAll('#cmsPagesTabs [data-site-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-site-page');
        if (target === activePageKey) return;
        var go = function () {
          selectedSectionId = null;
          loadPageWorkspace(target);
        };
        if (Admin.hasUnsavedChanges()) {
          Admin.openConfirmDialog(t('unsavedChangesTitle'), t('unsavedChangesMsg'), go);
        } else {
          go();
        }
      });
    });

    var previewBtn = document.getElementById('cmsPagesPreviewBtn');
    if (previewBtn) previewBtn.addEventListener('click', function () { openResponsivePreviewModal(activePageKey, sectionLang); });

    var pubPageBtn = document.getElementById('cmsPagesPublishBtn');
    if (pubPageBtn) {
      pubPageBtn.addEventListener('click', async function () {
        var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(activePageKey) + '/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.setDirty('pageSection', false);
        Admin.showToast('success', t('pagesPublishSuccess'));
        loadPageWorkspace(activePageKey);
      });
    }

    var restoreOrderBtn = document.getElementById('cmsPagesRestoreOrderBtn');
    if (restoreOrderBtn) {
      restoreOrderBtn.addEventListener('click', async function () {
        var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(activePageKey) + '/order/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        if (res.ok && res.data.success) {
          Admin.showToast('success', t('orderSaved'));
          loadPageWorkspace(activePageKey);
        }
      });
    }

    var restorePageBtn = document.getElementById('cmsPagesRestorePageBtn');
    if (restorePageBtn) {
      restorePageBtn.addEventListener('click', function () {
        Admin.openConfirmDialog(
          t('pagesRestorePageConfirmTitle'),
          t('pagesRestorePageConfirmMsg', { page: activePageKey }),
          async function () {
            var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(activePageKey) + '/restore', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            if (res.ok && res.data.success) {
              Admin.showToast('success', t('secRestoredMsg'));
              loadPageWorkspace(activePageKey);
            }
          }
        );
      });
    }

    // Add Custom Section Modal
    var addSecBtn = document.getElementById('cmsPagesAddSectionBtn');
    var customSecModal = document.getElementById('cmsCustomSectionModal');
    var customSecForm = document.getElementById('cmsCustomSectionForm');
    if (addSecBtn && customSecModal) {
      addSecBtn.addEventListener('click', function () {
        Admin.setDirty('customSection', false);
        if (customSecForm) customSecForm.reset();
        customSecModal.hidden = false;
      });
    }
    if (customSecForm) {
      customSecForm.addEventListener('input', function () { Admin.setDirty('customSection', true); });
      customSecForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var tpl = document.getElementById('cmsCustomTplSelect').value;
        var title = document.getElementById('cmsCustomTitleInput').value.trim();
        var res = await Admin.apiFetch('/api/admin/site-cms/pages/' + encodeURIComponent(activePageKey) + '/sections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateType: tpl, titleLabel: title || undefined })
        });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.setDirty('customSection', false);
        Admin.closeModalSafely('cmsCustomSectionModal', true);
        selectedSectionId = res.data.section ? res.data.section.id : selectedSectionId;
        Admin.showToast('success', t('secSavedDraftMsg'));
        loadPageWorkspace(activePageKey);
      });
    }

    // Collection Modal Form
    var colForm = document.getElementById('cmsCollectionItemForm');
    if (colForm) {
      colForm.addEventListener('submit', function (e) {
        e.preventDefault();
        saveCollectionItem(false);
      });
    }
    var colPubBtn = document.getElementById('cmsCollectionItemPublishBtn');
    if (colPubBtn) {
      colPubBtn.addEventListener('click', function () { saveCollectionItem(true); });
    }

    // Responsive Preview Controls
    document.querySelectorAll('[data-preview-vp]').forEach(function (b) {
      b.addEventListener('click', function () {
        previewState.viewport = b.getAttribute('data-preview-vp') || 'desktop';
        updateResponsivePreviewFrame();
      });
    });
    document.querySelectorAll('[data-preview-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        previewState.mode = b.getAttribute('data-preview-mode') || 'draft';
        updateResponsivePreviewFrame();
      });
    });
    document.querySelectorAll('[data-preview-lang]').forEach(function (b) {
      b.addEventListener('click', function () {
        previewState.lang = b.getAttribute('data-preview-lang') || 'nl';
        updateResponsivePreviewFrame();
      });
    });

    // SEO Page & Lang Tabs
    document.querySelectorAll('#cmsSeoPageTabs [data-seo-page]').forEach(function (b) {
      b.addEventListener('click', function () {
        selectSeoPage(b.getAttribute('data-seo-page'));
      });
    });
    document.querySelectorAll('#cmsSeoLangTabs [data-seo-lang]').forEach(function (b) {
      b.addEventListener('click', function () {
        seoLang = b.getAttribute('data-seo-lang') || 'nl';
        var pg = seoPagesList.find(function (p) { return p.pageKey === activeSeoPageKey; });
        if (pg) renderSeoWorkspace(pg);
      });
    });

    // Media Library Filters, Upload & Focal Inspector
    var mediaSearch = document.getElementById('cmsMediaSearchInput');
    var mediaTimer = null;
    if (mediaSearch) {
      mediaSearch.addEventListener('input', function () {
        clearTimeout(mediaTimer);
        mediaTimer = setTimeout(function () { loadMediaLibrary(); }, 240);
      });
    }
    ['cmsMediaSourceSelect', 'cmsMediaFolderSelect', 'cmsMediaUnusedCheck'].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.addEventListener('change', function () { loadMediaLibrary(); });
    });

    var mediaUploadBtn = document.getElementById('cmsMediaUploadBtn');
    var mediaFileInput = document.getElementById('cmsMediaUploadInput');
    if (mediaUploadBtn && mediaFileInput) {
      mediaUploadBtn.addEventListener('click', function () { mediaFileInput.click(); });
      mediaFileInput.addEventListener('change', async function () {
        var file = mediaFileInput.files && mediaFileInput.files[0];
        if (!file) return;
        try {
          mediaUploadBtn.disabled = true;
          await Admin.uploadImageWithProgress({ file: file, purpose: 'cms' });
          Admin.showToast('success', t('uploadSuccess'));
          loadMediaLibrary();
        } catch (err) {
          Admin.showToast('error', (err && err.message) || t('uploadFailed'));
        } finally {
          mediaUploadBtn.disabled = false;
          mediaFileInput.value = '';
        }
      });
    }

    var orphanBtn = document.getElementById('cmsMediaScanOrphansBtn');
    if (orphanBtn) orphanBtn.addEventListener('click', scanOrphanUploads);

    // Picker Upload + Search
    var pickerSearch = document.getElementById('cmsMediaPickerSearch');
    var pickerTimer = null;
    if (pickerSearch) {
      pickerSearch.addEventListener('input', function () {
        clearTimeout(pickerTimer);
        pickerTimer = setTimeout(function () { loadPickerGrid(pickerSearch.value.trim()); }, 220);
      });
    }
    var pickerUpBtn = document.getElementById('cmsMediaPickerUploadBtn');
    var pickerUpInput = document.getElementById('cmsMediaPickerFileInput');
    if (pickerUpBtn && pickerUpInput) {
      pickerUpBtn.addEventListener('click', function () { pickerUpInput.click(); });
      pickerUpInput.addEventListener('change', async function () {
        var file = pickerUpInput.files && pickerUpInput.files[0];
        if (!file) return;
        try {
          pickerUpBtn.disabled = true;
          var res = await Admin.uploadImageWithProgress({ file: file, purpose: 'cms' });
          Admin.showToast('success', t('uploadSuccess'));
          Admin.closeModalSafely('cmsMediaPickerModal', true);
          if (typeof activeMediaPickerCb === 'function') {
            activeMediaPickerCb(res.url, res);
          }
        } catch (err) {
          Admin.showToast('error', (err && err.message) || t('uploadFailed'));
        } finally {
          pickerUpBtn.disabled = false;
          pickerUpInput.value = '';
        }
      });
    }

    // Focal Point Interactive Stage
    var focalStage = document.getElementById('cmsMediaFocalStage');
    var focalPin = document.getElementById('cmsMediaFocalPin');
    if (focalStage && focalPin) {
      focalStage.addEventListener('click', function (e) {
        var rect = focalStage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var x = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
        var y = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
        inspectorFocal = { x: x, y: y };
        focalPin.style.left = x + '%';
        focalPin.style.top = y + '%';
        Admin.setDirty('mediaInspector', true);
      });
    }

    var inspForm = document.getElementById('cmsMediaInspectorForm');
    if (inspForm) {
      inspForm.addEventListener('input', function () { Admin.setDirty('mediaInspector', true); });
      inspForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!inspectingMediaItem) return;
        var payload = {
          focalPoint: inspectorFocal,
          objectFit: document.getElementById('cmsMediaObjectFit').value,
          folder: document.getElementById('cmsMediaFolderInput').value.trim() || 'general',
          altI18n: {
            nl: document.getElementById('cmsMediaAltNl').value.trim(),
            en: document.getElementById('cmsMediaAltEn').value.trim(),
            fa: document.getElementById('cmsMediaAltFa').value.trim()
          }
        };
        var res = await Admin.apiFetch('/api/admin/site-cms/media/' + encodeURIComponent(inspectingMediaItem.id), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.setDirty('mediaInspector', false);
        Admin.closeModalSafely('cmsMediaInspectorModal', true);
        Admin.showToast('success', t('mediaSavedMeta'));
        loadMediaLibrary();
      });
    }

    // History Sub-tabs & Backups Create
    document.querySelectorAll('#cmsHistorySubtabs [data-history-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        loadHistoryWorkspace(b.getAttribute('data-history-tab'));
      });
    });

    var backupCreateBtn = document.getElementById('cmsBackupCreateBtn');
    if (backupCreateBtn) {
      backupCreateBtn.addEventListener('click', async function () {
        backupCreateBtn.disabled = true;
        var res = await Admin.apiFetch('/api/admin/site-cms/backups/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label: 'manual' })
        });
        backupCreateBtn.disabled = false;
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.showToast('success', t('backupCreatedMsg', { name: res.data.backup ? res.data.backup.name : '' }));
        loadBackupsPane();
      });
    }
  }

  global.KlaproosSiteCms = {
    handleSearchResult: function (item) {
      if (!Admin || !item) return;
      if (item.type === 'section') {
        activePageKey = item.pageKey || 'home';
        selectedSectionId = item.id;
        Admin.activateSection('pages');
      } else if (item.type === 'collection') {
        var map = {
          process_steps: 'home',
          approach_slides: 'home',
          journey_milestones: 'about',
          philosophy_pillars: 'about',
          faqs: 'about',
          services: 'service',
          exclusions: 'service'
        };
        activePageKey = map[item.collectionKey] || 'home';
        Admin.activateSection('pages');
      } else if (item.type === 'global') {
        activeGlobalKey = item.id;
        Admin.activateSection('globals');
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})(window);
