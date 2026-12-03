/* ==========================================================================
   KLAPROOS INTERIEUR — Studio CMS Core Controller
   - Preserves existing Customer Reviews CMS, auth, CSRF & SQLite workflow
   - Coordinates EN (LTR) / FA (RTL) CMS interface localization
   - Hosts section navigation (Reviews / Gallery / Before & After) & XHR uploader
   ========================================================================== */
(function (global) {
  'use strict';

  var I18n = global.AdminI18n;

  let csrfToken = '';
  let isAuthenticated = false;
  let currentAdmin = null;
  let currentReviews = [];
  let currentStatusFilter = '';
  let currentPage = 1;
  let totalPages = 1;
  let activeViewReviewId = null;
  let pendingConfirmHandler = null;
  let activeSection = 'dashboard';
  let lastStatsData = null;
  const selectedReviewIds = new Set();

  const dirtyScopes = new Set();
  const authReadyCallbacks = [];
  const sectionShowCallbacks = {};
  const refreshCallbacks = {};
  const uiLangCallbacks = [];

  const authShell = document.getElementById('admAuthShell');
  const appShell = document.getElementById('admApp');
  const setupForm = document.getElementById('admSetupForm');
  const loginForm = document.getElementById('admLoginForm');
  const setupError = document.getElementById('setupError');
  const loginError = document.getElementById('loginError');
  const adminBadge = document.getElementById('admAdminBadge');

  const navButtons = Array.from(document.querySelectorAll('.cms-nav-btn[data-cms-section]'));
  const sectionEls = {
    dashboard: document.getElementById('cmsSectionDashboard'),
    pages: document.getElementById('cmsSectionPages'),
    globals: document.getElementById('cmsSectionGlobals'),
    seo: document.getElementById('cmsSectionSeo'),
    media: document.getElementById('cmsSectionMedia'),
    history: document.getElementById('cmsSectionHistory'),
    reviews: document.getElementById('cmsSectionReviews'),
    gallery: document.getElementById('cmsSectionGallery'),
    'before-after': document.getElementById('cmsSectionBeforeAfter')
  };
  const ALL_SECTIONS = Object.keys(sectionEls);
  const unsavedBadge = document.getElementById('cmsUnsavedBadge');
  const uiLangButtons = Array.from(document.querySelectorAll('[data-cms-ui-lang]'));

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiPublished = document.getElementById('kpiPublished');
  const kpiPending = document.getElementById('kpiPending');
  const kpiRejected = document.getElementById('kpiRejected');
  const kpiAvg = document.getElementById('kpiAvg');
  const kpiFiveStar = document.getElementById('kpiFiveStar');
  const demoNotice = document.getElementById('admDemoNotice');
  const recentList = document.getElementById('admRecentList');

  const filterQuery = document.getElementById('filterQuery');
  const filterRating = document.getElementById('filterRating');
  const filterLanguage = document.getElementById('filterLanguage');
  const filterDemo = document.getElementById('filterDemo');
  const filterDateFrom = document.getElementById('filterDateFrom');
  const filterDateTo = document.getElementById('filterDateTo');
  const filterSort = document.getElementById('filterSort');
  const statusTabs = Array.from(document.querySelectorAll('.adm-status-tabs .adm-tab[data-status]'));

  const tableBody = document.getElementById('admTableBody');
  const paginationInfo = document.getElementById('admPaginationInfo');
  const prevPageBtn = document.getElementById('admPrevPage');
  const nextPageBtn = document.getElementById('admNextPage');

  const toastSuccess = document.getElementById('admToastSuccess');
  const toastError = document.getElementById('admToastError');
  let toastTimer = null;

  // Modals (Reviews + Confirm)
  const viewModal = document.getElementById('admViewModal');
  const viewModalBody = document.getElementById('admViewModalBody');
  const viewToEditBtn = document.getElementById('admViewToEditBtn');

  const editModal = document.getElementById('admEditModal');
  const editForm = document.getElementById('admEditForm');
  const editReviewId = document.getElementById('editReviewId');
  const editCustomerName = document.getElementById('editCustomerName');
  const editCustomerCity = document.getElementById('editCustomerCity');
  const editRating = document.getElementById('editRating');
  const editLanguage = document.getElementById('editLanguage');
  const editStatus = document.getElementById('editStatus');
  const editReviewText = document.getElementById('editReviewText');
  const editIsFeatured = document.getElementById('editIsFeatured');
  const editIsVerified = document.getElementById('editIsVerified');
  const editFormError = document.getElementById('editFormError');
  const editSaveBtn = document.getElementById('editSaveBtn');

  const confirmModal = document.getElementById('admConfirmModal');
  const confirmTitle = document.getElementById('confirmTitle');
  const confirmMessage = document.getElementById('confirmMessage');
  const confirmProceedBtn = document.getElementById('confirmProceedBtn');

  function t(key, vars) {
    return I18n ? I18n.t(key, vars) : key;
  }

  function showToast(type, message) {
    if (toastTimer) clearTimeout(toastTimer);
    toastSuccess.hidden = true;
    toastError.hidden = true;
    const el = type === 'error' ? toastError : toastSuccess;
    el.textContent = message;
    el.hidden = false;
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 4500);
  }

  function setDirty(scope, isDirty) {
    if (!scope || scope === '_sync') {
      // Just re-sync UI badge
    } else if (isDirty) {
      dirtyScopes.add(scope);
    } else {
      dirtyScopes.delete(scope);
    }
    if (unsavedBadge) {
      unsavedBadge.hidden = dirtyScopes.size === 0;
    }
  }

  function hasUnsavedChanges() {
    return dirtyScopes.size > 0;
  }

  function formatBytes(bytes) {
    if (I18n && typeof I18n.formatBytes === 'function') {
      return I18n.formatBytes(bytes);
    }
    const b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function resolvePublicAssetUrl(url) {
    if (!url) return '';
    if (url.charAt(0) === '/' || /^https?:\/\//i.test(url)) return url;
    return '/' + url;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      const locale = I18n && I18n.getLang() === 'fa' ? 'fa-IR' : 'en-GB';
      return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }).format(new Date(iso));
    } catch {
      return String(iso).slice(0, 10);
    }
  }

  function renderStarsText(rating) {
    const r = Math.max(0, Math.min(5, Number(rating) || 0));
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }

  function applyRatingSelectTranslations(selectEl, includeAll) {
    if (!selectEl) return;
    Array.from(selectEl.options).forEach((opt) => {
      const val = opt.value;
      if (val === '' && includeAll) {
        opt.textContent = t('allRatings');
      } else if (val === '1') {
        opt.textContent = t('star1');
      } else if (['2', '3', '4', '5'].includes(val)) {
        opt.textContent = t('starsN', { n: val });
      }
    });
  }

  function syncUiLangButtons(lang) {
    uiLangButtons.forEach((btn) => {
      const isMatch = btn.getAttribute('data-cms-ui-lang') === lang;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
  }

  function applyCmsUiLanguage(lang) {
    if (!I18n) return;
    const active = I18n.setLang(lang);
    I18n.apply(document);
    syncUiLangButtons(active);
    applyRatingSelectTranslations(filterRating, true);
    applyRatingSelectTranslations(editRating, false);

    if (lastStatsData) renderStats(lastStatsData);
    if (currentReviews.length) renderTable(currentReviews);
    if (paginationInfo && paginationInfo.dataset.total !== undefined) {
      paginationInfo.textContent = t('pageInfo', {
        page: currentPage,
        totalPages,
        total: paginationInfo.dataset.total
      });
    }

    uiLangCallbacks.forEach((cb) => {
      try { cb(active); } catch (_) {}
    });
  }

  // Wire EN / FA UI language buttons immediately (even on auth screen)
  uiLangButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-cms-ui-lang');
      applyCmsUiLanguage(next);
    });
  });

  async function apiFetch(url, options = {}) {
    const opts = {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.headers || {})
      }
    };
    const method = (opts.method || 'GET').toUpperCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfToken) {
      opts.headers['X-CSRF-Token'] = csrfToken;
    }
    const resp = await fetch(url, opts);
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 401 && !url.includes('/api/admin/auth/')) {
      isAuthenticated = false;
      showAuthView(false);
    }
    return { ok: resp.ok, status: resp.status, data };
  }

  function getImageDimensions(file) {
    return new Promise((resolve) => {
      try {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const w = img.naturalWidth || 0;
          const h = img.naturalHeight || 0;
          URL.revokeObjectURL(objectUrl);
          resolve({ width: w, height: h });
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve({ width: 0, height: 0 });
        };
        img.src = objectUrl;
      } catch {
        resolve({ width: 0, height: 0 });
      }
    });
  }

  function uploadImageWithProgress({ file, purpose, progressWrap, progressBar, progressText, onProgress }) {
    return new Promise(async (resolve, reject) => {
      if (!file) {
        reject(new Error(t('validationImageRequired')));
        return;
      }
      const allowedTypes = ['image/webp', 'image/jpeg', 'image/png', 'image/avif'];
      const extOk = /\.(webp|jpe?g|png|avif)$/i.test(file.name || '');
      if (!allowedTypes.includes(file.type) && !extOk) {
        reject(new Error(t('uploadInvalidType')));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        reject(new Error(t('uploadTooLarge')));
        return;
      }

      const localDims = await getImageDimensions(file);

      if (progressWrap) progressWrap.hidden = false;
      if (progressBar) progressBar.style.width = '5%';
      if (progressText) progressText.textContent = t('uploadUploading', { pct: 5 });
      if (typeof onProgress === 'function') onProgress(5);

      const formData = new FormData();
      formData.append('purpose', purpose || 'cms');
      formData.append('image', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/media/upload', true);
      xhr.withCredentials = true;
      if (csrfToken) {
        xhr.setRequestHeader('X-CSRF-Token', csrfToken);
      }

      xhr.upload.onprogress = (ev) => {
        if (!ev.lengthComputable) return;
        const pct = Math.min(98, Math.max(5, Math.round((ev.loaded / ev.total) * 100)));
        if (progressBar) progressBar.style.width = pct + '%';
        if (progressText) progressText.textContent = t('uploadUploading', { pct });
        if (typeof onProgress === 'function') onProgress(pct);
      };

      xhr.onload = () => {
        if (progressWrap) {
          setTimeout(() => { progressWrap.hidden = true; }, 450);
        }
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch (_) {}

        if (xhr.status === 401) {
          isAuthenticated = false;
          showAuthView(false);
          reject(new Error(data.error || t('uploadFailed')));
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300 || !data.success || !data.asset) {
          reject(new Error(data.error || t('uploadFailed')));
          return;
        }
        if (progressBar) progressBar.style.width = '100%';
        if (progressText) progressText.textContent = t('uploadUploading', { pct: 100 });
        if (typeof onProgress === 'function') onProgress(100);

        const asset = data.asset;
        resolve({
          url: asset.url,
          asset,
          meta: {
            width: asset.width || localDims.width || 0,
            height: asset.height || localDims.height || 0,
            byteSize: asset.byteSize || file.size,
            mimeType: asset.mimeType || file.type,
            originalName: file.name
          }
        });
      };

      xhr.onerror = () => {
        if (progressWrap) progressWrap.hidden = true;
        reject(new Error(t('uploadFailed')));
      };

      xhr.send(formData);
    });
  }

  function bindDropzone({ dropzone, fileInput, pickBtn, progressWrap, progressBar, progressText, purpose, onUploaded, onError }) {
    if (!dropzone || !fileInput) return;

    const handleFiles = async (files) => {
      const file = files && files[0];
      if (!file) return;
      try {
        if (pickBtn) pickBtn.disabled = true;
        const result = await uploadImageWithProgress({
          file,
          purpose,
          progressWrap,
          progressBar,
          progressText
        });
        if (typeof onUploaded === 'function') onUploaded(result);
        showToast('success', t('uploadSuccess'));
      } catch (err) {
        const msg = (err && err.message) || t('uploadFailed');
        showToast('error', msg);
        if (typeof onError === 'function') onError(msg);
      } finally {
        if (pickBtn) pickBtn.disabled = false;
        fileInput.value = '';
      }
    };

    if (pickBtn) {
      pickBtn.addEventListener('click', () => fileInput.click());
    }

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length) {
        handleFiles(fileInput.files);
      }
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });

    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('is-dragover');
    });

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleFiles(e.dataTransfer.files);
      }
    });
  }

  function showAuthView(needsInitialSetup) {
    appShell.hidden = true;
    authShell.hidden = false;
    setupError.hidden = true;
    loginError.hidden = true;
    if (needsInitialSetup) {
      setupForm.hidden = false;
      loginForm.hidden = true;
    } else {
      setupForm.hidden = true;
      loginForm.hidden = false;
    }
  }

  function getRequestedSectionFromHash() {
    const raw = (global.location.hash || '').replace(/^#/, '');
    if (ALL_SECTIONS.includes(raw) && sectionEls[raw]) return raw;
    try {
      const saved = global.sessionStorage.getItem('kp_cms_active_section');
      if (ALL_SECTIONS.includes(saved) && sectionEls[saved]) return saved;
    } catch (_) {}
    return sectionEls.dashboard ? 'dashboard' : 'reviews';
  }

  function activateSection(sectionName, opts = {}) {
    if (!sectionEls[sectionName]) {
      sectionName = sectionEls.dashboard ? 'dashboard' : 'reviews';
    }
    if (!opts.skipGuard && activeSection !== sectionName && hasUnsavedChanges()) {
      openConfirmDialog(
        t('unsavedChangesTitle'),
        t('unsavedChangesMsg'),
        () => {
          dirtyScopes.clear();
          setDirty('clear', false);
          activateSection(sectionName, { skipGuard: true });
        }
      );
      return;
    }

    activeSection = sectionName;
    try {
      global.sessionStorage.setItem('kp_cms_active_section', sectionName);
      if (global.history && global.history.replaceState) {
        global.history.replaceState(null, '', '#' + sectionName);
      }
    } catch (_) {}

    navButtons.forEach((btn) => {
      const isMatch = btn.getAttribute('data-cms-section') === sectionName;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    Object.keys(sectionEls).forEach((key) => {
      if (sectionEls[key]) {
        sectionEls[key].hidden = key !== sectionName;
      }
    });

    const list = sectionShowCallbacks[sectionName] || [];
    list.forEach((cb) => {
      try { cb(); } catch (_) {}
    });
  }

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = btn.getAttribute('data-cms-section');
      activateSection(sec);
    });
  });

  function showDashboardView(admin) {
    isAuthenticated = true;
    currentAdmin = admin || null;
    authShell.hidden = true;
    appShell.hidden = false;
    if (adminBadge && admin) {
      adminBadge.textContent = `${admin.username} · ${admin.role}`;
    }

    const initialSection = getRequestedSectionFromHash();
    activateSection(initialSection, { skipGuard: true });
    loadDashboard();

    authReadyCallbacks.forEach((cb) => {
      try { cb(admin); } catch (_) {}
    });
  }

  async function checkAuthStatus() {
    const res = await apiFetch('/api/admin/auth/status');
    if (res.ok && res.data.authenticated) {
      csrfToken = res.data.csrfToken || '';
      showDashboardView(res.data.admin);
    } else {
      csrfToken = '';
      isAuthenticated = false;
      showAuthView(Boolean(res.data.needsInitialSetup));
    }
  }

  // Initial Setup Handler
  if (setupForm) {
    setupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setupError.hidden = true;
      const pw = document.getElementById('setupPassword').value;
      const pw2 = document.getElementById('setupPasswordConfirm').value;
      if (pw.length < 10) {
        setupError.textContent = t('setupPwLength');
        setupError.hidden = false;
        return;
      }
      if (pw !== pw2) {
        setupError.textContent = t('setupPwMismatch');
        setupError.hidden = false;
        return;
      }

      const res = await apiFetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw })
      });
      if (!res.ok || !res.data.success) {
        setupError.textContent = res.data.error || t('setupFailed');
        setupError.hidden = false;
        return;
      }
      csrfToken = res.data.csrfToken || '';
      setupForm.reset();
      showDashboardView(res.data.admin);
    });
  }

  // Login Handler
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.hidden = true;
      const username = document.getElementById('loginUsername').value.trim();
      const password = document.getElementById('loginPassword').value;

      const res = await apiFetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      if (!res.ok || !res.data.success) {
        if (res.data.needsInitialSetup) {
          showAuthView(true);
          return;
        }
        loginError.textContent = res.data.error || t('loginFailed');
        loginError.hidden = false;
        return;
      }

      csrfToken = res.data.csrfToken || '';
      loginForm.reset();
      showDashboardView(res.data.admin);
    });
  }

  // Logout
  document.getElementById('admLogoutBtn').addEventListener('click', async () => {
    const performLogout = async () => {
      await apiFetch('/api/admin/auth/logout', { method: 'POST' });
      csrfToken = '';
      isAuthenticated = false;
      dirtyScopes.clear();
      setDirty('clear', false);
      showAuthView(false);
    };

    if (hasUnsavedChanges()) {
      openConfirmDialog(t('unsavedChangesTitle'), t('unsavedChangesMsg'), performLogout);
      return;
    }
    await performLogout();
  });

  // Refresh button refreshes active section cleanly
  document.getElementById('admRefreshBtn').addEventListener('click', () => {
    if (activeSection === 'reviews') {
      loadDashboard();
    } else {
      const list = refreshCallbacks[activeSection] || [];
      list.forEach((cb) => {
        try { cb(); } catch (_) {}
      });
    }
  });

  // Unsaved edits browser unload guard
  global.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // =========================================================================
  // SECTION 1: EXISTING CUSTOMER REVIEWS LOGIC (100% Preserved + Localized UI)
  // =========================================================================
  async function loadDashboard() {
    await Promise.all([loadStats(), loadReviews()]);
  }

  function renderStats(data) {
    lastStatsData = data;
    const s = data.stats;
    kpiTotal.textContent = String(s.total);
    kpiPublished.textContent = String(s.published);
    kpiPending.textContent = String(s.pending);
    kpiRejected.textContent = String(s.rejected);
    kpiAvg.textContent = s.published > 0 ? Number(s.averageRating).toFixed(1) : '0.0';
    kpiFiveStar.textContent = String(s.fiveStarTotal);

    demoNotice.textContent = s.demoCount > 0
      ? t('demoNoticeSome', { count: s.demoCount })
      : t('demoNoticeNone');

    recentList.textContent = '';
    const recent = data.recentSubmissions || [];
    if (recent.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'adm-panel__sub';
      empty.textContent = t('noRecentSubmissions');
      recentList.appendChild(empty);
      return;
    }

    recent.forEach((rev) => {
      const item = document.createElement('div');
      item.className = 'adm-recent-item';
      item.addEventListener('click', () => openViewModal(rev.id));

      const top = document.createElement('div');
      top.className = 'adm-recent-item__top';
      const name = document.createElement('span');
      name.textContent = rev.customerName;
      const status = document.createElement('span');
      status.className = `adm-status-text adm-status-text--${rev.status}`;
      status.textContent = rev.status;
      top.append(name, status);

      const meta = document.createElement('div');
      meta.className = 'adm-recent-item__meta';
      meta.textContent = `${renderStarsText(rev.rating)} · ${rev.language.toUpperCase()} · ${formatDate(rev.createdAt)}`;

      item.append(top, meta);
      recentList.appendChild(item);
    });
  }

  async function loadStats() {
    const res = await apiFetch('/api/admin/reviews/stats');
    if (!res.ok || !res.data.success) return;
    renderStats(res.data);
  }

  async function loadReviews() {
    const params = new URLSearchParams({
      q: filterQuery.value.trim(),
      rating: filterRating.value,
      language: filterLanguage.value,
      status: currentStatusFilter,
      isDemo: filterDemo.value,
      dateFrom: filterDateFrom.value,
      dateTo: filterDateTo.value,
      sort: filterSort.value,
      page: String(currentPage),
      limit: '12'
    });

    const res = await apiFetch(`/api/admin/reviews?${params.toString()}`);
    if (!res.ok || !res.data.success) return;

    currentReviews = res.data.reviews || [];
    const pg = res.data.pagination || { page: 1, total: 0, totalPages: 1 };
    currentPage = pg.page;
    totalPages = pg.totalPages;

    renderTable(currentReviews);
    paginationInfo.dataset.total = String(pg.total);
    paginationInfo.textContent = t('pageInfo', {
      page: pg.page,
      totalPages: pg.totalPages,
      total: pg.total
    });
    prevPageBtn.disabled = currentPage <= 1;
    nextPageBtn.disabled = currentPage >= totalPages;
  }

  const reviewsSelectAll = document.getElementById('admReviewsSelectAll');
  const reviewsBulkBar = document.getElementById('cmsReviewsBulkBar');
  const reviewsBulkCount = document.getElementById('cmsReviewsBulkCount');
  const reviewsBulkClear = document.getElementById('cmsReviewsBulkClear');

  function updateReviewsBulkBar() {
    if (reviewsBulkBar && reviewsBulkCount) {
      reviewsBulkBar.hidden = selectedReviewIds.size === 0;
      reviewsBulkCount.textContent = t('bulkSelected', { count: selectedReviewIds.size });
    }
    if (reviewsSelectAll) {
      const visibleIds = currentReviews.map((r) => r.id);
      reviewsSelectAll.checked = visibleIds.length > 0 && visibleIds.every((id) => selectedReviewIds.has(id));
    }
  }

  async function runReviewsBulkAction(action) {
    const ids = Array.from(selectedReviewIds);
    if (!ids.length) return;
    const execute = async () => {
      const res = await apiFetch('/api/admin/reviews/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action })
      });
      if (!res.ok || !res.data.success) {
        showToast('error', res.data.error || t('errorGeneric'));
        return;
      }
      selectedReviewIds.clear();
      updateReviewsBulkBar();
      showToast('success', t('bulkApplied', { count: res.data.affected || ids.length }));
      loadDashboard();
    };
    if (action === 'delete') {
      openConfirmDialog(t('deleteReviewTitle'), t('bulkDeleteConfirmMsg', { count: ids.length }), execute);
      return;
    }
    await execute();
  }

  if (reviewsSelectAll) {
    reviewsSelectAll.addEventListener('change', () => {
      currentReviews.forEach((r) => {
        if (reviewsSelectAll.checked) selectedReviewIds.add(r.id);
        else selectedReviewIds.delete(r.id);
      });
      renderTable(currentReviews);
    });
  }

  document.querySelectorAll('[data-reviews-bulk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runReviewsBulkAction(btn.getAttribute('data-reviews-bulk'));
    });
  });

  if (reviewsBulkClear) {
    reviewsBulkClear.addEventListener('click', () => {
      selectedReviewIds.clear();
      renderTable(currentReviews);
    });
  }

  function renderTable(list) {
    tableBody.textContent = '';
    updateReviewsBulkBar();
    if (!list.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 9;
      td.className = 'adm-table-empty';
      td.textContent = t('noReviewsMatch');
      tr.appendChild(td);
      tableBody.appendChild(tr);
      return;
    }

    list.forEach((rev) => {
      const tr = document.createElement('tr');

      const tdSel = document.createElement('td');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selectedReviewIds.has(rev.id);
      cb.setAttribute('aria-label', rev.customerName);
      cb.addEventListener('change', () => {
        if (cb.checked) selectedReviewIds.add(rev.id);
        else selectedReviewIds.delete(rev.id);
        updateReviewsBulkBar();
      });
      tdSel.appendChild(cb);

      const tdCust = document.createElement('td');
      const custName = document.createElement('div');
      custName.className = 'adm-customer-name';
      custName.textContent = rev.customerName;
      tdCust.appendChild(custName);
      if (rev.customerCity) {
        const custCity = document.createElement('div');
        custCity.className = 'adm-customer-city';
        custCity.textContent = rev.customerCity;
        tdCust.appendChild(custCity);
      }
      if (rev.isDemo) {
        const demoTag = document.createElement('div');
        demoTag.className = 'adm-demo-note';
        demoTag.textContent = t('demoTag');
        tdCust.appendChild(demoTag);
      }

      const tdRating = document.createElement('td');
      tdRating.className = 'adm-stars-inline';
      tdRating.textContent = `${renderStarsText(rev.rating)} (${rev.rating})`;

      const tdText = document.createElement('td');
      const preview = document.createElement('div');
      preview.className = 'adm-preview-text';
      preview.textContent = rev.reviewText;
      tdText.appendChild(preview);

      const tdLang = document.createElement('td');
      tdLang.textContent = rev.language.toUpperCase();

      const tdStatus = document.createElement('td');
      const st = document.createElement('span');
      st.className = `adm-status-text adm-status-text--${rev.status}`;
      st.textContent = rev.status;
      tdStatus.appendChild(st);

      const tdFeat = document.createElement('td');
      const featBtn = document.createElement('button');
      featBtn.type = 'button';
      featBtn.className = rev.isFeatured ? 'adm-act-btn adm-act-btn--feature is-on' : 'adm-act-btn adm-act-btn--feature';
      featBtn.textContent = rev.isFeatured ? t('btnFeatured') : t('btnStandard');
      featBtn.addEventListener('click', () => toggleFeature(rev));
      tdFeat.appendChild(featBtn);

      const tdDate = document.createElement('td');
      tdDate.textContent = formatDate(rev.createdAt);

      const tdAct = document.createElement('td');
      const actWrap = document.createElement('div');
      actWrap.className = 'adm-actions-cell';

      const btnView = document.createElement('button');
      btnView.type = 'button';
      btnView.className = 'adm-act-btn';
      btnView.textContent = t('btnView');
      btnView.addEventListener('click', () => openViewModal(rev.id));
      actWrap.appendChild(btnView);

      if (rev.status !== 'APPROVED') {
        const btnApp = document.createElement('button');
        btnApp.type = 'button';
        btnApp.className = 'adm-act-btn adm-act-btn--approve';
        btnApp.textContent = t('btnApprove');
        btnApp.addEventListener('click', () => runStatusAction(rev.id, 'approve'));
        actWrap.appendChild(btnApp);
      }

      if (rev.status !== 'REJECTED') {
        const btnRej = document.createElement('button');
        btnRej.type = 'button';
        btnRej.className = 'adm-act-btn adm-act-btn--reject';
        btnRej.textContent = t('btnReject');
        btnRej.addEventListener('click', () => runStatusAction(rev.id, 'reject'));
        actWrap.appendChild(btnRej);
      }

      if (rev.status === 'APPROVED') {
        const btnHide = document.createElement('button');
        btnHide.type = 'button';
        btnHide.className = 'adm-act-btn';
        btnHide.textContent = t('btnHide');
        btnHide.addEventListener('click', () => runStatusAction(rev.id, 'hide'));
        actWrap.appendChild(btnHide);
      }

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'adm-act-btn';
      btnEdit.textContent = t('btnEdit');
      btnEdit.addEventListener('click', () => openEditModal(rev.id));
      actWrap.appendChild(btnEdit);

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'adm-act-btn adm-act-btn--reject';
      btnDel.textContent = t('btnDelete');
      btnDel.addEventListener('click', () => confirmDeleteReview(rev));
      actWrap.appendChild(btnDel);

      tdAct.appendChild(actWrap);
      tr.append(tdSel, tdCust, tdRating, tdText, tdLang, tdStatus, tdFeat, tdDate, tdAct);
      tableBody.appendChild(tr);
    });
  }

  async function runStatusAction(id, action) {
    const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(id)}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    if (!res.ok || !res.data.success) {
      showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    showToast('success', t('reviewStatusUpdated', { status: res.data.review.status }));
    loadDashboard();
  }

  async function toggleFeature(rev) {
    const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(rev.id)}/feature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFeatured: !rev.isFeatured })
    });
    if (!res.ok || !res.data.success) {
      showToast('error', res.data.error || t('errorGeneric'));
      return;
    }
    showToast('success', res.data.review.isFeatured ? t('reviewFeaturedOn') : t('reviewFeaturedOff'));
    loadDashboard();
  }

  async function openViewModal(id) {
    const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`);
    if (!res.ok || !res.data.success) {
      showToast('error', t('loadReviewErr'));
      return;
    }
    const rev = res.data.review;
    activeViewReviewId = rev.id;
    viewModalBody.textContent = '';

    const grid = document.createElement('div');
    grid.className = 'adm-detail-grid';

    const addLine = (label, val) => {
      const row = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `${label}: `;
      const span = document.createElement('span');
      span.textContent = val;
      row.append(strong, span);
      grid.appendChild(row);
    };

    addLine(t('viewCustomer'), rev.customerCity ? `${rev.customerName} (${rev.customerCity})` : rev.customerName);
    addLine(t('viewRating'), `${renderStarsText(rev.rating)} (${rev.rating}/5)`);
    addLine(t('viewLanguage'), rev.language.toUpperCase());
    addLine(t('viewStatus'), rev.status);
    addLine(t('viewFeatured'), rev.isFeatured ? t('yes') : t('no'));
    addLine(t('viewVerified'), rev.isVerified ? t('yes') : t('no'));
    addLine(t('viewOrigin'), rev.isDemo ? t('originDemo') : t('originCustomer'));
    addLine(t('viewSubmitted'), formatDate(rev.createdAt));

    const quote = document.createElement('div');
    quote.className = 'adm-detail-quote';
    quote.textContent = rev.reviewText;
    grid.appendChild(quote);

    viewModalBody.appendChild(grid);
    viewModal.hidden = false;
  }

  viewToEditBtn.addEventListener('click', () => {
    viewModal.hidden = true;
    if (activeViewReviewId) openEditModal(activeViewReviewId);
  });

  async function openEditModal(id) {
    editFormError.hidden = true;
    const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`);
    if (!res.ok || !res.data.success) {
      showToast('error', t('loadReviewErr'));
      return;
    }
    const rev = res.data.review;
    editReviewId.value = rev.id;
    editCustomerName.value = rev.customerName;
    editCustomerCity.value = rev.customerCity || '';
    editRating.value = String(rev.rating);
    editLanguage.value = rev.language;
    editStatus.value = rev.status;
    editReviewText.value = rev.reviewText;
    editIsFeatured.checked = Boolean(rev.isFeatured);
    editIsVerified.checked = Boolean(rev.isVerified);
    editModal.hidden = false;
  }

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    editFormError.hidden = true;

    const id = editReviewId.value;
    const payload = {
      customerName: editCustomerName.value.trim(),
      customerCity: editCustomerCity.value.trim(),
      rating: Number(editRating.value),
      language: editLanguage.value,
      status: editStatus.value,
      reviewText: editReviewText.value.trim(),
      isFeatured: editIsFeatured.checked,
      isVerified: editIsVerified.checked
    };

    editSaveBtn.disabled = true;
    const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    editSaveBtn.disabled = false;

    if (!res.ok || !res.data.success) {
      editFormError.textContent = res.data.error || t('errorGeneric');
      editFormError.hidden = false;
      return;
    }

    editModal.hidden = true;
    showToast('success', t('reviewUpdated'));
    loadDashboard();
  });

  function openConfirmDialog(title, message, onConfirm) {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    pendingConfirmHandler = onConfirm;
    confirmModal.hidden = false;
  }

  confirmProceedBtn.addEventListener('click', async () => {
    confirmModal.hidden = true;
    if (typeof pendingConfirmHandler === 'function') {
      const fn = pendingConfirmHandler;
      pendingConfirmHandler = null;
      await fn();
    }
  });

  function confirmDeleteReview(rev) {
    openConfirmDialog(
      t('deleteReviewTitle'),
      t('deleteReviewMsg', { name: rev.customerName }),
      async () => {
        const res = await apiFetch(`/api/admin/reviews/${encodeURIComponent(rev.id)}`, {
          method: 'DELETE'
        });
        if (!res.ok || !res.data.success) {
          showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        showToast('success', t('reviewDeleted'));
        loadDashboard();
      }
    );
  }

  const MODAL_DIRTY_SCOPES = {
    cmsGalleryItemModal: ['galleryItem'],
    cmsGalleryChromeModal: ['galleryChrome'],
    cmsBaProjectModal: ['baProject', 'ba-project'],
    cmsBaChromeModal: ['baChrome'],
    cmsCustomSectionModal: ['customSection'],
    cmsCollectionItemModal: ['collectionItem'],
    cmsMediaInspectorModal: ['mediaInspector'],
    admEditModal: ['reviewEdit']
  };

  function closeModalSafely(modalId, force) {
    const modal = document.getElementById(modalId);
    if (!modal || modal.hidden) return;
    const scopes = MODAL_DIRTY_SCOPES[modalId] || [];
    const hasDirty = !force && scopes.some((s) => dirtyScopes.has(s));

    if (hasDirty) {
      openConfirmDialog(t('unsavedChangesTitle'), t('unsavedChangesMsg'), () => {
        scopes.forEach((s) => dirtyScopes.delete(s));
        setDirty('_sync', false);
        modal.hidden = true;
      });
      return;
    }

    scopes.forEach((s) => dirtyScopes.delete(s));
    setDirty('_sync', false);
    modal.hidden = true;
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-close-modal');
      closeModalSafely(targetId);
    });
  });

  document.querySelectorAll('.adm-modal-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd && bd.id && bd.id !== 'admConfirmModal') {
        closeModalSafely(bd.id);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openBackdrops = Array.from(document.querySelectorAll('.adm-modal-backdrop:not([hidden])'));
    if (!openBackdrops.length) return;
    const topModal = openBackdrops[openBackdrops.length - 1];
    closeModalSafely(topModal.id);
  });

  // Topbar Global Search, Publish All & Security Modal
  const globalSearchInput = document.getElementById('cmsGlobalSearchInput');
  const globalSearchResults = document.getElementById('cmsGlobalSearchResults');
  let globalSearchTimer = null;

  function hideGlobalSearchResults() {
    if (globalSearchResults) globalSearchResults.hidden = true;
  }

  if (globalSearchInput && globalSearchResults) {
    globalSearchInput.addEventListener('input', () => {
      clearTimeout(globalSearchTimer);
      const q = globalSearchInput.value.trim();
      if (q.length < 2) {
        hideGlobalSearchResults();
        return;
      }
      globalSearchTimer = setTimeout(async () => {
        const res = await apiFetch(`/api/admin/site-cms/search?q=${encodeURIComponent(q)}`);
        globalSearchResults.textContent = '';
        if (!res.ok || !res.data.success || !res.data.results.length) {
          const empty = document.createElement('div');
          empty.className = 'adm-customer-city';
          empty.style.padding = '0.6rem 0.7rem';
          empty.textContent = t('globalSearchEmpty');
          globalSearchResults.appendChild(empty);
          globalSearchResults.hidden = false;
          return;
        }
        res.data.results.forEach((item) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cms-search-item';
          const titleEl = document.createElement('span');
          titleEl.className = 'cms-search-item__title';
          titleEl.textContent = item.title;
          const subEl = document.createElement('span');
          subEl.className = 'cms-search-item__sub';
          subEl.textContent = item.subtitle;
          btn.append(titleEl, subEl);
          btn.addEventListener('click', () => {
            hideGlobalSearchResults();
            globalSearchInput.value = '';
            if (item.type === 'review') {
              activateSection('reviews');
              openEditModal(item.id);
            } else if (item.type === 'gallery') {
              activateSection('gallery');
            } else if (item.type === 'before-after') {
              activateSection('before-after');
            } else if (global.KlaproosSiteCms && typeof global.KlaproosSiteCms.handleSearchResult === 'function') {
              global.KlaproosSiteCms.handleSearchResult(item);
            }
          });
          globalSearchResults.appendChild(btn);
        });
        globalSearchResults.hidden = false;
      }, 240);
    });

    document.addEventListener('click', (e) => {
      if (!globalSearchInput.contains(e.target) && !globalSearchResults.contains(e.target)) {
        hideGlobalSearchResults();
      }
    });
  }

  const publishAllBtn = document.getElementById('cmsPublishAllBtn');
  if (publishAllBtn) {
    publishAllBtn.addEventListener('click', () => {
      openConfirmDialog(t('publishAllConfirmTitle'), t('publishAllConfirmMsg'), async () => {
        publishAllBtn.disabled = true;
        const res = await apiFetch('/api/admin/site-cms/publish-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        publishAllBtn.disabled = false;
        if (!res.ok || !res.data.success) {
          showToast('error', res.data.error || t('errorGeneric'));
          return;
        }
        showToast('success', t('publishAllDone', { count: res.data.totalUpdated || 0 }));
        const list = refreshCallbacks[activeSection] || [];
        list.forEach((cb) => { try { cb(); } catch (_) {} });
      });
    });
  }

  const securityBtn = document.getElementById('cmsSecurityBtn');
  const securityModal = document.getElementById('cmsSecurityModal');
  const secPwForm = document.getElementById('cmsSecurityPwForm');
  const secPwEnvNotice = document.getElementById('cmsSecPwEnvNotice');
  const secPwError = document.getElementById('cmsSecPwError');
  const secSessionsList = document.getElementById('cmsSecSessionsList');

  async function loadSecurityModal() {
    if (!securityModal) return;
    if (secPwError) secPwError.hidden = true;
    const [statusRes, sessRes] = await Promise.all([
      apiFetch('/api/admin/auth/status'),
      apiFetch('/api/admin/auth/sessions')
    ]);
    const envManaged = Boolean(statusRes.data && statusRes.data.passwordManagedByEnv);
    if (secPwEnvNotice) secPwEnvNotice.hidden = !envManaged;
    if (secPwForm) secPwForm.hidden = envManaged;

    if (secSessionsList) {
      secSessionsList.textContent = '';
      const sessions = (sessRes.ok && sessRes.data.sessions) || [];
      sessions.forEach((s) => {
        const row = document.createElement('div');
        row.className = 'cms-session-row';
        const info = document.createElement('div');
        const head = document.createElement('div');
        head.style.fontWeight = '700';
        head.style.fontSize = '0.84rem';
        head.textContent = (s.ipAddress || 'unknown IP') + (s.isCurrent ? ` · ${t('secSessionCurrent')}` : '');
        const meta = document.createElement('div');
        meta.className = 'cms-session-row__meta';
        meta.textContent = `${s.userAgent || 'Browser session'} · ${formatDate(s.createdAt)}`;
        info.append(head, meta);

        const revBtn = document.createElement('button');
        revBtn.type = 'button';
        revBtn.className = 'adm-act-btn adm-act-btn--reject';
        revBtn.textContent = t('secSessionRevoke');
        revBtn.addEventListener('click', async () => {
          const delRes = await apiFetch(`/api/admin/auth/sessions/${encodeURIComponent(s.id)}`, { method: 'DELETE' });
          if (!delRes.ok || !delRes.data.success) {
            showToast('error', delRes.data.error || t('errorGeneric'));
            return;
          }
          showToast('success', t('secSessionRevoked'));
          if (delRes.data.revokedCurrent) {
            securityModal.hidden = true;
            isAuthenticated = false;
            csrfToken = '';
            showAuthView(false);
          } else {
            loadSecurityModal();
          }
        });
        row.append(info, revBtn);
        secSessionsList.appendChild(row);
      });
    }
    securityModal.hidden = false;
  }

  if (securityBtn) {
    securityBtn.addEventListener('click', loadSecurityModal);
  }

  if (secPwForm) {
    secPwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (secPwError) secPwError.hidden = true;
      const cur = document.getElementById('secCurrentPw').value;
      const next = document.getElementById('secNewPw').value;
      const conf = document.getElementById('secConfirmPw').value;
      if (next.length < 10) {
        secPwError.textContent = t('setupPwLength');
        secPwError.hidden = false;
        return;
      }
      if (next !== conf) {
        secPwError.textContent = t('setupPwMismatch');
        secPwError.hidden = false;
        return;
      }
      const res = await apiFetch('/api/admin/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: cur, newPassword: next })
      });
      if (!res.ok || !res.data.success) {
        secPwError.textContent = res.data.error || t('errorGeneric');
        secPwError.hidden = false;
        return;
      }
      csrfToken = res.data.csrfToken || csrfToken;
      secPwForm.reset();
      showToast('success', t('secPwUpdated'));
      loadSecurityModal();
    });
  }

  // Review Filters & Pagination
  statusTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      statusTabs.forEach((tEl) => tEl.classList.remove('is-active'));
      tab.classList.add('is-active');
      currentStatusFilter = tab.getAttribute('data-status') || '';
      currentPage = 1;
      loadReviews();
    });
  });

  let searchDebounce = null;
  filterQuery.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      currentPage = 1;
      loadReviews();
    }, 250);
  });

  [filterRating, filterLanguage, filterDemo, filterDateFrom, filterDateTo, filterSort].forEach((el) => {
    el.addEventListener('change', () => {
      currentPage = 1;
      loadReviews();
    });
  });

  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadReviews();
    }
  });

  nextPageBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadReviews();
    }
  });

  // Expose shared CMS bridge for Gallery, Before/After & Site CMS modules
  let mediaPickerHandler = null;

  global.KlaproosAdmin = {
    LANGS: ['nl', 'en', 'fa'],
    t,
    apiFetch,
    formatBytes,
    formatDate,
    getCsrfToken: () => csrfToken,
    setCsrfToken: (tok) => { csrfToken = tok || ''; },
    isAuthenticated: () => isAuthenticated,
    getAdmin: () => currentAdmin,
    showToast,
    openConfirmDialog,
    closeModalSafely,
    setDirty,
    setUnsaved: setDirty,
    hasUnsavedChanges,
    resolvePublicAssetUrl,
    uploadImageWithProgress,
    uploadImage: (file, purpose, onProgress) => uploadImageWithProgress({ file, purpose, onProgress }),
    bindDropzone,
    activateSection,
    getActiveSection: () => activeSection,
    registerSection: (section, handlers = {}) => {
      if (handlers.onShow) {
        if (!sectionShowCallbacks[section]) sectionShowCallbacks[section] = [];
        sectionShowCallbacks[section].push(handlers.onShow);
      }
      if (handlers.onRefresh) {
        if (!refreshCallbacks[section]) refreshCallbacks[section] = [];
        refreshCallbacks[section].push(handlers.onRefresh);
      }
    },
    registerMediaPicker: (fn) => { mediaPickerHandler = fn; },
    openMediaPicker: (onSelect) => {
      if (typeof mediaPickerHandler === 'function') mediaPickerHandler(onSelect);
    },
    onAuthReady: (fn) => {
      authReadyCallbacks.push(fn);
      if (isAuthenticated) fn(currentAdmin);
    },
    onSectionShow: (section, fn) => {
      if (!sectionShowCallbacks[section]) sectionShowCallbacks[section] = [];
      sectionShowCallbacks[section].push(fn);
    },
    onRefresh: (section, fn) => {
      if (!refreshCallbacks[section]) refreshCallbacks[section] = [];
      refreshCallbacks[section].push(fn);
    },
    onUiLangChange: (fn) => {
      uiLangCallbacks.push(fn);
    }
  };

  // Boot CMS UI language & session check
  applyCmsUiLanguage(I18n ? I18n.getLang() : 'en');
  checkAuthStatus();
})(window);
