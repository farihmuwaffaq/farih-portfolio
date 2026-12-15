/* FM/ Dashboard Hub controller: modal workspace, lazy data, filters, state, deep-linking. */
(function () {
  'use strict';
  var DH = window.__DH;
  var VIEWS = window.__DH_VIEWS;
  if (!DH || !VIEWS) return;
  var root = DH.root;
  var V = VIEWS;
  var $ = DH.$, $$ = DH.$$, esc = DH.esc;
  var dialog = $('[data-dh-workspace]');
  var body = $('[data-dh-body]');
  var defsBox = $('[data-dh-defs]');
  var selector = $('[data-dh-selector]');
  var catnav = $('[data-dh-catnav]');
  var srcLine = $('[data-dh-source]');
  var linksBox = $('[data-dh-links]');
  var titleEl = $('[data-dh-title]');
  var catEl = $('[data-dh-cat]');
  var descEl = $('[data-dh-desc]');
  var expandBtn = $('[data-dh-expand]');

  var state = { id: null, view: null, filters: {}, extra: {}, loaded: {}, dashboardState: {} };
  var dataCache = {};
  var baseTitle = document.title;
  var savedScroll = 0;
  var opener = null;

  function readHash() {
    var out = {};
    if (!location.hash || location.hash.indexOf('#dh-') !== 0) return out;
    var q = location.hash.slice(4);
    q.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return out;
  }
  function writeHash(replace) {
    var parts = [];
    if (state.id) parts.push('d=' + encodeURIComponent(state.id));
    if (state.id && state.view) parts.push('v=' + encodeURIComponent(state.view));
    Object.keys(state.extra).forEach(function (k) {
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(state.extra[k]));
    });
    var h = parts.length ? '#dh-' + parts.join('&') : '#dashboard-hub';
    try {
      if (replace || location.hash === h) history.replaceState(history.state, '', location.pathname + location.search + h);
      else history.pushState({ dh: true }, '', location.pathname + location.search + h);
    } catch (e) { location.hash = h; }
  }
  function lockScroll() {
    if (!dialog.open) savedScroll = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('dh-modal-open');
  }
  function unlockScroll() {
    document.documentElement.classList.remove('dh-modal-open');
  }
  function restoreScroll() {
    unlockScroll();
    var y = savedScroll;
    requestAnimationFrame(function () { window.scrollTo(0, y); });
  }
  function openDialog() {
    if (!dialog.open) {
      lockScroll();
      dialog.showModal();
    }
    var inner = dialog.querySelector('.dh-dialog-inner');
    if (inner) inner.scrollTop = 0;
  }
  function closeDialog(fromPop) {
    if (dialog.open) dialog.close();
    state.id = null; state.view = null; state.filters = {};
    restoreScroll();
    document.title = baseTitle;
    if (!fromPop) {
      try { history.replaceState(history.state, '', location.pathname + location.search + '#dashboard-hub'); } catch (e) {}
    }
    if (opener && document.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (e) { opener.focus(); } }
    opener = null;
    window.__DH_OPENER = null;
  }

  function initFromHash(fromPop) {
    var h = readHash();
    if (!h.d || !DH.byId[h.d]) { if (dialog.open) closeDialog(fromPop); return; }
    state.extra = {};
    Object.keys(h).forEach(function (k) {
      if (k !== 'd' && k !== 'v') state.extra[k] = h[k];
    });
    openDashboard(h.d, h.v || null, fromPop, true);
  }
  window.addEventListener('popstate', function () {
    var h = readHash();
    if (h.d && DH.byId[h.d]) { initFromHash(true); }
    else if (dialog.open) { closeDialog(true); }
  });
  window.__DH.openFromHash = function () { initFromHash(false); };

  function openDashboard(id, view, fromPop, keepScroll) {
    var def = DH.byId[id];
    if (!def) return;
    var switching = state.id && state.id !== id;
    state.id = id;
    state.filters = {};
    state.view = view || null;
    if (window.__DH_OPENER && !opener) opener = window.__DH_OPENER;
    state.dashboardState = {};
    if (state.extra.role) state.dashboardState.role = state.extra.role;
    if (state.extra.metric) state.dashboardState.metric = state.extra.metric;
    if (state.extra.sku) state.dashboardState.sku = state.extra.sku;
    if (state.extra.domain) state.dashboardState.domain = state.extra.domain;
    if (state.extra.thr) state.dashboardState.threshold = parseFloat(state.extra.thr);
    if (state.extra.s) {
      try { state.dashboardState = JSON.parse(state.extra.s); } catch (e) {}
    }
    if (!fromPop) writeHash(false);
    document.title = def.title + ' · Dashboard Hub · Farih Muwaffaq';
    if (!dialog.open) openDialog();
    catEl.textContent = def.category;
    titleEl.textContent = def.title;
    descEl.textContent = def.blurb;
    linksBox.innerHTML =
      '<a class="dh-primary" href="' + esc(def.source) + '" target="_blank" rel="noopener noreferrer">View technical implementation ↗</a>' +
      '<a href="' + esc(def.caseStudy) + '">View business case</a>';
    srcLine.innerHTML = '<b>Synthetic demo</b> · <b>source</b> ' + esc(def.source.replace('https://github.com/', '')) + ' · <b>dataset</b> ' + esc(def.dataset) +
      ' · <b>export</b> ' + esc(def.dataKey) + ' · ' + esc(def.stack.join(' · '));
    renderDefinitions(def);
    buildCatNav(id);
    expandBtn.setAttribute('aria-pressed', dialog.classList.contains('dh-full') ? 'true' : 'false');
    if (switching) { try { dialog.querySelector('.dh-dialog-inner').scrollTop = 0; } catch (e) {} }
    ensureData(id, function () { render(view); });
    if (!fromPop && !keepScroll) { try { dialog.querySelector('.dh-dialog-inner').scrollTop = 0; } catch (e) {} }
  }

  function renderDefinitions(def) {
    if (!defsBox) return;
    if (!def.definitions || !def.definitions.length) { defsBox.innerHTML = ''; return; }
    defsBox.innerHTML = '<div class="dh-defs-panel"><h4>Metric definitions</h4><dl class="dh-defs-list">' +
      def.definitions.map(function (d) { return '<div><dt>' + esc(d.label) + '</dt><dd>' + esc(d.text) + '</dd></div>'; }).join('') +
      '</dl></div>';
  }

  function buildCatNav(activeId) {
    var cats = [];
    DH.catalog.forEach(function (d) { if (cats.indexOf(d.category) < 0) cats.push(d.category); });
    catnav.innerHTML = cats.map(function (c) {
      var inCat = DH.catalog.filter(function (d) { return d.category === c; });
      var act = inCat.some(function (d) { return d.id === activeId; });
      return '<button type="button" aria-selected="' + (act ? 'true' : 'false') + '" data-dh-switch="' + esc(inCat[0].id) + '" title="' + esc(inCat.map(function (d) { return d.title; }).join(' · ')) + '">' + esc(c) + '</button>';
    }).join('');
  }

  function ensureData(id, cb) {
    if (dataCache[id]) { cb(); return; }
    body.innerHTML = '<div class="dh-loading"><i></i>Loading synthetic dataset…</div>';
    var def = DH.byId[id];
    fetch(def.dataKey ? '/dashboard-data/' + def.dataKey : '/dashboard-data/' + id + '.json')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { dataCache[id] = j; cb(); })
      .catch(function (e) {
        body.innerHTML = '<div class="dh-error">Could not load the synthetic dataset (' + esc(def.dataKey) + '). ' + esc(e.message) + ' <button class="dh-btn" type="button" data-dh-retry>Retry</button></div>';
      });
  }

  /* ------------ filters UI per dashboard ------------ */
  function multiSelect(label, key, options) {
    var selected = state.filters[key] || [];
    var summary = label + ': ' + (selected.length ? (selected.length <= 2 ? selected.join(', ') : selected.length + ' selected') : 'all');
    return '<details class="dh-multi' + (selected.length ? ' is-active' : '') + '"><summary data-multi-label="' + esc(key) + '">' + esc(summary) + '</summary>' +
      '<div class="dh-multi-panel">' + options.map(function (o) {
        return '<label><input type="checkbox" data-dh-filter="' + esc(key) + '" value="' + esc(o) + '"' + (selected.indexOf(o) >= 0 ? ' checked' : '') + '> ' + esc(o) + '</label>';
      }).join('') + '</div></details>';
  }
  function filterBar(def, data) {
    var f = state.filters;
    var html = '<div class="dh-toolbar" data-dh-filters>';
    function field(label, key, input) {
      return '<label class="dh-field"><span>' + esc(label) + '</span>' + input + '</label>';
    }
    if (def.view === 'maleo') {
      var fo = data.filters;
      html += field('From', 'from', '<input type="date" data-dh-filter="from" value="' + esc(f.from || fo.date_min) + '" min="' + esc(fo.date_min) + '" max="' + esc(fo.date_max) + '" aria-label="Date from">');
      html += field('To', 'to', '<input type="date" data-dh-filter="to" value="' + esc(f.to || fo.date_max) + '" min="' + esc(fo.date_min) + '" max="' + esc(fo.date_max) + '" aria-label="Date to">');
      html += multiSelect('Brand', 'brands', fo.brands);
      html += multiSelect('Platform', 'platforms', fo.platforms);
      html += multiSelect('Category', 'categories', fo.categories.slice(0, 20));
      html += multiSelect('Pillar', 'pillars', fo.pillars);
      html += multiSelect('Creator', 'creators', fo.creators.slice(0, 20));
      html += multiSelect('Campaign', 'campaigns', fo.campaigns);
      html += field('Traffic', 'paid', '<select data-dh-filter="paid" aria-label="Paid or organic">' + ['All', 'Organic', 'Paid'].map(function (o) { return '<option' + ((f.paid || 'All') === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>');
    } else if (def.view === 'nexus') {
      var channels = Array.from(new Set(data.records.map(function (r) { return r.channel; }))).sort();
      var brands = Array.from(new Set(data.records.map(function (r) { return r.brand; }))).sort();
      html += field('From', 'from', '<input type="date" data-dh-filter="from" value="' + esc(f.from || data.records[0].date) + '" aria-label="Date from">');
      html += field('To', 'to', '<input type="date" data-dh-filter="to" value="' + esc(f.to || data.records[data.records.length - 1].date) + '" aria-label="Date to">');
      html += multiSelect('Brand', 'brands', brands);
      html += multiSelect('Channel', 'channels', channels);
    } else if (def.view === 'shopee') {
      var cats = Array.from(new Set(data.products.map(function (p) { return p.Category; }))).sort();
      var chs = data.daily.channels;
      html += field('From', 'from', '<input type="date" data-dh-filter="from" value="' + esc(f.from || data.meta.date_min) + '" min="' + esc(data.meta.date_min) + '" max="' + esc(data.meta.date_max) + '" aria-label="Date from">');
      html += field('To', 'to', '<input type="date" data-dh-filter="to" value="' + esc(f.to || data.meta.date_max) + '" min="' + esc(data.meta.date_min) + '" max="' + esc(data.meta.date_max) + '" aria-label="Date to">');
      html += multiSelect('Channel', 'channels', chs);
      html += multiSelect('Category', 'categories', cats);
      html += field('SKU', 'sku', '<input type="search" data-dh-filter="sku" value="' + esc(f.sku || '') + '" placeholder="e.g. SKU-103" aria-label="SKU filter">');
      html += field('Gap threshold', 'threshold', '<input type="number" data-dh-filter="threshold" value="' + esc(f.threshold == null ? 0.1 : f.threshold) + '" step="0.05" min="0" aria-label="Gap threshold as decimal">');
      html += field('Anomaly only', 'anomalyOnly', '<select data-dh-filter="anomalyOnly" aria-label="Anomaly only"><option value="No"' + (!f.anomalyOnly ? ' selected' : '') + '>No</option><option value="Yes"' + (f.anomalyOnly ? ' selected' : '') + '>Yes</option></select>');
    } else if (def.view === 'powerbi') {
      var segments = Array.from(new Set(data.records.map(function (r) { return r.segment; }))).sort();
      var pbrands = Array.from(new Set(data.records.map(function (r) { return r.brand; }))).sort();
      var risks = ['OOS Risk', 'Healthy', 'Watch Out', 'Critical'];
      html += multiSelect('Brand', 'brands', pbrands);
      html += multiSelect('Segment', 'segments', segments);
      html += multiSelect('Risk', 'risk', risks);
      html += field('SKU search', 'sku', '<input type="search" data-dh-filter="sku" value="' + esc(f.sku || '') + '" placeholder="SKU code contains…" aria-label="SKU search">');
      html += '<div class="dh-toolbar-actions"><button class="dh-btn" type="button" data-dh-action="pb-domain">Domain: ' + esc((window.__DH_DOMAINS.filter(function (d) { return d.id === (state.dashboardState.domain || 'whs'); })[0] || {}).label) + '</button></div>';
    } else if (def.view === 'credit') {
      html += '<span class="dh-note" style="grid-column:1/-1;margin:0">No dataset filters — use the threshold and cost inputs in the view. All 1,600 test predictions are shown.</span>';
    }
    html += '<div class="dh-toolbar-actions"><button class="dh-btn" type="button" data-dh-action="reset">Reset filters</button></div>';
    html += '</div>';
    return html;
  }

  function readFilters() {
    var f = {};
    $$('[data-dh-filter]', body).forEach(function (el) {
      var k = el.getAttribute('data-dh-filter');
      if (el.type === 'checkbox') {
        var cur = f[k] || []; if (el.checked) cur.push(el.value); if (cur.length) f[k] = cur;
      } else {
        var v = el.value;
        if (k === 'anomalyOnly') { if (v === 'Yes') f[k] = true; return; }
        if (v !== '' && v != null) f[k] = v;
      }
    });
    return f;
  }
  function updateMultiLabels() {
    $$('details.dh-multi', body).forEach(function (d) {
      var s = d.querySelector('summary');
      var checks = $$('input[type="checkbox"]:checked', d);
      var base = s.getAttribute('data-multi-label');
      s.textContent = base + ': ' + (checks.length ? (checks.length <= 2 ? checks.map(function (c) { return c.value; }).join(', ') : checks.length + ' selected') : 'all');
      d.classList.toggle('is-active', checks.length > 0);
    });
  }

  /* ------------ render ------------ */
  function render(view) {
    var def = DH.byId[state.id];
    var data = dataCache[state.id];
    if (!def || !data) return;
    var ctx = { data: data, def: def, filters: state.filters, state: state.dashboardState, tables: [], setState: setState };
    var prefix = '';
    if (def.view === 'maleo') {
      var avail = { exec: 'Executive Overview', social: 'Social Commerce Performance', creative: 'Creative Intelligence', funnel: 'Marketing Funnel', monitoring: 'Pipeline Monitoring' };
      state.view = view || state.view || 'exec';
      var tabs = '<div class="dh-view-tabs" role="tablist" aria-label="Maleo dashboard views">' + Object.keys(avail).map(function (k) {
        return '<button type="button" role="tab" aria-selected="' + (state.view === k ? 'true' : 'false') + '" aria-pressed="' + (state.view === k ? 'true' : 'false') + '" data-dh-view="' + k + '">' + esc(avail[k]) + '</button>';
      }).join('') + '</div>';
      ctx.rows = filterMaleo(data, state.filters);
      prefix = tabs + filterBar(def, data);
    } else {
      prefix = filterBar(def, data);
    }
    var content = def.view === 'maleo' ? V['maleo:' + state.view](ctx) : V[def.view + ':main'](ctx);
    var openLabels = $$('details.dh-multi[open] summary', body).map(function (s) { return s.getAttribute('data-multi-label'); });
    body.innerHTML = prefix + (content || '<div class="dh-empty">View not available.</div>');
    openLabels.forEach(function (lbl) {
      var s = body.querySelector('details.dh-multi summary[data-multi-label="' + lbl + '"]');
      if (s) s.parentNode.open = true;
    });
    updateMultiLabels();
    ctx.tables.forEach(function (t) {
      var host = root.querySelector('[data-table-host="' + t[0] + '"]');
      if (host) DH.renderTable(host, t[1]);
    });
  }
  function filterMaleo(data, f) {
    return data.records.filter(function (r) {
      if (f.from && r.date < f.from) return false;
      if (f.to && r.date > f.to) return false;
      if (f.brands && f.brands.length && f.brands.indexOf(r.brand) < 0) return false;
      if (f.platforms && f.platforms.length && f.platforms.indexOf(r.platform_name) < 0) return false;
      if (f.categories && f.categories.length && f.categories.indexOf(r.product_category) < 0) return false;
      if (f.pillars && f.pillars.length && f.pillars.indexOf(r.content_pillar) < 0) return false;
      if (f.creators && f.creators.length && f.creators.indexOf(r.creator) < 0) return false;
      if (f.campaigns && f.campaigns.length && f.campaigns.indexOf(r.campaign) < 0) return false;
      if (f.paid && f.paid !== 'All' && r.is_paid_label !== f.paid) return false;
      return true;
    });
  }
  function setState(patch) {
    Object.keys(patch).forEach(function (k) { state.dashboardState[k] = patch[k]; });
    syncExtra();
    writeHash(true);
    render();
  }
  function syncExtra() {
    var ex = {};
    var d = state.dashboardState || {};
    if (d.role) ex.role = d.role; if (d.metric) ex.metric = d.metric; if (d.sku) ex.sku = d.sku;
    if (d.domain) ex.domain = d.domain; if (d.threshold != null) ex.thr = d.threshold;
    state.extra = ex;
  }

  /* ------------ event delegation ------------ */
  root.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-dh-open]'))) { opener = window.__DH_OPENER || t; return; } // inline loader handles open + script load
    if ((t = e.target.closest('[data-dh-back]')) || (t = e.target.closest('[data-dh-close]'))) {
      closeDialog(false);
      try { history.replaceState(history.state, '', location.pathname + location.search + '#dashboard-hub'); } catch (err) {}
      return;
    }
    if ((t = e.target.closest('[data-dh-expand]'))) {
      var full = dialog.classList.toggle('dh-full');
      t.setAttribute('aria-pressed', full ? 'true' : 'false');
      t.textContent = full ? 'Restore' : 'Expand';
      return;
    }
    if ((t = e.target.closest('[data-dh-retry]'))) { ensureData(state.id, function () { render(); }); return; }
    if ((t = e.target.closest('[data-dh-switch]'))) { openDashboard(t.getAttribute('data-dh-switch'), null, false, true); return; }
    if ((t = e.target.closest('[data-dh-view]'))) { state.view = t.getAttribute('data-dh-view'); writeHash(true); render(); return; }
    if ((t = e.target.closest('[data-dh-action="reset"]'))) { state.filters = {}; render(); return; }
    if ((t = e.target.closest('[data-dh-action="nexus-role"]'))) { setState({ role: t.getAttribute('data-value') }); return; }
    if ((t = e.target.closest('[data-dh-action="nexus-metric"]'))) { setState({ metric: t.getAttribute('data-value') }); return; }
    if ((t = e.target.closest('[data-dh-action="pb-domain"]'))) {
      var doms = window.__DH_DOMAINS;
      var cur = doms.map(function (d) { return d.id; }).indexOf(state.dashboardState.domain || 'whs');
      setState({ domain: doms[(cur + 1) % doms.length].id });
      return;
    }
    if ((t = e.target.closest('[data-dh-action="credit-reset"]'))) { setState({ threshold: 0.5, costFn: 5, costFp: 1 }); return; }
  });
  dialog.addEventListener('close', function () {
    // Escape or native close: restore page state if still flagged open
    if (state.id) {
      state.id = null; state.view = null; state.filters = {};
      restoreScroll();
      document.title = baseTitle;
      try { history.replaceState(history.state, '', location.pathname + location.search + '#dashboard-hub'); } catch (e) {}
      if (opener && document.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
      opener = null;
      window.__DH_OPENER = null;
    }
  });
  root.addEventListener('input', function (e) {
    var el = e.target;
    if (el.closest && el.closest('[data-dh-filters]')) {
      if (el.hasAttribute('data-dh-filter')) {
        if (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'date') return;
        clearTimeout(state._ft);
        state._ft = setTimeout(function () { state.filters = readFilters(); render(); }, 250);
      }
    }
    var di = el.closest && el.closest('[data-dh-input]');
    if (di) {
      var k = di.getAttribute('data-dh-input');
      if (k === 'credit-threshold') {
        var out = di.parentNode.querySelector('output');
        if (out) out.textContent = Number(di.value).toFixed(2);
      }
      clearTimeout(state._it);
      state._it = setTimeout(function () {
        if (k === 'credit-threshold') { var v = parseFloat(di.value); if (isFinite(v)) setState({ threshold: v }); }
        if (k === 'credit-costfn') { var v2 = parseFloat(di.value); if (isFinite(v2)) setState({ costFn: v2 }); }
        if (k === 'credit-costfp') { var v3 = parseFloat(di.value); if (isFinite(v3)) setState({ costFp: v3 }); }
      }, 220);
    }
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-dh-filter')) {
      state.filters = readFilters();
      render();
    }
  });

  /* ------------ boot ------------ */
  initFromHash(false);
})();
