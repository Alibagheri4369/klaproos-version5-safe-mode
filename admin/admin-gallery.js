/* ==========================================================================
   KLAPROOS INTERIEUR — Visual Gallery Management Module
   ========================================================================== */
(function (global) {
  'use strict';

  var LANGS = ['nl', 'en', 'fa'];
  var Admin = null;
  var I18n = null;

  var galleryState = null; // { chrome, chromeVersion, chromeDefaults, items }
  var galleryInstance = null;
  var previewSiteLang = 'nl';
  var inventoryCatFilter = 'all';
  var selectedGalleryIds = new Set();

  // Modal state: Chrome
  var chromeModalLang = 'nl';
  var chromeDraft = null;

  // Modal state: Item
  var editingItemId = null;
  var itemModalLang = 'nl';
  var itemDraft = null;

  // DOM Elements
  var stageEl = document.getElementById('cmsGalleryPreviewStage');
  var workSectionEl = document.getElementById('cmsGalleryWork');
  var filtersEl = document.getElementById('cmsGalleryFilters');
  var emptyEl = document.getElementById('cmsGalleryEmpty');
  var containerEl = document.getElementById('cmsAccordionGalleryContainer');
  var inventoryTitleEl = document.getElementById('cmsGalleryInventoryTitle');
  var gridEl = document.getElementById('cmsGalleryItemsGrid');

  var siteLangBtns = Array.from(document.querySelectorAll('[data-gallery-site-lang]'));
  var catFilterBtns = Array.from(document.querySelectorAll('#cmsGalleryCatFilter [data-cat-filter]'));

  // Chrome modal elements
  var chromeModal = document.getElementById('cmsGalleryChromeModal');
  var chromeForm = document.getElementById('cmsGalleryChromeForm');
  var chromeLangTabs = Array.from(document.querySelectorAll('#cmsGalleryChromeLangTabs [data-modal-lang]'));
  var chromeFieldsWrap = document.getElementById('cmsGalleryChromeFields');
  var chromeError = document.getElementById('cmsGalleryChromeError');
  var chromeRestoreBtn = document.getElementById('cmsGalleryChromeRestoreBtn');
  var chromeSaveBtn = document.getElementById('cmsGalleryChromeSaveBtn');

  var gcEyebrow = document.getElementById('gcEyebrow');
  var gcFilterAria = document.getElementById('gcFilterAria');
  var gcTitle = document.getElementById('gcTitle');
  var gcFilterAll = document.getElementById('gcFilterAll');
  var gcFilterLiving = document.getElementById('gcFilterLiving');
  var gcFilterKitchen = document.getElementById('gcFilterKitchen');
  var gcFilterBedroom = document.getElementById('gcFilterBedroom');
  var gcFilterBath = document.getElementById('gcFilterBath');
  var gcFilterWorkspace = document.getElementById('gcFilterWorkspace');
  var gcCatLiving = document.getElementById('gcCatLiving');
  var gcCatKitchen = document.getElementById('gcCatKitchen');
  var gcCatBedroom = document.getElementById('gcCatBedroom');
  var gcCatBath = document.getElementById('gcCatBath');
  var gcCatWorkspace = document.getElementById('gcCatWorkspace');
  var gcEmptyText = document.getElementById('gcEmptyText');
  var gcCtaText = document.getElementById('gcCtaText');
  var gcCtaUrl = document.getElementById('gcCtaUrl');

  // Item modal elements
  var itemModal = document.getElementById('cmsGalleryItemModal');
  var itemModalTitle = document.getElementById('cmsGalleryItemTitle');
  var itemForm = document.getElementById('cmsGalleryItemForm');
  var giCategory = document.getElementById('giCategory');
  var giOrder = document.getElementById('giOrder');
  var giVisible = document.getElementById('giVisible');
  var giShowInAll = document.getElementById('giShowInAll');
  var giDropzone = document.getElementById('giDropzone');
  var giPreviewImg = document.getElementById('giPreviewImg');
  var giImageMeta = document.getElementById('giImageMeta');
  var giFileInput = document.getElementById('giFileInput');
  var giPickBtn = document.getElementById('giPickBtn');
  var giImageResetBtn = document.getElementById('giImageResetBtn');
  var giUploadProgress = document.getElementById('giUploadProgress');
  var giUploadProgressBar = document.getElementById('giUploadProgressBar');
  var giUploadProgressText = document.getElementById('giUploadProgressText');
  var itemLangTabs = Array.from(document.querySelectorAll('#cmsGalleryItemLangTabs [data-modal-lang]'));
  var itemFieldsWrap = document.getElementById('cmsGalleryItemLangFields');
  var giLabel = document.getElementById('giLabel');
  var giTag = document.getElementById('giTag');
  var giAlt = document.getElementById('giAlt');
  var giCtaText = document.getElementById('giCtaText');
  var giCtaUrl = document.getElementById('giCtaUrl');
  var itemError = document.getElementById('cmsGalleryItemError');
  var itemRestoreBtn = document.getElementById('cmsGalleryItemRestoreBtn');
  var itemRestoreTextBtn = document.getElementById('cmsGalleryItemRestoreTextBtn');
  var itemSaveBtn = document.getElementById('cmsGalleryItemSaveBtn');

  function t(key, vars) {
    return Admin ? Admin.t(key, vars) : key;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function resolveUrl(url) {
    return Admin ? Admin.resolvePublicAssetUrl(url) : url;
  }

  function getItemTitle(item, lang) {
    if (!item || !item.i18n) return item ? item.id : '';
    var loc = item.i18n[lang];
    if (loc && loc.label) return loc.label;
    for (var i = 0; i < LANGS.length; i++) {
      var l = LANGS[i];
      if (item.i18n[l] && item.i18n[l].label) return item.i18n[l].label;
    }
    return item.id;
  }

  function getCategoryLabel(cat) {
    var keyMap = {
      living: 'catLiving',
      kitchen: 'catKitchen',
      bedroom: 'catBedroom',
      bath: 'catBath',
      workspace: 'catWorkspace'
    };
    return keyMap[cat] ? t(keyMap[cat]) : cat;
  }

  function isItemLangComplete(loc) {
    return Boolean(loc && loc.label && loc.label.trim());
  }

  function isChromeLangComplete(loc) {
    return Boolean(loc && loc.title && loc.title.trim() && loc.eyebrow && loc.eyebrow.trim());
  }

  async function loadGallery() {
    if (!Admin || !Admin.isAuthenticated()) return;
    var res = await Admin.apiFetch('/api/admin/gallery');
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    galleryState = {
      chrome: res.data.chrome,
      chromeVersion: res.data.chromeVersion,
      chromeDefaults: res.data.chromeDefaults,
      items: (res.data.items || []).slice().sort(function (a, b) {
        return (a.displayOrder || 0) - (b.displayOrder || 0);
      })
    };
    renderStage();
    renderInventory();
  }

  function renderStage() {
    if (!galleryState || !containerEl) return;
    if (stageEl) {
      stageEl.setAttribute('dir', previewSiteLang === 'fa' ? 'rtl' : 'ltr');
    }

    if (!galleryInstance && global.AccordionGallery) {
      galleryInstance = new global.AccordionGallery(containerEl, {
        height: 460,
        gap: 12,
        radius: 16,
        expandRatio: 0.5,
        accentColor: '#c9a227',
        overlayColor: '#0a0806',
        trigger: 'hover',
        grayscale: true,
        lang: previewSiteLang,
        sectionEl: workSectionEl,
        filtersEl: filtersEl,
        emptyEl: emptyEl,
        cmsMode: true,
        disableAutoFetch: true,
        externalData: galleryState,
        onEditItem: function (itemId) {
          openItemModal(itemId);
        }
      });
    }

    if (galleryInstance) {
      galleryInstance.applyCmsData(
        { chrome: galleryState.chrome, items: galleryState.items },
        previewSiteLang
      );
      if (Admin.getActiveSection() === 'gallery') {
        requestAnimationFrame(function () {
          if (galleryInstance) galleryInstance.measureAndApply(false);
        });
      }
    }
  }

  function renderInventory() {
    if (!galleryState || !gridEl) return;
    var allItems = galleryState.items || [];
    if (inventoryTitleEl) {
      inventoryTitleEl.textContent = t('galleryAllItemsTitle', { count: allItems.length });
    }

    var filtered = inventoryCatFilter === 'all'
      ? allItems
      : allItems.filter(function (it) { return it.category === inventoryCatFilter; });

    gridEl.textContent = '';

    filtered.forEach(function (item) {
      var globalIndex = allItems.findIndex(function (it) { return it.id === item.id; });
      var card = document.createElement('article');
      card.className = 'cms-item-card' + (!item.isVisible ? ' is-hidden-item' : '');
      card.dataset.itemId = item.id;

      // Media box
      var media = document.createElement('div');
      media.className = 'cms-item-card__media';
      var topCheck = document.createElement('label');
      topCheck.className = 'cms-card-select-pill';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedGalleryIds.has(item.id);
      cb.setAttribute('aria-label', getItemTitle(item, previewSiteLang));
      cb.addEventListener('change', function () {
        if (cb.checked) selectedGalleryIds.add(item.id);
        else selectedGalleryIds.delete(item.id);
        updateGalleryBulkBar();
      });
      topCheck.appendChild(cb);
      media.appendChild(topCheck);

      var img = document.createElement('img');
      img.src = resolveUrl(item.imageUrl);
      img.alt = getItemTitle(item, previewSiteLang);
      img.loading = 'lazy';
      media.appendChild(img);

      var badges = document.createElement('div');
      badges.className = 'cms-item-card__badges';

      var catChip = document.createElement('span');
      catChip.className = 'cms-chip';
      catChip.textContent = getCategoryLabel(item.category);
      badges.appendChild(catChip);

      if (item.showInAll) {
        var allChip = document.createElement('span');
        allChip.className = 'cms-chip cms-chip--accent';
        allChip.textContent = t('galleryBadgeAllTab');
        badges.appendChild(allChip);
      }

      if (!item.isVisible) {
        var hidChip = document.createElement('span');
        hidChip.className = 'cms-chip cms-chip--hidden';
        hidChip.textContent = t('galleryHidden');
        badges.appendChild(hidChip);
      }

      media.appendChild(badges);
      card.appendChild(media);

      // Card body
      var body = document.createElement('div');
      body.className = 'cms-item-card__body';

      var top = document.createElement('div');
      top.className = 'cms-item-card__top';
      var orderSpan = document.createElement('span');
      orderSpan.textContent = '#' + String(item.displayOrder || (globalIndex + 1));
      var idSpan = document.createElement('span');
      idSpan.textContent = item.id;
      top.append(orderSpan, idSpan);

      var titleEl = document.createElement('h3');
      titleEl.className = 'cms-item-card__title';
      titleEl.textContent = getItemTitle(item, previewSiteLang);

      var tagEl = document.createElement('div');
      tagEl.className = 'cms-item-card__tag';
      var loc = (item.i18n && item.i18n[previewSiteLang]) || {};
      tagEl.textContent = loc.tag || '';

      var langsRow = document.createElement('div');
      langsRow.className = 'cms-item-card__langs';
      LANGS.forEach(function (l) {
        var ok = isItemLangComplete(item.i18n && item.i18n[l]);
        var lChip = document.createElement('span');
        lChip.className = 'cms-chip ' + (ok ? 'cms-chip--ok' : 'cms-chip--warn');
        lChip.textContent = l.toUpperCase() + (ok ? ' ✓' : ' •');
        langsRow.appendChild(lChip);
      });

      body.append(top, titleEl, tagEl, langsRow);
      card.appendChild(body);

      // Actions footer
      var actions = document.createElement('div');
      actions.className = 'cms-item-card__actions';

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'adm-act-btn';
      editBtn.textContent = t('btnEdit');
      editBtn.addEventListener('click', function () { openItemModal(item.id); });
      actions.appendChild(editBtn);

      var replaceBtn = document.createElement('button');
      replaceBtn.type = 'button';
      replaceBtn.className = 'adm-act-btn';
      replaceBtn.textContent = t('galleryReplaceImage');
      replaceBtn.addEventListener('click', function () {
        openItemModal(item.id, { focusUpload: true });
      });
      actions.appendChild(replaceBtn);

      var visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'adm-act-btn';
      visBtn.textContent = item.isVisible ? t('galleryHide') : t('galleryShow');
      visBtn.addEventListener('click', function () { toggleItemVisibility(item); });
      actions.appendChild(visBtn);

      var upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'adm-act-btn';
      upBtn.textContent = '↑';
      upBtn.title = t('galleryMoveUp');
      upBtn.disabled = globalIndex <= 0;
      upBtn.addEventListener('click', function () { moveItemOrder(item.id, -1); });
      actions.appendChild(upBtn);

      var downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'adm-act-btn';
      downBtn.textContent = '↓';
      downBtn.title = t('galleryMoveDown');
      downBtn.disabled = globalIndex >= allItems.length - 1;
      downBtn.addEventListener('click', function () { moveItemOrder(item.id, 1); });
      actions.appendChild(downBtn);

      if (item.hasDefaultSnapshot) {
        var rstBtn = document.createElement('button');
        rstBtn.type = 'button';
        rstBtn.className = 'adm-act-btn';
        rstBtn.textContent = t('galleryRestoreItem');
        rstBtn.addEventListener('click', function () { confirmRestoreItem(item, 'all'); });
        actions.appendChild(rstBtn);
      } else {
        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'adm-act-btn adm-act-btn--reject';
        delBtn.textContent = t('galleryDeleteItem');
        delBtn.addEventListener('click', function () { confirmDeleteCustomItem(item); });
        actions.appendChild(delBtn);
      }

      card.appendChild(actions);
      gridEl.appendChild(card);
    });
    updateGalleryBulkBar();
  }

  function updateGalleryBulkBar() {
    var bar = document.getElementById('cmsGalleryBulkBar');
    var countEl = document.getElementById('cmsGalleryBulkCount');
    if (!bar || !countEl) return;
    var count = selectedGalleryIds.size;
    bar.hidden = count === 0;
    countEl.textContent = t('bulkSelected', { count: count });
  }

  async function runGalleryBulkAction(action) {
    var ids = Array.from(selectedGalleryIds);
    if (!ids.length) return;
    var exec = async function () {
      var res = await Admin.apiFetch('/api/admin/gallery/items/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ids, action: action })
      });
      if (!res.ok || !res.data.success) {
        Admin.showToast('error', res.data.error || t('errorGeneric'));
        return;
      }
      selectedGalleryIds.clear();
      updateGalleryBulkBar();
      Admin.showToast('success', t('bulkApplied', { count: res.data.affected || 0 }));
      await loadGallery();
    };
    if (action === 'delete') {
      Admin.openConfirmDialog(t('confirmAction'), t('bulkDeleteConfirmMsg', { count: ids.length }), exec);
    } else {
      await exec();
    }
  }

  async function toggleItemVisibility(item) {
    var res = await Admin.apiFetch('/api/admin/gallery/items/' + encodeURIComponent(item.id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isVisible: !item.isVisible,
        expectedVersion: item.version
      })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.showToast('success', t('gallerySavedItem'));
    await loadGallery();
  }

  async function moveItemOrder(itemId, delta) {
    if (!galleryState || !galleryState.items) return;
    var list = galleryState.items.slice();
    var idx = list.findIndex(function (it) { return it.id === itemId; });
    if (idx === -1) return;

    var targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    var swapped = list[targetIdx];
    list[targetIdx] = list[idx];
    list[idx] = swapped;

    var order = list.map(function (it) { return it.id; });
    var res = await Admin.apiFetch('/api/admin/gallery/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: order })
    });
    if (!res.ok || !res.data.success) {
      Admin.showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    Admin.showToast('success', t('orderSaved'));
    await loadGallery();
  }

  function confirmRestoreItem(item, scope) {
    var name = getItemTitle(item, previewSiteLang);
    var isTextOnly = scope === 'text';
    Admin.openConfirmDialog(
      isTextOnly ? t('restoreGalleryTextTitle') : t('galleryRestoreItemTitle'),
      isTextOnly ? t('restoreGalleryTextMsg', { name: name }) : t('galleryRestoreItemMsg', { name: name }),
      async function () {
        var res = await Admin.apiFetch('/api/admin/gallery/items/' + encodeURIComponent(item.id) + '/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope: scope || 'all' })
        });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.setDirty('galleryItem', false);
        itemModal.hidden = true;
        Admin.showToast('success', t('galleryRestoredItem'));
        await loadGallery();
      }
    );
  }

  function confirmDeleteCustomItem(item) {
    var name = getItemTitle(item, previewSiteLang);
    Admin.openConfirmDialog(
      t('galleryDeleteCustomTitle'),
      t('galleryDeleteCustomMsg', { name: name }),
      async function () {
        var res = await Admin.apiFetch('/api/admin/gallery/items/' + encodeURIComponent(item.id), {
          method: 'DELETE'
        });
        if (!res.ok || !res.data.success) {
          Admin.showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        Admin.showToast('success', t('galleryDeletedItem'));
        await loadGallery();
      }
    );
  }

  // =========================================================================
  // GALLERY CHROME MODAL (Header & Filters in NL / EN / FA)
  // =========================================================================
  function readChromeFieldsIntoDraft() {
    if (!chromeDraft) return;
    chromeDraft[chromeModalLang] = {
      eyebrow: gcEyebrow.value,
      filterAriaLabel: gcFilterAria.value,
      title: gcTitle.value,
      filters: {
        all: gcFilterAll.value,
        living: gcFilterLiving.value,
        kitchen: gcFilterKitchen.value,
        bedroom: gcFilterBedroom.value,
        bath: gcFilterBath.value,
        workspace: gcFilterWorkspace.value
      },
      cats: {
        living: gcCatLiving.value,
        kitchen: gcCatKitchen.value,
        bedroom: gcCatBedroom.value,
        bath: gcCatBath.value,
        workspace: gcCatWorkspace.value
      },
      emptyText: gcEmptyText.value,
      ctaText: gcCtaText.value,
      ctaUrl: gcCtaUrl.value
    };
  }

  function renderChromeLangFields() {
    if (!chromeDraft) return;
    var d = chromeDraft[chromeModalLang] || {};
    var f = d.filters || {};
    var c = d.cats || {};
    if (chromeFieldsWrap) {
      chromeFieldsWrap.setAttribute('dir', chromeModalLang === 'fa' ? 'rtl' : 'ltr');
    }
    gcEyebrow.value = d.eyebrow || '';
    gcFilterAria.value = d.filterAriaLabel || '';
    gcTitle.value = d.title || '';
    gcFilterAll.value = f.all || '';
    gcFilterLiving.value = f.living || '';
    gcFilterKitchen.value = f.kitchen || '';
    gcFilterBedroom.value = f.bedroom || '';
    gcFilterBath.value = f.bath || '';
    gcFilterWorkspace.value = f.workspace || '';
    gcCatLiving.value = c.living || '';
    gcCatKitchen.value = c.kitchen || '';
    gcCatBedroom.value = c.bedroom || '';
    gcCatBath.value = c.bath || '';
    gcCatWorkspace.value = c.workspace || '';
    gcEmptyText.value = d.emptyText || '';
    gcCtaText.value = d.ctaText || '';
    gcCtaUrl.value = d.ctaUrl || 'consultation.html';

    chromeLangTabs.forEach(function (tab) {
      var l = tab.getAttribute('data-modal-lang');
      tab.classList.toggle('is-active', l === chromeModalLang);
      var dot = tab.querySelector('.cms-lang-dot');
      if (dot) {
        var complete = isChromeLangComplete(chromeDraft[l]);
        dot.classList.toggle('is-complete', complete);
        dot.classList.toggle('is-incomplete', !complete);
      }
    });
  }

  function openChromeModal() {
    if (!galleryState || !galleryState.chrome) return;
    chromeError.hidden = true;
    chromeDraft = deepClone(galleryState.chrome);
    chromeModalLang = previewSiteLang;
    Admin.setDirty('galleryChrome', false);
    renderChromeLangFields();
    chromeModal.hidden = false;
  }

  chromeLangTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      readChromeFieldsIntoDraft();
      chromeModalLang = tab.getAttribute('data-modal-lang') || 'nl';
      renderChromeLangFields();
    });
  });

  if (chromeFieldsWrap) {
    chromeFieldsWrap.addEventListener('input', function () {
      Admin.setDirty('galleryChrome', true);
    });
  }

  if (chromeForm) {
    chromeForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      chromeError.hidden = true;
      readChromeFieldsIntoDraft();

      chromeSaveBtn.disabled = true;
      var res = await Admin.apiFetch('/api/admin/gallery/chrome', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chrome: chromeDraft,
          expectedVersion: galleryState ? galleryState.chromeVersion : undefined
        })
      });
      chromeSaveBtn.disabled = false;

      if (!res.ok || !res.data.success) {
        chromeError.textContent = res.data.error || t('errorGeneric');
        chromeError.hidden = false;
        return;
      }

      Admin.setDirty('galleryChrome', false);
      chromeModal.hidden = true;
      Admin.showToast('success', t('gallerySavedChrome'));
      await loadGallery();
    });
  }

  if (chromeRestoreBtn) {
    chromeRestoreBtn.addEventListener('click', function () {
      Admin.openConfirmDialog(
        t('galleryRestoreChromeTitle'),
        t('galleryRestoreChromeMsg'),
        async function () {
          var res = await Admin.apiFetch('/api/admin/gallery/chrome/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          if (!res.ok || !res.data.success) {
            Admin.showToast('error', res.data.error || t('errorGeneric'));
            return;
          }
          Admin.setDirty('galleryChrome', false);
          chromeModal.hidden = true;
          Admin.showToast('success', t('galleryRestoredChrome'));
          await loadGallery();
        }
      );
    });
  }

  // =========================================================================
  // GALLERY ITEM MODAL (Create / Edit + Image Upload + NL / EN / FA)
  // =========================================================================
  function readItemFieldsIntoDraft() {
    if (!itemDraft) return;
    itemDraft.category = giCategory.value;
    itemDraft.displayOrder = Math.max(1, Number(giOrder.value) || 1);
    itemDraft.isVisible = giVisible.checked;
    itemDraft.showInAll = giShowInAll.checked;
    itemDraft.i18n[itemModalLang] = {
      label: giLabel.value,
      tag: giTag.value,
      alt: giAlt.value,
      ctaText: giCtaText.value,
      ctaUrl: giCtaUrl.value || 'consultation.html'
    };
  }

  function refreshItemImagePreview() {
    if (!itemDraft) return;
    giPreviewImg.src = resolveUrl(itemDraft.imageUrl || 'img/living-1.webp');
    var meta = itemDraft.imageMeta || {};
    if (meta.width && meta.height) {
      giImageMeta.textContent = t('uploadMetaFormat', {
        w: meta.width,
        h: meta.height,
        size: I18n ? I18n.formatBytes(meta.byteSize || 0) : ''
      });
    } else {
      giImageMeta.textContent = itemDraft.imageUrl || '';
    }

    var existing = editingItemId && galleryState
      ? galleryState.items.find(function (it) { return it.id === editingItemId; })
      : null;
    var defaultImg = existing && existing.defaultSnapshot ? existing.defaultSnapshot.imageUrl : null;
    giImageResetBtn.hidden = !(defaultImg && itemDraft.imageUrl !== defaultImg);
  }

  function renderItemLangFields() {
    if (!itemDraft) return;
    var loc = itemDraft.i18n[itemModalLang] || {};
    if (itemFieldsWrap) {
      itemFieldsWrap.setAttribute('dir', itemModalLang === 'fa' ? 'rtl' : 'ltr');
    }
    giLabel.value = loc.label || '';
    giTag.value = loc.tag || '';
    giAlt.value = loc.alt || '';
    giCtaText.value = loc.ctaText || '';
    giCtaUrl.value = loc.ctaUrl || 'consultation.html';

    itemLangTabs.forEach(function (tab) {
      var l = tab.getAttribute('data-modal-lang');
      tab.classList.toggle('is-active', l === itemModalLang);
      var dot = tab.querySelector('.cms-lang-dot');
      if (dot) {
        var ok = isItemLangComplete(itemDraft.i18n[l]);
        dot.classList.toggle('is-complete', ok);
        dot.classList.toggle('is-incomplete', !ok);
      }
    });
  }

  function openItemModal(itemId, opts) {
    itemError.hidden = true;
    editingItemId = itemId || null;
    itemModalLang = previewSiteLang;
    Admin.setDirty('galleryItem', false);

    if (editingItemId && galleryState) {
      var existing = galleryState.items.find(function (it) { return it.id === editingItemId; });
      if (!existing) return;
      itemModalTitle.textContent = t('galleryItemModalEdit');
      itemDraft = deepClone({
        category: existing.category,
        displayOrder: existing.displayOrder,
        isVisible: existing.isVisible,
        showInAll: existing.showInAll,
        imageUrl: existing.imageUrl,
        imageMeta: existing.imageMeta || {},
        i18n: existing.i18n,
        version: existing.version,
        hasDefaultSnapshot: existing.hasDefaultSnapshot,
        defaultSnapshot: existing.defaultSnapshot || null
      });
      itemRestoreBtn.hidden = !existing.hasDefaultSnapshot;
      itemRestoreTextBtn.hidden = !existing.hasDefaultSnapshot;
    } else {
      itemModalTitle.textContent = t('galleryItemModalNew');
      var nextOrder = galleryState && galleryState.items ? galleryState.items.length + 1 : 26;
      itemDraft = {
        category: inventoryCatFilter !== 'all' ? inventoryCatFilter : 'living',
        displayOrder: nextOrder,
        isVisible: true,
        showInAll: false,
        imageUrl: '',
        imageMeta: {},
        i18n: {
          nl: { label: '', tag: '', alt: '', ctaText: '', ctaUrl: 'consultation.html' },
          en: { label: '', tag: '', alt: '', ctaText: '', ctaUrl: 'consultation.html' },
          fa: { label: '', tag: '', alt: '', ctaText: '', ctaUrl: 'consultation.html' }
        },
        hasDefaultSnapshot: false
      };
      itemRestoreBtn.hidden = true;
      itemRestoreTextBtn.hidden = true;
    }

    giCategory.value = itemDraft.category;
    giOrder.value = String(itemDraft.displayOrder);
    giVisible.checked = Boolean(itemDraft.isVisible);
    giShowInAll.checked = Boolean(itemDraft.showInAll);

    refreshItemImagePreview();
    renderItemLangFields();
    itemModal.hidden = false;

    if (opts && opts.focusUpload && giPickBtn) {
      setTimeout(function () { giPickBtn.focus(); }, 60);
    }
  }

  itemLangTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      readItemFieldsIntoDraft();
      itemModalLang = tab.getAttribute('data-modal-lang') || 'nl';
      renderItemLangFields();
    });
  });

  [giCategory, giOrder, giVisible, giShowInAll].forEach(function (el) {
    if (el) {
      el.addEventListener('change', function () {
        Admin.setDirty('galleryItem', true);
      });
    }
  });
  if (itemFieldsWrap) {
    itemFieldsWrap.addEventListener('input', function () {
      Admin.setDirty('galleryItem', true);
      readItemFieldsIntoDraft();
      itemLangTabs.forEach(function (tab) {
        var l = tab.getAttribute('data-modal-lang');
        var dot = tab.querySelector('.cms-lang-dot');
        if (dot) {
          var ok = isItemLangComplete(itemDraft.i18n[l]);
          dot.classList.toggle('is-complete', ok);
          dot.classList.toggle('is-incomplete', !ok);
        }
      });
    });
  }

  if (giImageResetBtn) {
    giImageResetBtn.addEventListener('click', function () {
      if (!itemDraft || !itemDraft.defaultSnapshot) return;
      itemDraft.imageUrl = itemDraft.defaultSnapshot.imageUrl;
      itemDraft.imageMeta = { source: 'baseline-restored' };
      Admin.setDirty('galleryItem', true);
      refreshItemImagePreview();
    });
  }

  if (itemRestoreBtn) {
    itemRestoreBtn.addEventListener('click', function () {
      if (!editingItemId || !galleryState) return;
      var item = galleryState.items.find(function (it) { return it.id === editingItemId; });
      if (item) confirmRestoreItem(item, 'all');
    });
  }

  if (itemRestoreTextBtn) {
    itemRestoreTextBtn.addEventListener('click', function () {
      if (!editingItemId || !galleryState) return;
      var item = galleryState.items.find(function (it) { return it.id === editingItemId; });
      if (item) confirmRestoreItem(item, 'text');
    });
  }

  if (itemForm) {
    itemForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      itemError.hidden = true;
      readItemFieldsIntoDraft();

      if (!itemDraft.imageUrl) {
        itemError.textContent = t('validationImageRequired');
        itemError.hidden = false;
        return;
      }

      var hasAnyTitle = LANGS.some(function (l) {
        return itemDraft.i18n[l] && itemDraft.i18n[l].label && itemDraft.i18n[l].label.trim();
      });
      if (!hasAnyTitle) {
        itemError.textContent = t('validationTitleRequired');
        itemError.hidden = false;
        return;
      }

      var payload = {
        category: itemDraft.category,
        displayOrder: itemDraft.displayOrder,
        isVisible: itemDraft.isVisible,
        showInAll: itemDraft.showInAll,
        imageUrl: itemDraft.imageUrl,
        imageMeta: itemDraft.imageMeta,
        i18n: itemDraft.i18n
      };
      if (editingItemId && itemDraft.version !== undefined) {
        payload.expectedVersion = itemDraft.version;
      }

      itemSaveBtn.disabled = true;
      var res = await Admin.apiFetch(
        editingItemId
          ? '/api/admin/gallery/items/' + encodeURIComponent(editingItemId)
          : '/api/admin/gallery/items',
        {
          method: editingItemId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      );
      itemSaveBtn.disabled = false;

      if (!res.ok || !res.data.success) {
        itemError.textContent = res.data.error || t('errorGeneric');
        itemError.hidden = false;
        return;
      }

      Admin.setDirty('galleryItem', false);
      itemModal.hidden = true;
      Admin.showToast('success', editingItemId ? t('gallerySavedItem') : t('galleryCreatedItem'));
      await loadGallery();
    });
  }

  // =========================================================================
  // WIRING & INITIALIZATION
  // =========================================================================
  function bindEvents() {
    Admin = global.KlaproosAdmin;
    I18n = global.AdminI18n;
    if (!Admin) return;

    Admin.bindDropzone({
      dropzone: giDropzone,
      fileInput: giFileInput,
      pickBtn: giPickBtn,
      progressWrap: giUploadProgress,
      progressBar: giUploadProgressBar,
      progressText: giUploadProgressText,
      purpose: 'gallery',
      onUploaded: function (result) {
        if (!itemDraft) return;
        itemDraft.imageUrl = result.url;
        itemDraft.imageMeta = result.meta || {};
        Admin.setDirty('galleryItem', true);
        refreshItemImagePreview();
      },
      onError: function (msg) {
        if (itemError) {
          itemError.textContent = msg;
          itemError.hidden = false;
        }
      }
    });

    siteLangBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var lang = btn.getAttribute('data-gallery-site-lang');
        if (!LANGS.includes(lang)) return;
        previewSiteLang = lang;
        siteLangBtns.forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderStage();
        renderInventory();
      });
    });

    catFilterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        inventoryCatFilter = btn.getAttribute('data-cat-filter') || 'all';
        catFilterBtns.forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderInventory();
      });
    });

    var addBtn = document.getElementById('cmsGalleryAddBtn');
    if (addBtn) {
      addBtn.addEventListener('click', function () { openItemModal(null); });
    }

    var editChromeBtn = document.getElementById('cmsGalleryEditChromeBtn');
    if (editChromeBtn) editChromeBtn.addEventListener('click', openChromeModal);

    var pinHeader = document.getElementById('cmsGalleryChromePinHeader');
    if (pinHeader) pinHeader.addEventListener('click', openChromeModal);

    var pinFilters = document.getElementById('cmsGalleryChromePinFilters');
    if (pinFilters) pinFilters.addEventListener('click', openChromeModal);

    var restoreAllBtn = document.getElementById('cmsGalleryRestoreAllBtn');
    if (restoreAllBtn) {
      restoreAllBtn.addEventListener('click', function () {
        Admin.openConfirmDialog(
          t('galleryRestoreAllTitle'),
          t('galleryRestoreAllMsg'),
          async function () {
            var res = await Admin.apiFetch('/api/admin/gallery/restore-all', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            if (!res.ok || !res.data.success) {
              Admin.showToast('error', res.data.error || t('errorGeneric'));
              return;
            }
            Admin.showToast('success', t('galleryRestoredAll'));
            await loadGallery();
          }
        );
      });
    }

    var bulkShowBtn = document.getElementById('cmsGalleryBulkShow');
    if (bulkShowBtn) bulkShowBtn.addEventListener('click', function () { runGalleryBulkAction('show'); });
    var bulkHideBtn = document.getElementById('cmsGalleryBulkHide');
    if (bulkHideBtn) bulkHideBtn.addEventListener('click', function () { runGalleryBulkAction('hide'); });
    var bulkDelBtn = document.getElementById('cmsGalleryBulkDelete');
    if (bulkDelBtn) bulkDelBtn.addEventListener('click', function () { runGalleryBulkAction('delete'); });
    var bulkClearBtn = document.getElementById('cmsGalleryBulkClear');
    if (bulkClearBtn) {
      bulkClearBtn.addEventListener('click', function () {
        selectedGalleryIds.clear();
        renderInventory();
      });
    }

    Admin.onAuthReady(loadGallery);
    Admin.onRefresh('gallery', loadGallery);
    Admin.onSectionShow('gallery', function () {
      if (!galleryState) {
        loadGallery();
      } else if (galleryInstance) {
        requestAnimationFrame(function () {
          galleryInstance.measureAndApply(false);
        });
      }
    });
    Admin.onUiLangChange(function () {
      if (galleryState) renderInventory();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})(window);
