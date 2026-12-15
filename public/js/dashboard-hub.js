/* FM/ Interactive Dashboard Hub — vanilla JS island, no chart library.
   Data: static synthetic JSON from /dashboard-data (exported by scripts/export_dashboard_data.py).
   All computation is client-side. NEXUS role selector is a simulation, not authentication. */
(function () {
  'use strict';
  var root = document.querySelector('[data-dashboard-hub]');
  var doc = document;
  if (!root) return;
  var catalog = [];
  try { catalog = JSON.parse(document.querySelector('[data-dh-catalog]').getAttribute('data-dh-catalog')); } catch (e) { catalog = []; }
  var byId = {};
  catalog.forEach(function (d) { byId[d.id] = d; });

  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isNum(v) { return v != null && v !== '' && !isNaN(v) && isFinite(v); }
  function num(v) {
    if (!isNum(v)) return '—';
    var a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return (Math.round(v * 100) / 100).toString();
  }
  var fmt = {
    num: num,
    int: function (v) { return isNum(v) ? Math.round(v).toLocaleString('en-US') : '—'; },
    idr: function (v) { return isNum(v) ? 'Rp' + num(v) : '—'; },
    pct: function (v, d) { return isNum(v) ? (v * 100).toFixed(d == null ? 2 : d) + '%' : '—'; },
    x: function (v, d) { return isNum(v) ? Number(v).toFixed(d == null ? 2 : d) + 'x' : '—'; },
    wks: function (v) { return isNum(v) ? Number(v).toFixed(1) + ' wks' : 'No data'; }
  };
  function sum(rows, f) {
    if (typeof f === 'string') { var k = f; f = function (r) { return r[k]; }; }
    var s = 0; for (var i = 0; i < rows.length; i++) { var v = Number(f(rows[i])); if (isFinite(v)) s += v; } return s;
  }
  function ratio(rows, n, d, mult) { var dd = sum(rows, d); return dd > 0 ? sum(rows, n) / dd * (mult || 1) : null; }
  function mean(arr) { var a = arr.filter(isNum); return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  function groupBy(rows, keyFn) {
    var m = new Map();
    rows.forEach(function (r) { var k = keyFn(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    return m;
  }
  function sortedEntries(map, valFn, limit) {
    var arr = Array.from(map.entries()).map(function (e) { return { key: e[0], rows: e[1], value: valFn(e[1]) }; });
    arr.sort(function (a, b) { return (b.value || 0) - (a.value || 0); });
    return limit ? arr.slice(0, limit) : arr;
  }
  function csvDownload(filename, headers, rows) {
    var lines = [headers.map(csvCell).join(',')];
    rows.forEach(function (r) { lines.push(r.map(csvCell).join(',')); });
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.setAttribute('data-dh-csv-export', filename);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    return { filename: filename, rows: rows.length };
  }
  function csvCell(v) {
    if (v == null) return '';
    var s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /* ---------- SVG chart primitives (responsive, accessible, tooltip hooks) ---------- */
  var PALETTE = ['#0d6b48', '#3d8f6f', '#8d601c', '#46514c', '#7aa894', '#a23b22'];
  function svgOpen(w, h, label) {
    return '<svg class="dh-chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '" preserveAspectRatio="xMidYMid meet">';
  }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / p;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * p;
  }
  function lineChart(series, opts) {
    opts = opts || {};
    var w = opts.width || 640, h = opts.height || 220, padL = 46, padR = 12, padT = 12, padB = 30;
    var n = 0;
    series.forEach(function (s) { n = Math.max(n, s.points.length); });
    if (!n) return '<div class="dh-empty">No data in this slice.</div>';
    var maxV = 0, minV = 0;
    series.forEach(function (s) { s.points.forEach(function (p) { if (isNum(p[1])) { maxV = Math.max(maxV, p[1]); minV = Math.min(minV, p[1]); } }); });
    if (opts.stackZero) minV = Math.min(0, minV);
    var maxY = niceMax(maxV || 1);
    var minY = minV < 0 ? -niceMax(-minV) : 0;
    var x = function (i) { return padL + (n === 1 ? (w - padL - padR) / 2 : i * (w - padL - padR) / (n - 1)); };
    var y = function (v) { return padT + (maxY - v) * (h - padT - padB) / (maxY - minY); };
    var out = svgOpen(w, h, opts.label || 'Line chart');
    for (var g = 0; g <= 4; g++) {
      var gv = minY + (maxY - minY) * g / 4;
      var gy = y(gv);
      out += '<line class="dh-grid-line" x1="' + padL + '" x2="' + (w - padR) + '" y1="' + gy + '" y2="' + gy + '"/>';
      out += '<text x="' + (padL - 6) + '" y="' + (gy + 3) + '" text-anchor="end">' + esc((opts.yFmt || num)(gv)) + '</text>';
    }
    var first = series[0];
    var tickIdx = [0, Math.floor((n - 1) / 2), n - 1].filter(function (v, i, a) { return a.indexOf(v) === i; });
    tickIdx.forEach(function (i) {
      var lbl = first.points[i] ? first.points[i][0] : '';
      var anchor = i === 0 ? 'start' : (i === n - 1 ? 'end' : 'middle');
      out += '<text x="' + x(i) + '" y="' + (h - 8) + '" text-anchor="' + anchor + '">' + esc(lbl) + '</text>';
    });
    series.forEach(function (s, si) {
      var d = '', path = false;
      s.points.forEach(function (p, i) {
        if (!isNum(p[1])) { path = false; return; }
        d += (path ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1);
        path = true;
      });
      out += '<path class="dh-line" d="' + d + '" stroke="' + (s.color || PALETTE[si % PALETTE.length]) + '"' + (s.dash ? ' stroke-dasharray="5 4"' : '') + '/>';
    });
    series.forEach(function (s, si) {
      s.points.forEach(function (p, i) {
        if (!isNum(p[1])) return;
        var tip = esc(p[0] + ' · ' + s.name + ': ' + (opts.tipFmt || opts.yFmt || num)(p[1]));
        out += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="' + (n > 40 ? 2.5 : 4) + '" fill="' + (s.color || PALETTE[si % PALETTE.length]) + '" opacity="' + (n > 40 ? '.55' : '1') + '" data-tip="' + tip + '"/>';
      });
    });
    out += '</svg>';
    if (series.length > 1) {
      out += '<div class="dh-legend">' + series.map(function (s, si) {
        return '<span><i style="background:' + (s.color || PALETTE[si % PALETTE.length]) + '"></i>' + esc(s.name) + '</span>';
      }).join('') + '</div>';
    }
    return out;
  }
  function barChart(labels, values, opts) {
    opts = opts || {};
    var w = opts.width || 640, h = opts.height || 220, padL = 46, padR = 10, padT = 12, padB = 34;
    if (!labels.length) return '<div class="dh-empty">No data in this slice.</div>';
    var maxV = niceMax(Math.max.apply(null, values.map(function (v) { return Math.max(0, v || 0); }).concat([1])));
    var bw = (w - padL - padR) / labels.length;
    var bar = Math.min(bw * 0.72, 46);
    var out = svgOpen(w, h, opts.label || 'Bar chart');
    for (var g = 0; g <= 4; g++) {
      var gv = maxV * g / 4, gy = padT + (h - padT - padB) * (1 - g / 4);
      out += '<line class="dh-grid-line" x1="' + padL + '" x2="' + (w - padR) + '" y1="' + gy + '" y2="' + gy + '"/>';
      out += '<text x="' + (padL - 6) + '" y="' + (gy + 3) + '" text-anchor="end">' + esc((opts.yFmt || num)(gv)) + '</text>';
    }
    labels.forEach(function (lbl, i) {
      var v = values[i] || 0;
      var bh = Math.max(0, (h - padT - padB) * (v / maxV));
      var bx = padL + i * bw + (bw - bar) / 2;
      var by = h - padB - bh;
      var tip = esc(lbl + ': ' + (opts.tipFmt || opts.yFmt || num)(v));
      out += '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bar.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="3" fill="' + (opts.color || PALETTE[i % PALETTE.length]) + '" data-tip="' + tip + '"/>';
      out += '<text x="' + (padL + i * bw + bw / 2).toFixed(1) + '" y="' + (h - 10) + '" text-anchor="middle">' + esc(String(lbl).length > 12 ? String(lbl).slice(0, 11) + '…' : lbl) + '</text>';
    });
    out += '</svg>';
    return out;
  }
  function hBars(items, opts) {
    opts = opts || {};
    if (!items.length) return '<div class="dh-empty">No data in this slice.</div>';
    var maxV = Math.max.apply(null, items.map(function (i) { return Math.abs(i.value) || 0; }).concat([1]));
    return '<div class="dh-hbars">' + items.map(function (it) {
      var pct = Math.min(100, Math.max(0, Math.abs(it.value) / maxV * 100));
      var shown = (opts.fmt || num)(it.value);
      return '<div class="dh-hbar"><span class="dh-hbar-label" title="' + esc(it.label) + '">' + esc(it.label) + '</span><span class="dh-hbar-track"><i class="dh-hbar-fill" style="width:' + pct.toFixed(1) + '%' + (it.color ? ';background:' + it.color : '') + '"></i></span><span class="dh-hbar-val">' + esc(shown) + '</span></div>';
    }).join('') + '</div>';
  }
  function scatterChart(points, opts) {
    opts = opts || {};
    var w = opts.width || 640, h = opts.height || 280, padL = 48, padR = 16, padT = 14, padB = 34;
    if (!points.length) return '<div class="dh-empty">No data in this slice.</div>';
    var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; });
    var xMin = Math.min.apply(null, xs), xMax = Math.max.apply(null, xs), yMin = Math.min.apply(null, ys), yMax = Math.max.apply(null, ys);
    if (xMax === xMin) xMax = xMin + 1;
    if (yMax === yMin) yMax = yMin + 1;
    var px = function (v) { return padL + (v - xMin) / (xMax - xMin) * (w - padL - padR); };
    var py = function (v) { return padT + (yMax - v) / (yMax - yMin) * (h - padT - padB); };
    var out = svgOpen(w, h, opts.label || 'Scatter chart');
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (h - padT - padB) * g / 4;
      out += '<line class="dh-grid-line" x1="' + padL + '" x2="' + (w - padR) + '" y1="' + gy + '" y2="' + gy + '"/>';
      out += '<text x="' + (padL - 6) + '" y="' + (gy + 3) + '" text-anchor="end">' + esc((opts.yFmt || num)(yMax - (yMax - yMin) * g / 4)) + '</text>';
    }
    for (var gx = 0; gx <= 4; gx++) {
      var gv = xMin + (xMax - xMin) * gx / 4;
      out += '<text x="' + (padL + (w - padL - padR) * gx / 4).toFixed(1) + '" y="' + (h - 10) + '" text-anchor="' + (gx === 0 ? 'start' : gx === 4 ? 'end' : 'middle') + '">' + esc((opts.xFmt || num)(gv)) + '</text>';
    }
    out += '<text x="' + (w / 2) + '" y="' + (h - 22) + '" text-anchor="middle" style="fill:var(--ink-soft)">' + esc(opts.xLabel || '') + '</text>';
    out += '<text x="12" y="' + (padT + 8) + '" style="fill:var(--ink-soft)">' + esc(opts.yLabel || '') + '</text>';
    points.forEach(function (p) {
      out += '<circle cx="' + px(p.x).toFixed(1) + '" cy="' + py(p.y).toFixed(1) + '" r="' + (p.r || 5) + '" fill="' + (p.color || PALETTE[0]) + '" fill-opacity=".62" stroke="' + (p.color || PALETTE[0]) + '" data-tip="' + esc(p.tip) + '"/>';
    });
    out += '</svg>';
    return out;
  }

  /* ---------- Tooltip delegation ---------- */
  var tip = $('[data-dh-tip]');
  function showTip(e) {
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (!t || !tip) return;
    tip.innerHTML = t.getAttribute('data-tip');
    tip.hidden = false;
    var x = e.clientX + 14, y = e.clientY + 14;
    var r = tip.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) x = e.clientX - r.width - 12;
    if (y + r.height > window.innerHeight - 8) y = e.clientY - r.height - 12;
    tip.style.left = Math.max(4, x) + 'px';
    tip.style.top = Math.max(4, y) + 'px';
  }
  doc.addEventListener('mousemove', showTip);
  doc.addEventListener('mouseleave', function () { if (tip) tip.hidden = true; });
  doc.addEventListener('scroll', function () { if (tip) tip.hidden = true; }, true);

  /* ---------- Generic table component (sort / search / paginate / CSV) ---------- */
  var tableSeq = 0;
  function renderTable(container, cfg) {
    // cfg: { id, columns:[{key,label,num,format}], rows, pageSize, clickable, onRow, csvName, search:true, initialSort }
    if (!container) return;
    var state = container._dhTable || { page: 1, sort: cfg.initialSort || null, dir: cfg.initialDir || 'desc', q: '' };
    container._dhTable = state;
    var cols = cfg.columns;
    var rows = cfg.rows.slice();
    if (state.q) {
      var q = state.q.toLowerCase();
      rows = rows.filter(function (r) { return cols.some(function (c) { return String(r[c.key] == null ? '' : r[c.key]).toLowerCase().indexOf(q) >= 0; }); });
    }
    if (state.sort) {
      var sc = cols.filter(function (c) { return c.key === state.sort; })[0];
      rows.sort(function (a, b) {
        var av = a[state.sort], bv = b[state.sort];
        if (sc && sc.num) { av = Number(av) || 0; bv = Number(bv) || 0; return state.dir === 'asc' ? av - bv : bv - av; }
        av = String(av == null ? '' : av); bv = String(bv == null ? '' : bv);
        return state.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    var ps = cfg.pageSize || 8;
    var pages = Math.max(1, Math.ceil(rows.length / ps));
    if (state.page > pages) state.page = pages;
    var start = (state.page - 1) * ps;
    var view = rows.slice(start, start + ps);
    var id = cfg.id || ('t' + (++tableSeq));
    var html = '<div class="dh-table-wrap"><div class="dh-table-controls">';
    if (cfg.search !== false) html += '<label class="dh-field"><span>Search</span><input type="search" data-tbl-search="' + esc(id) + '" placeholder="Filter rows…" value="' + esc(state.q) + '" aria-label="Search table rows"></label>';
    html += '<div class="dh-toolbar-actions"><span class="dh-note" style="margin:0">' + rows.length + ' rows</span>';
    if (cfg.csvName) html += '<button class="dh-btn" type="button" data-tbl-csv="' + esc(id) + '">Export CSV</button>';
    html += '</div></div><div class="dh-table-scroll"><table class="dh-table" aria-label="' + esc(cfg.label || 'Data table') + '"><thead><tr>';
    cols.forEach(function (c) {
      var sortAttr = c.sort === false ? '' : ' data-sort="' + esc(c.key) + '" tabindex="0" role="button"';
      var aria = state.sort === c.key ? ' aria-sort="' + (state.dir === 'asc' ? 'ascending' : 'descending') + '"' : '';
      html += '<th class="' + (c.num ? 'num' : '') + '"' + sortAttr + aria + '>' + esc(c.label) + '</th>';
    });
    html += '</tr></thead><tbody>';
    if (!view.length) html += '<tr><td colspan="' + cols.length + '" style="text-align:center;color:var(--muted)">No rows match the current filters.</td></tr>';
    view.forEach(function (r) {
      var cls = cfg.clickable ? ' class="dh-clickable' + (cfg.selectedKey && cfg.selectedKey(r) ? ' dh-selected' : '') + '"' : '';
      html += '<tr' + cls + (cfg.clickable ? ' tabindex="0" role="button"' : '') + ' data-row="' + esc(cfg.rowKey ? cfg.rowKey(r) : '') + '">';
      cols.forEach(function (c) {
        var v = c.format ? c.format(r[c.key], r) : r[c.key];
        html += '<td class="' + (c.num ? 'num' : '') + '">' + (c.html ? v : esc(v == null ? '—' : v)) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    html += '<div class="dh-pager"><span>Page ' + state.page + ' of ' + pages + ' · showing ' + (rows.length ? start + 1 : 0) + '–' + Math.min(rows.length, start + ps) + ' of ' + rows.length + '</span><div>';
    html += '<button class="dh-btn" type="button" data-tbl-page="' + esc(id) + '" data-dir="-1"' + (state.page <= 1 ? ' disabled' : '') + '>Prev</button>';
    html += '<button class="dh-btn" type="button" data-tbl-page="' + esc(id) + '" data-dir="1"' + (state.page >= pages ? ' disabled' : '') + '>Next</button>';
    html += '</div></div></div>';
    container.innerHTML = html;
    window.__DH_lastTables = window.__DH_lastTables || {};
    var entry = { cfg: cfg, rows: rows, cols: cols, getState: function () { return state; }, render: function () { renderTable(container, cfg); } };
    container._dhCfg = entry;
    window.__DH_lastTables[id] = entry;
  }
  doc.addEventListener('click', function (e) {
    var csvBtn = e.target.closest('[data-tbl-csv]');
    if (csvBtn) {
      var host = csvBtn.closest('[data-table-host]');
      var c = (host && host._dhCfg) || window.__DH_lastTables && window.__DH_lastTables[csvBtn.getAttribute('data-tbl-csv')];
      if (c) {
        csvDownload((c.cfg.csvName || 'dashboard-export') + '.csv', c.cols.map(function (x) { return x.label; }), c.rows.map(function (r) { return c.cols.map(function (x) { return r[x.key]; }); }));
      }
      return;
    }
    var pg = e.target.closest('[data-tbl-page]');
    if (pg) {
      var host2 = pg.closest('[data-table-host]');
      var c2 = (host2 && host2._dhCfg) || window.__DH_lastTables && window.__DH_lastTables[pg.getAttribute('data-tbl-page')];
      if (c2) {
        var st = c2.getState();
        st.page += Number(pg.getAttribute('data-dir'));
        c2.render();
      }
      return;
    }
    var th = e.target.closest('th[data-sort]');
    if (th) {
      var host3 = th.closest('[data-table-host]');
      var c3 = (host3 && host3._dhCfg) || window.__DH_lastTables && window.__DH_lastTables[th.closest('table') && th.closest('[data-table-host]').getAttribute('data-table-host')];
      if (c3) {
        var s = c3.getState();
        var key = th.getAttribute('data-sort');
        if (s.sort === key) s.dir = s.dir === 'asc' ? 'desc' : 'asc'; else { s.sort = key; s.dir = 'desc'; }
        s.page = 1;
        c3.render();
      }
      return;
    }
    var tr = e.target.closest('tr[data-row]');
    if (tr && tr.classList.contains('dh-clickable')) {
      var host4 = tr.closest('[data-table-host]');
      if (host4 && host4._dhCfg && host4._dhCfg.cfg.onRow) host4._dhCfg.cfg.onRow(tr.getAttribute('data-row'));
    }
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var th = e.target.closest && e.target.closest('th[data-sort]');
    if (th) { e.preventDefault(); th.click(); return; }
    var tr = e.target.closest && e.target.closest('tr[data-row].dh-clickable');
    if (tr) { e.preventDefault(); tr.click(); }
  });
  doc.addEventListener('input', function (e) {
    var inp = e.target.closest('[data-tbl-search]');
    if (!inp) return;
    var host = inp.closest('[data-table-host]');
    if (host && host._dhCfg) {
      var s = host._dhCfg.getState();
      s.q = inp.value; s.page = 1;
      var pos = inp.selectionStart;
      host._dhCfg.render();
      var again = host.querySelector('[data-tbl-search]');
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) {} }
    }
  });

  window.__DH = {
    root: root, catalog: catalog, byId: byId, $: $, $$: $$, esc: esc, num: num, fmt: fmt, sum: sum, ratio: ratio, mean: mean,
    groupBy: groupBy, sortedEntries: sortedEntries, csvDownload: csvDownload, lineChart: lineChart, barChart: barChart,
    hBars: hBars, scatterChart: scatterChart, renderTable: renderTable, PALETTE: PALETTE
  };
})();
