/* FM/ Dashboard Hub views. Each view receives ctx and returns HTML; interactions via data-dh-action attributes. */
(function () {
  'use strict';
  var DH = window.__DH;
  if (!DH) return;
  var fmt = DH.fmt, esc = DH.esc, sum = DH.sum, ratio = DH.ratio, mean = DH.mean, groupBy = DH.groupBy, sortedEntries = DH.sortedEntries;
  var PALETTE = DH.PALETTE;

  function kpi(label, value, sub, help, cls) {
    return '<div class="dh-kpi"><span class="dh-kpi-label">' + esc(label) + '</span><span class="dh-kpi-value">' + esc(value) + '</span>' +
      (sub ? '<span class="dh-kpi-sub ' + (cls || '') + '">' + esc(sub) + '</span>' : '') +
      (help ? '<span class="dh-kpi-help">' + esc(help) + '</span>' : '') + '</div>';
  }
  function panel(title, meta, body, cls) {
    return '<section class="dh-panel ' + (cls || '') + '"><div class="dh-panel-head"><h4>' + esc(title) + '</h4>' + (meta ? '<span>' + esc(meta) + '</span>' : '') + '</div>' + body + '</section>';
  }
  function tableHost(id, cfg) {
    // table rendered after HTML insertion by app controller via ctx.tables.push
    return '<div data-table-host="' + esc(id) + '" data-table="' + esc(id) + '"></div>';
  }
  function chip(text, cls) { return '<span class="dh-pill ' + (cls || '') + '">' + esc(text) + '</span>'; }
  function monthKey(d) { return String(d).slice(0, 7); }
  function weekKey(d) {
    var dt = new Date(d + 'T00:00:00Z');
    var day = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() - day + 1);
    return dt.toISOString().slice(0, 10);
  }
  function delta(cur, prev) {
    if (!isFinite(cur) || !isFinite(prev) || prev === 0) return { text: '—', cls: '' };
    var d = (cur - prev) / Math.abs(prev);
    return { text: (d >= 0 ? '+' : '') + (d * 100).toFixed(1) + '% vs prev 30d', cls: d >= 0 ? 'up' : 'down' };
  }
  function isNum(v) { return v != null && v !== '' && !isNaN(v) && isFinite(v); }

  /* ============================ MALEO (5 views) ============================ */
  function maleoFiltered(data, f) {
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
  function maleoKpis(rows) {
    return {
      gmv: sum(rows, function (r) { return r.gmv; }),
      revenue: sum(rows, function (r) { return r.revenue; }),
      views: sum(rows, function (r) { return r.views; }),
      impressions: sum(rows, function (r) { return r.product_impressions; }),
      clicks: sum(rows, function (r) { return r.product_clicks; }),
      orders: sum(rows, function (r) { return r.orders; }),
      buyers: sum(rows, function (r) { return r.buyers; }),
      units: sum(rows, function (r) { return r.units_sold; }),
      refunds: sum(rows, function (r) { return r.refunds; }),
      engagement: sum(rows, function (r) { return r.engagement_total; }),
      completed: sum(rows, function (r) { return r.completed_views; }),
      adSpend: sum(rows, function (r) { return r.ad_spend || 0; }),
      ctr: ratio(rows, 'product_clicks', 'product_impressions'),
      gpm: ratio(rows, 'gmv', 'views', 1000),
      conversion: ratio(rows, 'orders', 'product_clicks'),
      engagementRate: ratio(rows, 'engagement_total', 'views'),
      refundRate: ratio(rows, 'refunds', 'gmv'),
      aov: ratio(rows, 'revenue', 'orders'),
      completion: ratio(rows, 'completed_views', 'views')
    };
  }
  function maleoPeriodCompare(rows) {
    if (!rows.length) return null;
    var dates = rows.map(function (r) { return r.date; }).sort();
    var end = dates[dates.length - 1];
    var endDt = new Date(end + 'T00:00:00Z');
    var curStart = new Date(endDt); curStart.setUTCDate(curStart.getUTCDate() - 29);
    var prevEnd = new Date(curStart); prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
    var prevStart = new Date(prevEnd); prevStart.setUTCDate(prevStart.getUTCDate() - 29);
    var cs = curStart.toISOString().slice(0, 10), pe = prevEnd.toISOString().slice(0, 10), ps = prevStart.toISOString().slice(0, 10);
    var cur = rows.filter(function (r) { return r.date >= cs && r.date <= end; });
    var prev = rows.filter(function (r) { return r.date >= ps && r.date <= pe; });
    return { cur: cur, prev: prev, cs: cs, end: end, ps: ps, pe: pe };
  }
  function trendSeries(rows, keyFn, valueFns) {
    var m = groupBy(rows, function (r) { return keyFn(r.date); });
    var keys = Array.from(m.keys()).sort();
    return keys.map(function (k) {
      var rr = m.get(k);
      var vals = valueFns.map(function (fn) { return sum(rr, fn); });
      return [k, vals];
    });
  }
  function seriesFrom(rows, keyFn, fns) {
    var m = groupBy(rows, function (r) { return keyFn(r.date); });
    var keys = Array.from(m.keys()).sort();
    return { keys: keys, map: m, rows: rows };
  }
  function buildTrend(rows, keyFn, fns) {
    var keys = Array.from(groupBy(rows, function (r) { return keyFn(r.date); }).keys()).sort();
    return keys.map(function (k) { return [k, fns.map(function (fn) { return sum(rows.filter(function (r) { return keyFn(r.date) === k; }), fn); })]; });
  }

  var views = {};

  views['maleo:exec'] = function (ctx) {
    var rows = ctx.rows, k = maleoKpis(rows), cmp = maleoPeriodCompare(rows);
    if (!rows.length) return '<div class="dh-empty">No rows match the current filters. Try widening the date range or clearing a filter.</div>';
    var monthly = buildTrend(rows, monthKey, [function (r) { return r.gmv; }, function (r) { return r.revenue; }]);
    var gmvSeries = monthly.map(function (p) { return [p[0], p[1][0]]; });
    var revSeries = monthly.map(function (p) { return [p[0], p[1][1]]; });
    var brands = sortedEntries(groupBy(rows, function (r) { return r.brand; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }, 6);
    var platforms = sortedEntries(groupBy(rows, function (r) { return r.platform_name; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); });
    var products = sortedEntries(groupBy(rows, function (r) { return r.product_name; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }, 8);
    var topContent = rows.slice().sort(function (a, b) { return b.gmv - a.gmv; }).slice(0, 10);
    var pc = cmp ? (function () {
      var c = maleoKpis(cmp.cur), p = maleoKpis(cmp.prev);
      var dG = delta(c.gmv, p.gmv), dR = delta(c.revenue, p.revenue), dO = delta(c.orders, p.orders), dC = delta(c.ctr, p.ctr);
      return '<div class="dh-detail-grid"><div><dt>Current 30d</dt><dd>' + esc(cmp.cs + ' → ' + cmp.end) + '</dd></div>' +
        '<div><dt>GMV growth</dt><dd>' + esc(fmt.idr(c.gmv) + ' (' + dG.text + ')') + '</dd></div>' +
        '<div><dt>Revenue growth</dt><dd>' + esc(fmt.idr(c.revenue) + ' (' + dR.text + ')') + '</dd></div>' +
        '<div><dt>Orders growth</dt><dd>' + esc(fmt.int(c.orders) + ' (' + dO.text + ')') + '</dd></div>' +
        '<div><dt>CTR change</dt><dd>' + esc(fmt.pct(c.ctr) + ' (' + dC.text + ')') + '</dd></div>' +
        '<div><dt>Previous 30d</dt><dd>' + esc(cmp.ps + ' → ' + cmp.pe) + '</dd></div></div>';
    })() : '';
    var html = '<div class="dh-kpis">' +
      kpi('GMV', fmt.idr(k.gmv), '', 'Sum of GMV across filtered fact rows') +
      kpi('Revenue', fmt.idr(k.revenue), '', 'GMV minus refunds (sum)') +
      kpi('Views', fmt.num(k.views), '', 'Total video views') +
      kpi('Orders', fmt.int(k.orders), '', 'Sum of orders') +
      kpi('Buyers', fmt.int(k.buyers), '', 'Sum of buyers (aggregate, not unique users)') +
      kpi('Units sold', fmt.int(k.units), '', 'Sum of units_sold') +
      kpi('CTR', fmt.pct(k.ctr), '', 'product_clicks / product_impressions (ratio of sums)') +
      kpi('GPM', fmt.idr(k.gpm), '', 'GMV per 1,000 views') +
      kpi('Conversion rate', fmt.pct(k.conversion), '', 'orders / product_clicks') +
      kpi('Engagement rate', fmt.pct(k.engagementRate), '', 'engagement_total / views') +
      kpi('Refund rate', fmt.pct(k.refundRate), '', 'refunds / GMV') +
      kpi('AOV', fmt.idr(k.aov), '', 'revenue / orders') +
      '</div>';
    html += '<div class="dh-grid">' +
      panel('GMV & revenue trend', 'monthly · filtered slice', DH.lineChart([{ name: 'GMV', points: gmvSeries }, { name: 'Revenue', points: revSeries, color: PALETTE[1] }], { yFmt: fmt.idr, tipFmt: fmt.idr, label: 'GMV and revenue monthly trend' }), 'wide') +
      panel('Period comparison', 'last 30 days vs previous 30 days', pc, 'wide') +
      panel('GMV by brand', 'top 6', DH.barChart(brands.map(function (b) { return b.key; }), brands.map(function (b) { return b.value; }), { yFmt: fmt.idr, tipFmt: fmt.idr, label: 'GMV by brand' })) +
      panel('GMV by platform', 'all platforms', DH.hBars(platforms.map(function (p) { return { label: p.key, value: p.value }; }), { fmt: fmt.idr })) +
      panel('GMV by product', 'top 8', DH.hBars(products.map(function (p) { return { label: p.key, value: p.value }; }), { fmt: fmt.idr })) +
      panel('Top content by GMV', 'top 10 rows', tableHost('m-top', {
        id: 'm-top', label: 'Top content by GMV', pageSize: 10, search: false, csvName: 'maleo-top-content',
        columns: [
          { key: 'content_id', label: 'Content' }, { key: 'date', label: 'Date' }, { key: 'brand', label: 'Brand' },
          { key: 'platform_name', label: 'Platform' }, { key: 'creator', label: 'Creator' }, { key: 'content_pillar', label: 'Pillar' },
          { key: 'gmv', label: 'GMV', num: true, format: fmt.idr }, { key: 'revenue', label: 'Revenue', num: true, format: fmt.idr },
          { key: 'orders', label: 'Orders', num: true, format: fmt.int }
        ],
        rows: topContent
      }), 'wide') +
      '</div>';
    ctx.tables.push(['m-top', {
      id: 'm-top', label: 'Top content by GMV', pageSize: 10, search: false, csvName: 'maleo-top-content',
      columns: [
        { key: 'content_id', label: 'Content' }, { key: 'date', label: 'Date' }, { key: 'brand', label: 'Brand' },
        { key: 'platform_name', label: 'Platform' }, { key: 'creator', label: 'Creator' }, { key: 'content_pillar', label: 'Pillar' },
        { key: 'gmv', label: 'GMV', num: true, format: fmt.idr }, { key: 'revenue', label: 'Revenue', num: true, format: fmt.idr },
        { key: 'orders', label: 'Orders', num: true, format: fmt.int }
      ],
      rows: topContent
    }]);
    var active = Object.keys(ctx.filters).filter(function (key) { var v = ctx.filters[key]; return v && v !== 'All' && !(Array.isArray(v) && !v.length) && !(key === 'from' && v === ctx.data.filters.date_min) && !(key === 'to' && v === ctx.data.filters.date_max); });
    html += panel('Summary', 'auto-generated from filtered slice', '<p class="dh-note" style="margin:0">' + esc(
      'Filtered slice: ' + fmt.int(rows.length) + ' content-day rows' + (active.length ? ' (' + active.length + ' active filter' + (active.length > 1 ? 's' : '') + ')' : ' (no filters)') +
      '). GMV ' + fmt.idr(k.gmv) + ', revenue ' + fmt.idr(k.revenue) + ', ' + fmt.int(k.orders) + ' orders, CTR ' + fmt.pct(k.ctr) + ', conversion ' + fmt.pct(k.conversion) +
      '. Ratios are recomputed from the filtered sums; they are never averaged from row-level rates.'
    ) + '</p>', 'wide');
    return html;
  };

  views['maleo:social'] = function (ctx) {
    var rows = ctx.rows;
    if (!rows.length) return '<div class="dh-empty">No rows match the current filters.</div>';
    var k = maleoKpis(rows);
    var weekly = buildTrend(rows, weekKey, [function (r) { return r.gmv; }, function (r) { return r.revenue; }, function (r) { return r.refunds; }]);
    var monthly = buildTrend(rows, monthKey, [function (r) { return r.gmv; }, function (r) { return r.revenue; }, function (r) { return r.refunds; }]);
    var catContrib = sortedEntries(groupBy(rows, function (r) { return r.product_category; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }, 10);
    var creators = sortedEntries(groupBy(rows, function (r) { return r.creator; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }, 10);
    var paid = sortedEntries(groupBy(rows, function (r) { return r.is_paid_label || 'Unknown'; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); });
    var paidK = ['Paid', 'Organic'].map(function (lbl) {
      var rr = rows.filter(function (r) { return r.is_paid_label === lbl; });
      return { label: lbl, rows: rr, k: maleoKpis(rr) };
    });
    var html = '<div class="dh-kpis">' +
      kpi('Impressions', fmt.num(k.impressions), '', 'Product impressions') +
      kpi('Clicks', fmt.num(k.clicks), '', 'Product clicks') +
      kpi('CTR', fmt.pct(k.ctr), '', 'clicks / impressions (ratio of sums)') +
      kpi('Orders', fmt.int(k.orders), '', 'Sum of orders') +
      kpi('Conversion', fmt.pct(k.conversion), '', 'orders / clicks') +
      kpi('Revenue', fmt.idr(k.revenue), '', 'GMV minus refunds') +
      kpi('Refunds', fmt.idr(k.refunds), '', 'Sum of refunds') +
      kpi('Refund rate', fmt.pct(k.refundRate), '', 'refunds / GMV') +
      '</div>';
    html += '<div class="dh-grid">' +
      panel('Weekly trend', 'GMV · revenue · refunds', DH.lineChart([
        { name: 'GMV', points: weekly.map(function (p) { return [p[0], p[1][0]]; }) },
        { name: 'Revenue', points: weekly.map(function (p) { return [p[0], p[1][1]]; }), color: PALETTE[1] },
        { name: 'Refunds', points: weekly.map(function (p) { return [p[0], p[1][2]]; }), color: PALETTE[5] }
      ], { yFmt: fmt.idr, tipFmt: fmt.idr, label: 'Weekly GMV, revenue and refunds' }), 'wide') +
      panel('Monthly trend', 'GMV · revenue · refunds', DH.lineChart([
        { name: 'GMV', points: monthly.map(function (p) { return [p[0], p[1][0]]; }) },
        { name: 'Revenue', points: monthly.map(function (p) { return [p[0], p[1][1]]; }), color: PALETTE[1] },
        { name: 'Refunds', points: monthly.map(function (p) { return [p[0], p[1][2]]; }), color: PALETTE[5] }
      ], { yFmt: fmt.idr, tipFmt: fmt.idr, label: 'Monthly GMV, revenue and refunds' }), 'wide') +
      panel('Product sales contribution', 'GMV by product category · top 10', DH.hBars(catContrib.map(function (c) { return { label: c.key, value: c.value }; }), { fmt: fmt.idr })) +
      panel('Creator contribution', 'GMV by creator · top 10', DH.hBars(creators.map(function (c) { return { label: c.key, value: c.value }; }), { fmt: fmt.idr })) +
      panel('Paid vs organic', 'GMV share and efficiency', DH.hBars(paid.map(function (p) { return { label: p.key, value: p.value, color: p.key === 'Paid' ? PALETTE[2] : PALETTE[0] }; }), { fmt: fmt.idr }) +
        '<p class="dh-note">' + paidK.map(function (x) { return esc(x.label + ': GMV ' + fmt.idr(x.k.gmv) + ' · CTR ' + fmt.pct(x.k.ctr) + ' · conversion ' + fmt.pct(x.k.conversion) + ' · refund rate ' + fmt.pct(x.k.refundRate)); }).join('<br>') + '</p>') +
      panel('Top creators detail', 'sortable · searchable', tableHost('m-creators', {
        id: 'm-creators', label: 'Creator contribution', pageSize: 8, csvName: 'maleo-creators',
        columns: [
          { key: 'key', label: 'Creator' },
          { key: 'gmv', label: 'GMV', num: true, format: fmt.idr },
          { key: 'orders', label: 'Orders', num: true, format: fmt.int },
          { key: 'ctr', label: 'CTR', num: true, format: function (v) { return fmt.pct(v); } },
          { key: 'conversion', label: 'Conv.', num: true, format: function (v) { return fmt.pct(v); } }
        ],
        rows: sortedEntries(groupBy(rows, function (r) { return r.creator; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }).map(function (c) {
          var kk = maleoKpis(c.rows);
          return { key: c.key, gmv: kk.gmv, orders: kk.orders, ctr: kk.ctr, conversion: kk.conversion };
        })
      }), 'wide') +
      '</div>';
    ctx.tables.push(['m-creators', {
      id: 'm-creators', label: 'Creator contribution', pageSize: 8, csvName: 'maleo-creators',
      columns: [
        { key: 'key', label: 'Creator' },
        { key: 'gmv', label: 'GMV', num: true, format: fmt.idr },
        { key: 'orders', label: 'Orders', num: true, format: fmt.int },
        { key: 'ctr', label: 'CTR', num: true, format: function (v) { return fmt.pct(v); } },
        { key: 'conversion', label: 'Conv.', num: true, format: function (v) { return fmt.pct(v); } }
      ],
      rows: sortedEntries(groupBy(rows, function (r) { return r.creator; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }).map(function (c) {
        var kk = maleoKpis(c.rows);
        return { key: c.key, gmv: kk.gmv, orders: kk.orders, ctr: kk.ctr, conversion: kk.conversion };
      })
    }]);
    return html;
  };

  views['maleo:creative'] = function (ctx) {
    var rows = ctx.rows;
    if (!rows.length) return '<div class="dh-empty">No rows match the current filters.</div>';
    function agg(key) {
      return sortedEntries(groupBy(rows, function (r) { return r[key] || 'Unknown'; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }).map(function (e) {
        var k = maleoKpis(e.rows);
        return { key: e.key, n: e.rows.length, gmv: k.gmv, revenue: k.revenue, ctr: k.ctr, conversion: k.conversion, engagement: k.engagementRate, completion: k.completion };
      });
    }
    var pillars = agg('content_pillar'), cats = agg('product_category'), types = agg('content_type');
    var durations = sortedEntries(groupBy(rows, function (r) { return r.video_duration_sec <= 15 ? '≤15s' : r.video_duration_sec <= 30 ? '16–30s' : r.video_duration_sec <= 60 ? '31–60s' : '>60s'; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }).map(function (e) {
      var k = maleoKpis(e.rows); return { key: e.key, n: e.rows.length, completion: k.completion, engagement: k.engagementRate, gmv: k.gmv };
    });
    var scEngRev = rows.map(function (r) {
      return { x: r.views ? r.engagement_total / r.views : 0, y: r.gmv, tip: esc(r.content_id + ' · ' + r.content_pillar + ' · engagement ' + fmt.pct(r.views ? r.engagement_total / r.views : 0) + ' · GMV ' + fmt.idr(r.gmv)) };
    });
    var scCtrConv = rows.map(function (r) {
      return { x: r.product_impressions ? r.product_clicks / r.product_impressions : 0, y: r.product_clicks ? r.orders / r.product_clicks : 0, tip: esc(r.content_id + ' · CTR ' + fmt.pct(r.product_impressions ? r.product_clicks / r.product_impressions : 0) + ' · conversion ' + fmt.pct(r.product_clicks ? r.orders / r.product_clicks : 0)), color: PALETTE[1] };
    });
    var attrs = [
      { key: 'template', label: 'Template' }, { key: 'caption_tonality', label: 'Caption tonality' }, { key: 'footage_category', label: 'Footage category' }
    ];
    var attrRows = [];
    attrs.forEach(function (a) {
      var g = groupBy(rows, function (r) { return r[a.key] || 'Unknown'; });
      g.forEach(function (rr, val) {
        var k = maleoKpis(rr);
        attrRows.push({ attribute: a.label, value: val, n: rr.length, ctr: k.ctr, conversion: k.conversion, engagement: k.engagementRate, completion: k.completion, gmv: k.gmv });
      });
    });
    function tbl(id, label, list) {
      var cfg = {
        id: id, label: label, pageSize: 12, csvName: 'maleo-' + id,
        columns: [
          { key: 'key', label: 'Group' }, { key: 'n', label: 'Rows', num: true, format: fmt.int },
          { key: 'gmv', label: 'GMV', num: true, format: fmt.idr }, { key: 'ctr', label: 'CTR', num: true, format: function (v) { return fmt.pct(v); } },
          { key: 'conversion', label: 'Conversion', num: true, format: function (v) { return fmt.pct(v); } },
          { key: 'engagement', label: 'Engagement', num: true, format: function (v) { return fmt.pct(v); } },
          { key: 'completion', label: 'Completion', num: true, format: function (v) { return fmt.pct(v); } }
        ],
        rows: list
      };
      ctx.tables.push([id, cfg]);
      return tableHost(id, cfg);
    }
    var html = '<div class="dh-kpis">' +
      kpi('Content rows', fmt.int(rows.length), '', 'Filtered fact rows') +
      kpi('CTR', fmt.pct(ratio(rows, 'product_clicks', 'product_impressions')), '', 'clicks / impressions') +
      kpi('Conversion', fmt.pct(ratio(rows, 'orders', 'product_clicks')), '', 'orders / clicks') +
      kpi('Engagement rate', fmt.pct(ratio(rows, 'engagement_total', 'views')), '', 'engagement / views') +
      kpi('Completion rate', fmt.pct(ratio(rows, 'completed_views', 'views')), '', 'completed views / views') +
      kpi('GMV', fmt.idr(sum(rows, function (r) { return r.gmv; })), '', 'Filtered GMV') +
      '</div>';
    html += '<div class="dh-grid">' +
      panel('Creative matrix · engagement vs revenue', 'each dot is one content-day row', DH.scatterChart(scEngRev, { xFmt: function (v) { return (v * 100).toFixed(1) + '%'; }, yFmt: fmt.idr, xLabel: 'Engagement rate', yLabel: 'GMV', label: 'Engagement rate versus GMV scatter' }), 'wide') +
      panel('CTR vs conversion', 'each dot is one content-day row', DH.scatterChart(scCtrConv, { xFmt: function (v) { return (v * 100).toFixed(1) + '%'; }, yFmt: function (v) { return (v * 100).toFixed(1) + '%'; }, xLabel: 'CTR', yLabel: 'Conversion rate', label: 'CTR versus conversion scatter' }), 'wide') +
      panel('Pillar performance', 'grouped by content_pillar', tbl('c-pillar', 'Pillar performance', pillars)) +
      panel('Category performance', 'grouped by product_category', tbl('c-cat', 'Category performance', cats)) +
      panel('Duration buckets', 'completion & engagement by video length', DH.hBars(durations.map(function (d) { return { label: d.key + ' (' + d.n + ')', value: d.completion || 0 }; }), { fmt: function (v) { return fmt.pct(v, 1); } }) + '<p class="dh-note">Bars show completion rate; engagement rate: ' + esc(durations.map(function (d) { return d.key + ' ' + fmt.pct(d.engagement, 1); }).join(' · ')) + '</p>') +
      panel('Content type mix', 'grouped by content_type', tbl('c-type', 'Content type mix', types)) +
      panel('Attributes vs outcomes', 'template · caption tonality · footage category', tableHost('c-attr', { id: 'c-attr' }), 'wide') +
      '</div>';
    var attrCfg = {
      id: 'c-attr', label: 'Attributes vs outcomes', pageSize: 10, csvName: 'maleo-attributes',
      columns: [
        { key: 'attribute', label: 'Attribute' }, { key: 'value', label: 'Value' }, { key: 'n', label: 'Rows', num: true, format: fmt.int },
        { key: 'ctr', label: 'CTR', num: true, format: function (v) { return fmt.pct(v); } },
        { key: 'conversion', label: 'Conversion', num: true, format: function (v) { return fmt.pct(v); } },
        { key: 'engagement', label: 'Engagement', num: true, format: function (v) { return fmt.pct(v); } },
        { key: 'gmv', label: 'GMV', num: true, format: fmt.idr }
      ],
      rows: attrRows
    };
    ctx.tables.push(['c-attr', attrCfg]);
    return html;
  };

  views['maleo:funnel'] = function (ctx) {
    var rows = ctx.rows;
    if (!rows.length) return '<div class="dh-empty">No rows match the current filters.</div>';
    var k = maleoKpis(rows);
    var stages = [
      { name: 'Video views (exposure)', value: k.views }, { name: 'Product impressions', value: k.impressions },
      { name: 'Product clicks', value: k.clicks }, { name: 'Orders', value: k.orders }, { name: 'Buyers (aggregate)', value: k.buyers }
    ];
    var steps = [
      { from: 'Views', to: 'Impressions', rate: k.views ? k.impressions / k.views : null },
      { from: 'Impressions', to: 'Clicks', rate: k.ctr },
      { from: 'Clicks', to: 'Orders', rate: k.conversion },
      { from: 'Orders', to: 'Buyers', rate: k.orders ? k.buyers / k.orders : null }
    ];
    var worst = steps.slice().sort(function (a, b) { return (a.rate || 1) - (b.rate || 1); })[0];
    function by(key) {
      return sortedEntries(groupBy(rows, function (r) { return r[key]; }), function (rr) { return sum(rr, function (r) { return r.gmv; }); }, 10).map(function (e) {
        var kk = maleoKpis(e.rows);
        return { key: e.key, impressions: kk.impressions, clicks: kk.clicks, orders: kk.orders, ctr: kk.ctr, conversion: kk.conversion };
      });
    }
    function ftbl(id, label, list) {
      var cfg = {
        id: id, label: label, pageSize: 10, csvName: 'maleo-funnel-' + id,
        columns: [
          { key: 'key', label: 'Group' }, { key: 'impressions', label: 'Impressions', num: true, format: fmt.num },
          { key: 'clicks', label: 'Clicks', num: true, format: fmt.num }, { key: 'orders', label: 'Orders', num: true, format: fmt.int },
          { key: 'ctr', label: 'CTR', num: true, format: function (v) { return fmt.pct(v); } },
          { key: 'conversion', label: 'Conversion', num: true, format: function (v) { return fmt.pct(v); } }
        ],
        rows: list
      };
      ctx.tables.push([id, cfg]);
      return tableHost(id, cfg);
    }
    var html = '<div class="dh-callout info">Aggregate funnel only: each stage is the sum of its column across the filtered fact rows. Views, impressions, clicks, orders and buyers are not a unique-user sequential cohort, so stage-to-stage rates are ratios of sums — not per-user drop-off.</div>';
    html += '<div class="dh-kpis">' +
      kpi('Video views', fmt.num(k.views), '', 'Exposure stage') +
      kpi('Product impressions', fmt.num(k.impressions), '', 'impressions / views: ' + fmt.pct(k.views ? k.impressions / k.views : null)) +
      kpi('Product clicks', fmt.num(k.clicks), '', 'CTR: ' + fmt.pct(k.ctr)) +
      kpi('Orders', fmt.int(k.orders), '', 'Conversion: ' + fmt.pct(k.conversion)) +
      kpi('Buyers', fmt.int(k.buyers), '', 'Orders → buyers: ' + fmt.pct(k.orders ? k.buyers / k.orders : null)) +
      '</div>';
    html += '<div class="dh-grid">' +
      panel('Aggregate funnel stages', 'sum of each stage', DH.barChart(stages.map(function (s) { return s.name; }), stages.map(function (s) { return s.value; }), { yFmt: fmt.num, tipFmt: fmt.num, label: 'Aggregate funnel stage totals' }), 'wide') +
      panel('Stage conversion', 'ratio of sums', DH.hBars(steps.map(function (s) { return { label: s.from + ' → ' + s.to, value: s.rate || 0 }; }), { fmt: function (v) { return fmt.pct(v); } }) +
        '<div class="dh-callout">Largest drop-off in this slice: ' + esc(worst.from + ' → ' + worst.to + ' at ' + fmt.pct(worst.rate)) + '. Review creative or product page content for that stage.</div>') +
      panel('By product', 'top 10 by GMV', ftbl('f-prod', 'Funnel by product', by('product_name'))) +
      panel('By content', 'top 10 by GMV', ftbl('f-cont', 'Funnel by content', by('content_id'))) +
      panel('By creator', 'top 10 by GMV', ftbl('f-creator', 'Funnel by creator', by('creator'))) +
      panel('Methodology', 'explicit limitations', '<p class="dh-note" style="margin:0">Exposure = views. Impressions/clicks/orders are summed independently and may include users outside the view exposure; no user-level identity is present in the synthetic fact table. Therefore no unique-user sequential funnel or per-user drop-off is claimed.</p>') +
      '</div>';
    return html;
  };

  views['maleo:monitoring'] = function (ctx) {
    var data = ctx.data, meta = data.meta;
    var q = meta.quality_checks || [];
    var pipe = meta.pipeline || {};
    var orc = meta.orchestrator || {};
    var bench = meta.benchmarks || {};
    var steps = orc.steps || [];
    var pipeRows = Object.keys(pipe).map(function (k) { return { metric: k, value: typeof pipe[k] === 'object' ? JSON.stringify(pipe[k]) : pipe[k] }; });
    var html = '<div class="dh-callout">Historical snapshot evidence from the repository benchmarks — not live monitoring. Values are read from the exported dataset metadata at ' + esc(meta.generated_at) + '.</div>';
    html += '<div class="dh-kpis">' +
      kpi('Fact rows', fmt.int(meta.rows_fact), '', 'Synthetic scale: ' + meta.scale + ' · seed ' + meta.seed) +
      kpi('Quality checks', q.filter(function (c) { return c.passed; }).length + ' / ' + q.length, meta.quality_status, 'All repository quality checks') +
      kpi('Pipeline steps', String(steps.length), orc.status || '', 'Orchestrator snapshot status') +
      kpi('Last snapshot', String(orc.run_at || meta.generated_at).slice(0, 10), '', 'Snapshot run timestamp (UTC)') +
      kpi('Warehouse', 'DuckDB', '', 'Local analytics warehouse in source repo') +
      kpi('Dataset version', 'seed 42', '', 'Generator seed and scale: ' + meta.scale) +
      '</div>';
    html += '<div class="dh-grid">' +
      panel('Data quality checks', 'from docs/benchmarks/quality_small.json', tableHost('mon-q', { id: 'mon-q' }), 'wide') +
      panel('Pipeline steps', 'orchestrator_small.json · historical snapshot', DH.hBars(steps.map(function (s) { return { label: s.step, value: s.sec || 0, color: s.status === 'PASS' ? PALETTE[0] : PALETTE[5] }; }), { fmt: function (v) { return Number(v).toFixed(3) + 's'; } }) +
        '<p class="dh-note">' + esc(steps.map(function (s) { return s.step + ': ' + s.status + ' (' + (s.sec || 0) + 's)'; }).join(' · ')) + '</p>') +
      panel('Actual benchmarks', 'pipeline_*.json from source repo', tableHost('mon-b', { id: 'mon-b' })) +
      panel('Pipeline summary', 'pipeline_small.json', tableHost('mon-p', { id: 'mon-p' }), 'wide') +
      '</div>';
    var qCfg = {
      id: 'mon-q', label: 'Data quality checks', pageSize: 20, csvName: 'maleo-quality-checks',
      columns: [{ key: 'check', label: 'Check' }, { key: 'value', label: 'Value', num: true }, { key: 'passed', label: 'Passed', html: true, format: function (v) { return v ? chip('PASS', 'good') : chip('FAIL', 'bad'); } }, { key: 'detail', label: 'Detail' }],
      rows: q
    };
    var bRows = Object.keys(bench).map(function (k) {
      var b = bench[k] || {};
      return { benchmark: k, scale: b.scale || '', rows_fact: b.rows_fact || '', status: b.status || (b.quality && b.quality.status) || '', generate_sec: b.generate_sec || '', warehouse_load_sec: b.warehouse_load_sec || '', analysis_sec: b.analysis_sec || '' };
    });
    var bCfg = {
      id: 'mon-b', label: 'Actual benchmarks', pageSize: 10, csvName: 'maleo-benchmarks',
      columns: [{ key: 'benchmark', label: 'Benchmark' }, { key: 'scale', label: 'Scale' }, { key: 'rows_fact', label: 'Fact rows', num: true }, { key: 'status', label: 'Status' }, { key: 'generate_sec', label: 'Generate (s)', num: true }, { key: 'warehouse_load_sec', label: 'Load (s)', num: true }, { key: 'analysis_sec', label: 'Analyse (s)', num: true }],
      rows: bRows
    };
    var pCfg = {
      id: 'mon-p', label: 'Pipeline summary', pageSize: 20, search: false, csvName: 'maleo-pipeline',
      columns: [{ key: 'metric', label: 'Field' }, { key: 'value', label: 'Value' }],
      rows: pipeRows
    };
    ctx.tables.push(['mon-q', qCfg], ['mon-b', bCfg], ['mon-p', pCfg]);
    return html;
  };

  /* ============================ NEXUS ============================ */
  views['nexus:main'] = function (ctx) {
    var data = ctx.data, role = ctx.state.role || 'admin@example.com';
    var roleDef = data.roles.filter(function (r) { return r.email === role; })[0] || data.roles[0];
    var scope = data.scope_map[role] || { brand: [], channel: [] };
    var allowed = roleDef.permissions.indexOf('explore') >= 0;
    var metric = ctx.state.metric || 'net_revenue';
    var metricDef = data.metrics.filter(function (m) { return m.id === metric; })[0] || data.metrics[0];
    var roleHtml = '<div class="dh-roles" role="group" aria-label="Simulated role selector">' + data.roles.map(function (r) {
      return '<button type="button" class="dh-role" data-dh-action="nexus-role" data-value="' + esc(r.email) + '" aria-pressed="' + (r.email === role ? 'true' : 'false') + '"><b>' + esc(r.label) + '</b><span>' + esc(r.email) + '</span><span>' + esc(r.desc) + '</span></button>';
    }).join('') + '</div>';
    var metricHtml = '<div class="dh-view-tabs" role="group" aria-label="Governed metric selector">' + data.metrics.map(function (m) {
      return '<button type="button" data-dh-action="nexus-metric" data-value="' + esc(m.id) + '" aria-pressed="' + (m.id === metric ? 'true' : 'false') + '">' + esc(m.label) + '</button>';
    }).join('') + '</div>';
    var scopeHtml = '<div class="dh-detail"><h5>Data scope preview</h5><div class="dh-detail-grid">' +
      '<div><dt>Role</dt><dd>' + esc(roleDef.label) + '</dd></div>' +
      '<div><dt>Brand scope</dt><dd>' + esc(scope.brand.join(', ') || 'None') + '</dd></div>' +
      '<div><dt>Channel scope</dt><dd>' + esc(scope.channel.join(', ') || 'None (role has no explore access)') + '</dd></div>' +
      '<div><dt>Permissions</dt><dd>' + esc(roleDef.permissions.join(', ') || 'view only') + '</dd></div>' +
      '<div><dt>Governed metric</dt><dd>' + esc(metricDef.label) + '</dd></div>' +
      '</div><p class="dh-note">' + esc(metricDef.definition) + '</p></div>';
    var auditHtml = panel('Audit event examples', 'client-side simulation · not live logs', tableHost('nx-audit', { id: 'nx-audit' }), 'wide');
    if (!allowed) {
      var auditRows = data.audit_examples.map(function (a) { return a; });
      var aCfg = { id: 'nx-audit', label: 'Audit event examples', pageSize: 8, csvName: 'nexus-audit-examples', columns: [{ key: 'time', label: 'Time' }, { key: 'email', label: 'Actor' }, { key: 'action', label: 'Action' }, { key: 'object', label: 'Scope' }, { key: 'result', label: 'Result' }], rows: auditRows };
      ctx.tables.push(['nx-audit', aCfg]);
      return '<div class="dh-callout bad"><b>Permission denied (simulated).</b> The Read-only Viewer role has no <code>explore.use</code> permission, so governed queries are blocked and logged. This is a client-side simulation of the NEXUS role model — the real platform enforces RBAC/RLS server-side in Apps Script + BigQuery.</div>' +
        roleHtml + metricHtml + scopeHtml + auditHtml;
    }
    // apply scope + optional channel filter
    var rows = data.records.filter(function (r) {
      return scope.brand.indexOf(r.brand) >= 0 && scope.channel.indexOf(r.channel) >= 0;
    });
    if (ctx.filters.channels && ctx.filters.channels.length) rows = rows.filter(function (r) { return ctx.filters.channels.indexOf(r.channel) >= 0; });
    if (ctx.filters.brands && ctx.filters.brands.length) rows = rows.filter(function (r) { return ctx.filters.brands.indexOf(r.brand) >= 0; });
    if (ctx.filters.from) rows = rows.filter(function (r) { return r.date >= ctx.filters.from; });
    if (ctx.filters.to) rows = rows.filter(function (r) { return r.date <= ctx.filters.to; });
    var val = function (r) { return metric === 'net_revenue' ? r.net_revenue : metric === 'gross_revenue' ? r.gross_revenue : r.qty; };
    var total = sum(rows, val);
    var totalQty = sum(rows, function (r) { return r.qty; });
    var totalGross = sum(rows, function (r) { return r.gross_revenue; });
    var totalNet = sum(rows, function (r) { return r.net_revenue; });
    var byDate = sortedEntries(groupBy(rows, function (r) { return r.date; }), function (rr) { return sum(rr, val); }).sort(function (a, b) { return a.key.localeCompare(b.key); });
    var byProduct = sortedEntries(groupBy(rows, function (r) { return r.product_name; }), function (rr) { return sum(rr, val); });
    var byChannel = sortedEntries(groupBy(rows, function (r) { return r.channel; }), function (rr) { return sum(rr, val); });
    var byBrand = sortedEntries(groupBy(rows, function (r) { return r.brand; }), function (rr) { return sum(rr, val); });
    // pacing: cumulative vs linear pace over the date span
    var dates = byDate.map(function (d) { return d.key; });
    var cum = 0, maxCum = total || 1;
    var pacePoints = byDate.map(function (d, i) { cum += d.value; return [d.key, cum]; });
    var paceLine = byDate.map(function (d, i) { return [d.key, maxCum * (i + 1) / byDate.length]; });
    var trendPts = byDate.map(function (d) { return [d.key, d.value]; });
    var html = roleHtml + metricHtml + scopeHtml;
    html += '<div class="dh-callout info">Simulation only: this static page reproduces NEXUS governance concepts (role scope, governed metric registry, audit events) in the browser. It does not connect to BigQuery, Apps Script, or any real authentication / RBAC / RLS system.</div>';
    html += '<div class="dh-kpis">' +
      kpi('Total ' + metricDef.label, metric === 'qty' ? fmt.int(total) : fmt.idr(total), '', 'In role scope · governed metric') +
      kpi('Gross revenue', fmt.idr(totalGross), '', 'Sum of gross_revenue in scope') +
      kpi('Net revenue', fmt.idr(totalNet), '', 'Gross minus discount in scope') +
      kpi('Units sold', fmt.int(totalQty), '', 'Sum of qty in scope') +
      kpi('Orders (rows)', fmt.int(rows.length), '', 'Visible fact rows in scope') +
      '</div>';
    if (!rows.length) html += '<div class="dh-empty">No rows match the role scope and filters. Try clearing channel/brand filters.</div>';
    html += '<div class="dh-grid">' +
      panel('Sales trend', metricDef.label + ' by order date', DH.barChart(byDate.map(function (d) { return d.key; }), byDate.map(function (d) { return d.value; }), { yFmt: metric === 'qty' ? fmt.num : fmt.idr, tipFmt: metric === 'qty' ? fmt.num : fmt.idr, label: 'Sales trend by date' }), 'wide') +
      panel('Sales pacing', 'cumulative actual vs linear pace', DH.lineChart([{ name: 'Cumulative actual', points: pacePoints }, { name: 'Linear pace', points: paceLine, color: PALETTE[2], dash: true }], { yFmt: metric === 'qty' ? fmt.num : fmt.idr, tipFmt: metric === 'qty' ? fmt.num : fmt.idr, label: 'Sales pacing cumulative versus linear' }), 'wide') +
      panel('Product performance', 'governed metric by product', DH.hBars(byProduct.map(function (p) { return { label: p.key, value: p.value }; }), { fmt: metric === 'qty' ? fmt.int : fmt.idr })) +
      panel('Channel performance', 'governed metric by channel', DH.hBars(byChannel.map(function (p) { return { label: p.key, value: p.value }; }), { fmt: metric === 'qty' ? fmt.int : fmt.idr })) +
      panel('Brand performance', 'governed metric by brand', DH.hBars(byBrand.map(function (p) { return { label: p.key, value: p.value }; }), { fmt: metric === 'qty' ? fmt.int : fmt.idr })) +
      panel('Data quality scorecard', 'from source repo sample_data/dq_scorecard.csv', tableHost('nx-dq', { id: 'nx-dq' })) +
      panel('Sales fact rows in scope', 'sortable · searchable · CSV', tableHost('nx-rows', { id: 'nx-rows' }), 'wide') +
      auditHtml +
      '</div>';
    var dqCfg = { id: 'nx-dq', label: 'Data quality scorecard', pageSize: 6, search: false, csvName: 'nexus-dq-scorecard', columns: [{ key: 'dataset', label: 'Dataset' }, { key: 'table_name', label: 'Table' }, { key: 'status', label: 'Status' }, { key: 'freshness_hours', label: 'Freshness (h)', num: true }, { key: 'row_count', label: 'Rows', num: true, format: fmt.int }, { key: 'last_checked', label: 'Last checked' }], rows: data.dq_scorecard };
    var rCfg = { id: 'nx-rows', label: 'Sales fact rows in scope', pageSize: 8, csvName: 'nexus-sales-rows', columns: [{ key: 'date', label: 'Date' }, { key: 'brand', label: 'Brand' }, { key: 'channel', label: 'Channel' }, { key: 'sku', label: 'SKU' }, { key: 'product_name', label: 'Product' }, { key: 'qty', label: 'Qty', num: true, format: fmt.int }, { key: 'gross_revenue', label: 'Gross', num: true, format: fmt.idr }, { key: 'discount', label: 'Discount', num: true, format: fmt.idr }, { key: 'net_revenue', label: 'Net', num: true, format: fmt.idr }], rows: rows };
    var auditRows = data.audit_examples.filter(function (a) { return a.email === role || role === 'admin@example.com'; });
    var aCfg = { id: 'nx-audit', label: 'Audit event examples', pageSize: 8, csvName: 'nexus-audit-examples', columns: [{ key: 'time', label: 'Time' }, { key: 'email', label: 'Actor' }, { key: 'action', label: 'Action' }, { key: 'object', label: 'Scope' }, { key: 'result', label: 'Result' }], rows: auditRows };
    ctx.tables.push(['nx-dq', dqCfg], ['nx-rows', rCfg], ['nx-audit', aCfg]);
    return html;
  };

  /* ============================ SHOPEE ============================ */
  views['shopee:main'] = function (ctx) {
    var data = ctx.data, meta = data.meta;
    var prodBySku = {};
    data.products.forEach(function (p) { prodBySku[p.SKU] = p; });
    var f = ctx.filters;
    var skus = data.products.filter(function (p) {
      if (f.categories && f.categories.length && f.categories.indexOf(p.Category) < 0) return false;
      if (f.sku && p.SKU !== f.sku) return false;
      return true;
    }).map(function (p) { return p.SKU; });
    var channels = data.daily.channels.filter(function (c) { return !(f.channels && f.channels.length) || f.channels.indexOf(c) >= 0; });
    var gaps = data.gaps.filter(function (g) {
      if (skus.indexOf(g.SKU) < 0) return false;
      if (channels.indexOf(g.Channel) < 0) return false;
      if (f.from && g.date < f.from) return false;
      if (f.to && g.date > f.to) return false;
      return true;
    });
    var thr = f.threshold == null ? 0.1 : Number(f.threshold);
    var gapRows = gaps.map(function (g) { var a = Math.abs(g.gap_pct); return { Channel: g.Channel, SKU: g.SKU, Product: (prodBySku[g.SKU] || {})['Product Name'] || '', Category: (prodBySku[g.SKU] || {}).Category || '', date: g.date, price: g.price, shopee_price: g.shopee_price, gap: g.gap, gap_pct: g.gap_pct, flagged: a > thr }; });
    if (f.anomalyOnly) gapRows = gapRows.filter(function (g) { return g.flagged; });
    var srp = data.srp.filter(function (s) { return skus.indexOf(s.SKU) >= 0 && channels.indexOf(s.channel) >= 0; });
    var anomalies = data.anomalies.filter(function (a) { return skus.indexOf(a.SKU) >= 0 && channels.indexOf(a.Channel) >= 0; });
    var latestBySku = {};
    gaps.forEach(function (g) { latestBySku[g.SKU] = latestBySku[g.SKU] || {}; latestBySku[g.SKU][g.Channel] = g; });
    // SKU history from daily cells
    var dates = data.daily.dates, dCh = data.daily.channels, dSkus = data.daily.skus;
    var seriesBySkuCh = {};
    data.daily.cells.forEach(function (c) {
      var d = dates[c[0]], ch = dCh[c[1]], sku = dSkus[c[2]];
      if (f.from && d < f.from) return; if (f.to && d > f.to) return;
      if (channels.indexOf(ch) < 0 || skus.indexOf(sku) < 0) return;
      var key = sku + '|' + ch; (seriesBySkuCh[key] = seriesBySkuCh[key] || []).push([d, c[3]]);
    });
    var selSku = ctx.state.sku || null;
    var html = '<div class="dh-kpis">' +
      kpi('SKUs tracked', fmt.int(skus.length), '', 'Filtered product registry') +
      kpi('Channels compared', String(channels.length), '', 'Shopee is the reference channel') +
      kpi('Data freshness', meta.freshness_date, '', 'Latest snapshot date in synthetic dataset') +
      kpi('Mean gap vs Shopee', fmt.pct(mean(gapRows.map(function (g) { return g.gap_pct; }))), '', 'Mean of SKU-channel gap_pct (display only)') +
      kpi('Gap rows beyond threshold', fmt.int(gapRows.filter(function (g) { return g.flagged; }).length), 'threshold ' + fmt.pct(thr, 0), '|gap_pct| > threshold') +
      kpi('SRP within tolerance', fmt.pct(srp.length ? srp.filter(function (s) { return s.status === 'within'; }).length / srp.length : null, 1), '', '±' + fmt.pct(meta.srp_tolerance, 0) + ' of target SRP') +
      kpi('Anomalies (repo rule)', fmt.int(anomalies.length), '', 'Rule-based flags from analytics/pricing_analytics.py') +
      '</div>';
    html += '<div class="dh-grid">' +
      panel('Channel price gap vs Shopee', 'mean gap_pct per channel', (function () {
        var byCh = groupBy(gapRows, function (g) { return g.Channel; });
        return DH.hBars(Array.from(byCh.entries()).map(function (e) { return { label: e[0], value: mean(e[1].map(function (g) { return g.gap_pct; })) }; }).sort(function (a, b) { return b.value - a.value; }), { fmt: function (v) { return fmt.pct(v, 1); } });
      })()) +
      panel('SRP deviation distribution', 'all filtered SKU-channel rows', (function () {
        var bins = [{ label: 'Below −2%', test: function (s) { return s.deviation_pct < -0.02; } }, { label: 'Within ±2%', test: function (s) { return s.deviation_pct >= -0.02 && s.deviation_pct <= 0.02; } }, { label: 'Above +2%', test: function (s) { return s.deviation_pct > 0.02; } }];
        return DH.hBars(bins.map(function (b) { return { label: b.label, value: srp.filter(b.test).length }; }), { fmt: fmt.int });
      })()) +
      panel('Price matrix · latest snapshot', 'price vs Shopee price (gap %)', tableHost('sh-matrix', { id: 'sh-matrix' }), 'wide') +
      panel('SKU price history', selSku ? selSku + ' · click any row to change' : 'select a SKU row to inspect history', (function () {
        if (!selSku) return '<div class="dh-empty">Click a SKU in the price matrix to see its historical price trend across channels.</div>';
        var series = channels.map(function (ch, i) {
          var pts = (seriesBySkuCh[selSku + '|' + ch] || []).sort(function (a, b) { return a[0].localeCompare(b[0]); });
          return { name: ch, points: pts, color: PALETTE[i % PALETTE.length] };
        }).filter(function (s) { return s.points.length; });
        return DH.lineChart(series, { yFmt: fmt.idr, tipFmt: fmt.idr, label: 'Price history for ' + selSku });
      })(), 'wide') +
      panel('Anomaly & threshold flags', 'repo rule anomalies plus |gap_pct| > threshold', tableHost('sh-gaps', { id: 'sh-gaps' }), 'wide') +
      panel('Anomaly rule definitions', 'from analytics/pricing_analytics.py', '<p class="dh-note" style="margin:0">' + Object.keys(meta.rules).map(function (k) { return esc(k + ' = ' + meta.rules[k]); }).join('<br>') + '</p>') +
      panel('SKU registry', 'synthetic product master', tableHost('sh-prod', { id: 'sh-prod' })) +
      '</div>';
    var matrixRows = skus.map(function (sku) {
      var p = prodBySku[sku] || {};
      var row = { SKU: sku, Product: p['Product Name'] || '', Category: p.Category || '', Brand: p.Brand || '', SRP: p['Target SRP'] || 0 };
      channels.forEach(function (ch) { var g = (latestBySku[sku] || {})[ch]; row[ch] = g ? g.price : null; row[ch + '__gap'] = g ? g.gap_pct : null; });
      return row;
    });
    var matrixCols = [{ key: 'SKU', label: 'SKU' }, { key: 'Product', label: 'Product' }, { key: 'Category', label: 'Category' }, { key: 'SRP', label: 'Target SRP', num: true, format: fmt.idr }];
    channels.forEach(function (ch) {
      matrixCols.push({ key: ch, label: ch.replace('Online ', '') + ' price', num: true, format: function (v) { return v == null ? '—' : fmt.idr(v); } });
      matrixCols.push({ key: ch + '__gap', label: 'gap %', num: true, format: function (v) { return v == null ? '—' : fmt.pct(v, 1); } });
    });
    ctx.tables.push(['sh-matrix', { id: 'sh-matrix', label: 'Price matrix', pageSize: 10, csvName: 'shopee-price-matrix', columns: matrixCols, rows: matrixRows, clickable: true, rowKey: function (r) { return r.SKU; }, selectedKey: function (r) { return r.SKU === selSku; }, onRow: function (sku) { ctx.setState({ sku: sku }); } }]);
    ctx.tables.push(['sh-gaps', {
      id: 'sh-gaps', label: 'Anomaly and threshold flags', pageSize: 10, csvName: 'shopee-gap-flags',
      columns: [{ key: 'Channel', label: 'Channel' }, { key: 'SKU', label: 'SKU' }, { key: 'Product', label: 'Product' }, { key: 'date', label: 'Date' }, { key: 'price', label: 'Price', num: true, format: fmt.idr }, { key: 'shopee_price', label: 'Shopee', num: true, format: fmt.idr }, { key: 'gap', label: 'Gap', num: true, format: fmt.idr }, { key: 'gap_pct', label: 'Gap %', num: true, format: function (v) { return fmt.pct(v, 1); } }, { key: 'flagged', label: 'Flag', html: true, format: function (v) { return v ? chip('Beyond threshold', 'warn') : chip('Within', 'good'); } }],
      rows: gapRows
    }]);
    ctx.tables.push(['sh-prod', {
      id: 'sh-prod', label: 'SKU registry', pageSize: 8, csvName: 'shopee-sku-registry',
      columns: [{ key: 'SKU', label: 'SKU' }, { key: 'Product Name', label: 'Product' }, { key: 'Brand', label: 'Brand' }, { key: 'Category', label: 'Category' }, { key: 'Target SRP', label: 'Target SRP', num: true, format: fmt.idr }, { key: 'Shopee Price', label: 'Shopee', num: true, format: fmt.idr }, { key: 'Watsons Price', label: 'Watsons', num: true, format: fmt.idr }, { key: 'Guardian Price', label: 'Guardian', num: true, format: fmt.idr }, { key: 'Sociolla Price', label: 'Sociolla', num: true, format: fmt.idr }, { key: 'Status', label: 'Status' }],
      rows: data.products.filter(function (p) { return skus.indexOf(p.SKU) >= 0; })
    }]);
    return html;
  };

  /* ============================ POWERBI STOCK ============================ */
  var DOMAINS = [
    { id: 'whs', label: 'Warehouse (WHS)', stock: 'whs_stock_qty', woi: 'whs_woi', vel: 'whs_weekly_velocity', alert: 'whs_alert_status', flag: 'whs_risk_flag', snap: 'has_whs_snapshot' },
    { id: 'db', label: 'Distributor (DB)', stock: 'db_stock_qty', woi: 'db_woi', vel: 'db_weekly_velocity', alert: 'db_alert_status', flag: 'db_risk_flag', snap: 'has_db_snapshot' },
    { id: 'mt', label: 'Modern Trade stores', stock: 'mt_store_stock_qty', woi: 'mt_woi', vel: 'mt_weekly_velocity', alert: 'mt_alert_status', flag: 'mt_risk_flag', snap: 'has_mt_snapshot' },
    { id: 'gt', label: 'GT store', stock: 'gt_store_stock_qty', woi: 'gt_store_woi', vel: 'gt_store_weekly_velocity', alert: 'gt_store_alert_status', flag: 'gt_store_risk_flag', snap: 'has_gt_store_snapshot' }
  ];
  views['powerbi:main'] = function (ctx) {
    var data = ctx.data, f = ctx.filters;
    var domain = ctx.state.domain || 'whs';
    var dom = DOMAINS.filter(function (d) { return d.id === domain; })[0];
    var selSku = ctx.state.sku || null;
    var base = data.records.filter(function (r) {
      if (f.brands && f.brands.length && f.brands.indexOf(r.brand) < 0) return false;
      if (f.segments && f.segments.length && f.segments.indexOf(r.segment) < 0) return false;
      if (f.risk && f.risk.length && f.risk.indexOf(r[dom.alert]) < 0) return false;
      if (f.sku && r.sku_code.toLowerCase().indexOf(f.sku.toLowerCase()) < 0) return false;
      return true;
    });
    var isStockout = function (r) { return r[dom.alert] === 'OOS Risk'; };
    var isOver = function (r) { return r[dom.alert] === 'Critical' || r[dom.alert] === 'Watch Out'; };
    var isZero = function (r) { return r[dom.vel] === 0 || r[dom.vel] == null; };
    var isMissing = function (r) { return r[dom.snap] === 0; };
    var totalStock = sum(base, function (r) { return r[dom.stock]; });
    var woiVals = base.map(function (r) { return r[dom.woi]; });
    var totalL3m = sum(base, function (r) { return r.l3m_so_gt_qty || 0; });
    var totalL3mSi = sum(base, function (r) { return r.l3m_si_mt_gt_qty || 0; });
    var html = '<div class="dh-kpis">' +
      kpi('SKUs', fmt.int(base.length), '', 'Filtered SKU master') +
      kpi(dom.label + ' stock', fmt.int(totalStock), '', 'Sum of ' + dom.stock) +
      kpi('Avg WOI (' + dom.id.toUpperCase() + ')', fmt.wks(mean(woiVals)), '', 'WOI = stock / (L3M qty / 4.33)') +
      kpi('Stockout / OOS risk', fmt.int(base.filter(isStockout).length), '', 'Alert: ' + dom.alert + ' = OOS Risk') +
      kpi('Overstock (Watch Out + Critical)', fmt.int(base.filter(isOver).length), '', 'WOI > 8 weeks') +
      kpi('Slow-moving (Watch Out)', fmt.int(base.filter(function (r) { return r[dom.alert] === 'Watch Out'; }).length), '', '8 to 12 weeks') +
      kpi('Zero demand', fmt.int(base.filter(isZero).length), '', 'Zero velocity → WOI null, No Sales Data') +
      kpi('Missing snapshot', fmt.int(base.filter(isMissing).length), '', 'No stock row in source domain') +
      '</div>';
    html += '<div class="dh-callout info">Snapshot evidence only: the exported master is a single synthetic snapshot (seed 42, 40 SKUs). WOI = stock / (L3M qty / 4.33); zero velocity yields NULL WOI and a No Sales Data flag rather than a floored denominator. Negative stock, negative demand, missing snapshot, zero velocity, zero stock and fractional velocity are kept as separate flags.</div>';
    var alerts = ['OOS Risk', 'Healthy', 'Watch Out', 'Critical'];
    var alertCounts = alerts.map(function (a) { return { label: a, value: base.filter(function (r) { return r[dom.alert] === a; }).length, color: a === 'OOS Risk' ? PALETTE[5] : a === 'Healthy' ? PALETTE[0] : a === 'Critical' ? PALETTE[2] : PALETTE[4] }; });
    var byBrand = sortedEntries(groupBy(base, function (r) { return r.brand; }), function (rr) { return mean(rr.map(function (r) { return r[dom.woi]; })); }).map(function (e) { return { label: e.key, value: e.value }; });
    var bySegment = sortedEntries(groupBy(base, function (r) { return r.segment; }), function (rr) { return sum(rr, function (r) { return r[dom.stock]; }); }).map(function (e) { return { label: e.key, value: e.value }; });
    // channel stock mix for the filtered base (sum across all four domains)
    var mix = [{ label: 'WHS', value: sum(base, function (r) { return r.whs_stock_qty; }) }, { label: 'DB', value: sum(base, function (r) { return r.db_stock_qty; }) }, { label: 'MT', value: sum(base, function (r) { return r.mt_store_stock_qty; }) }, { label: 'GT', value: sum(base, function (r) { return r.gt_store_stock_qty; }) }];
    var sel = selSku ? data.records.filter(function (r) { return r.sku_code === selSku; })[0] : null;
    var detailHtml = sel ? '<div class="dh-detail"><h5>' + esc(sel.sku_code + ' · ' + sel.brand + ' · ' + sel.segment) + '</h5><div class="dh-detail-grid">' +
      DOMAINS.map(function (d) {
        return '<div><dt>' + esc(d.label) + '</dt><dd>' + esc('stock ' + fmt.int(sel[d.stock]) + ' · vel ' + Number(sel[d.vel]).toFixed(2) + '/wk · WOI ' + fmt.wks(sel[d.woi]) + ' · ' + sel[d.alert] + ' · ' + sel[d.flag]) + '</dd></div>';
      }).join('') +
      '<div><dt>L3M sell-in MT+GT</dt><dd>' + esc(fmt.int(sel.l3m_si_mt_gt_qty)) + '</dd></div>' +
      '<div><dt>L3M sell-out MT</dt><dd>' + esc(fmt.int(sel.l3m_so_mt_qty)) + '</dd></div>' +
      '<div><dt>L3M sell-out GT</dt><dd>' + esc(fmt.int(sel.l3m_so_gt_qty)) + '</dd></div>' +
      '<div><dt>L3M sell-through GT</dt><dd>' + esc(fmt.int(sel.l3m_st_gt_qty)) + '</dd></div>' +
      '<div><dt>Snapshots</dt><dd>' + esc('WHS ' + sel.has_whs_snapshot + ' · DB ' + sel.has_db_snapshot + ' · MT ' + sel.has_mt_snapshot + ' · GT ' + sel.has_gt_store_snapshot + ' · velocity ' + sel.has_velocity_snapshot) + '</dd></div>' +
      '</div></div>' : '<div class="dh-empty">Select a SKU row to drill down into all domains, flags and snapshot coverage.</div>';
    html += '<div class="dh-grid">' +
      panel('Alert status mix · ' + dom.id.toUpperCase(), 'WOI bands: <4 OOS Risk · 4–8 Healthy · 8–12 Watch Out · >12 Critical', DH.barChart(alertCounts.map(function (a) { return a.label; }), alertCounts.map(function (a) { return a.value; }), { yFmt: fmt.int, tipFmt: fmt.int, label: 'Alert status distribution' })) +
      panel('Avg WOI by brand', 'mean of ' + dom.woi, DH.hBars(byBrand, { fmt: function (v) { return fmt.wks(v); } })) +
      panel('Stock by segment', dom.stock + ' · sum', DH.hBars(bySegment, { fmt: fmt.int })) +
      panel('Channel stock mix', 'all domains · filtered SKU set', DH.hBars(mix, { fmt: fmt.int })) +
      panel('Risk summary → SKU detail', 'click a row', tableHost('pb-risk', { id: 'pb-risk' }), 'wide') +
      panel('SKU drill-down', selSku || 'no SKU selected', detailHtml, 'wide') +
      panel('Methodology & reconciliation', 'WOI parity with source repo', '<p class="dh-note" style="margin:0">' + esc(data.meta.woi_note) + '<br>Reconciliation in filtered slice: L3M sell-in MT+GT = ' + esc(fmt.int(totalL3mSi)) + ' units; L3M sell-out GT = ' + esc(fmt.int(totalL3m)) + ' units. Channel stock sums: WHS ' + esc(fmt.int(mix[0].value)) + ' · DB ' + esc(fmt.int(mix[1].value)) + ' · MT ' + esc(fmt.int(mix[2].value)) + ' · GT ' + esc(fmt.int(mix[3].value)) + '.</p>') +
      '</div>';
    var riskRows = base.map(function (r) {
      return { sku_code: r.sku_code, brand: r.brand, segment: r.segment, stock: r[dom.stock], velocity: r[dom.vel], woi: r[dom.woi], alert: r[dom.alert], flag: r[dom.flag], snap: r[dom.snap] };
    });
    ctx.tables.push(['pb-risk', {
      id: 'pb-risk', label: 'Risk summary', pageSize: 10, csvName: 'stock-risk-summary', clickable: true,
      rowKey: function (r) { return r.sku_code; }, selectedKey: function (r) { return r.sku_code === selSku; }, onRow: function (sku) { ctx.setState({ sku: sku }); },
      columns: [
        { key: 'sku_code', label: 'SKU' }, { key: 'brand', label: 'Brand' }, { key: 'segment', label: 'Segment' },
        { key: 'stock', label: 'Stock', num: true, format: fmt.int }, { key: 'velocity', label: 'Weekly velocity', num: true, format: function (v) { return Number(v).toFixed(2); } },
        { key: 'woi', label: 'WOI', num: true, format: fmt.wks }, { key: 'alert', label: 'Alert', html: true, format: function (v) { return chip(v, v === 'Healthy' ? 'good' : v === 'OOS Risk' ? 'bad' : 'warn'); } },
        { key: 'flag', label: 'Risk flag' }, { key: 'snap', label: 'Snapshot', format: function (v) { return v ? 'Yes' : 'Missing'; } }
      ],
      rows: riskRows
    }]);
    return html;
  };

  /* ============================ CREDIT RISK ============================ */
  views['credit:main'] = function (ctx) {
    var data = ctx.data, meta = data.meta;
    var thr = ctx.state.threshold == null ? 0.5 : Number(ctx.state.threshold);
    var costFn = ctx.state.costFn == null ? meta.cost_false_negative : Number(ctx.state.costFn);
    var costFp = ctx.state.costFp == null ? meta.cost_false_positive : Number(ctx.state.costFp);
    var preds = data.predictions;
    var tp = 0, tn = 0, fp = 0, fn = 0, pos = 0, neg = 0, predPos = 0;
    preds.forEach(function (p) {
      var pred = p.y_proba >= thr ? 1 : 0;
      if (p.y_true === 1) pos++; else neg++;
      if (pred === 1) predPos++;
      if (pred === 1 && p.y_true === 1) tp++; else if (pred === 0 && p.y_true === 0) tn++; else if (pred === 1 && p.y_true === 0) fp++; else fn++;
    });
    var precision = predPos ? tp / predPos : null, recall = pos ? tp / pos : null;
    var f1 = precision != null && recall != null && (precision + recall) > 0 ? 2 * precision * recall / (precision + recall) : null;
    var cost = fn * costFn + fp * costFp;
    var totalCost = pos * costFn;
    var costSaved = totalCost - cost;
    var html = '<div class="dh-callout">Educational synthetic demonstration only — not a real lending decision system. Predictions and labels come from the exported synthetic test set (1,600 observations). Threshold metrics are recomputed live in the browser from those predictions.</div>';
    html += '<div class="dh-kpis">' +
      kpi('Test observations', fmt.int(preds.length), '', 'Synthetic holdout set') +
      kpi('Actual default rate', fmt.pct(pos / preds.length), '', 'positives / observations') +
      kpi('Predicted default rate', fmt.pct(predPos / preds.length), 'at threshold ' + thr.toFixed(2), 'predicted defaults / observations') +
      kpi('ROC AUC', fmt.num(meta.metrics.roc_auc), '', 'From artifacts/metrics.json') +
      kpi('PR AUC', fmt.num(meta.metrics.pr_auc), '', 'From artifacts/metrics.json') +
      kpi('Precision', fmt.pct(precision), '', 'TP / (TP + FP) at current threshold') +
      kpi('Recall', fmt.pct(recall), '', 'TP / (TP + FN) at current threshold') +
      kpi('F1', fmt.pct(f1), '', 'Harmonic mean at current threshold') +
      kpi('Hypothetical cost', fmt.int(cost), costSaved >= 0 ? 'saves ' + fmt.int(costSaved) + ' vs approve-all' : 'above approve-all ' + fmt.int(totalCost), 'FN × ' + costFn + ' + FP × ' + costFp) +
      '</div>';
    var slider = '<div class="dh-toolbar" style="margin-bottom:.2rem">' +
      '<label class="dh-field"><span>Decision threshold</span><input type="range" min="0.05" max="0.95" step="0.01" value="' + thr + '" data-dh-input="credit-threshold" aria-label="Decision threshold"><output>' + thr.toFixed(2) + '</output></label>' +
      '<label class="dh-field"><span>Cost per false negative</span><input type="number" min="0" step="1" value="' + costFn + '" data-dh-input="credit-costfn" aria-label="Cost per false negative"></label>' +
      '<label class="dh-field"><span>Cost per false positive</span><input type="number" min="0" step="1" value="' + costFp + '" data-dh-input="credit-costfp" aria-label="Cost per false positive"></label>' +
      '<div class="dh-toolbar-actions"><button class="dh-btn" type="button" data-dh-action="credit-reset">Reset to 0.50</button></div>' +
      '</div>';
    html += slider;
    html += '<div class="dh-grid">' +
      panel('ROC curve', 'TPR vs FPR · AUC ' + fmt.num(meta.metrics.roc_auc), (function () {
        var pts = data.roc.map(function (p) { return [p[0], p[1]]; });
        // current point
        var tpr = recall == null ? 0 : recall, fpr = neg ? fp / neg : 0;
        var cur = pts.filter(function (p) { return Math.abs(p[0] - fpr) < 0.02; })[0];
        return DH.lineChart([{ name: 'ROC', points: pts, color: PALETTE[0] }, { name: 'Chance', points: [[0, 0], [1, 1]], color: PALETTE[3], dash: true }], { yFmt: function (v) { return (v * 100).toFixed(0) + '%'; }, tipFmt: function (v) { return (v * 100).toFixed(1) + '%'; }, label: 'ROC curve' }) +
          '<p class="dh-note">At threshold ' + thr.toFixed(2) + ': TPR ' + fmt.pct(tpr, 1) + ' · FPR ' + fmt.pct(fpr, 1) + '.</p>';
      })()) +
      panel('Precision–Recall curve', 'PR AUC ' + fmt.num(meta.metrics.pr_auc), (function () {
        var pts = data.pr.map(function (p) { return [p[0], p[1]]; });
        return DH.lineChart([{ name: 'PR', points: pts, color: PALETTE[2] }], { yFmt: function (v) { return (v * 100).toFixed(0) + '%'; }, tipFmt: function (v) { return (v * 100).toFixed(1) + '%'; }, label: 'Precision recall curve' }) +
          '<p class="dh-note">At threshold ' + thr.toFixed(2) + ': precision ' + fmt.pct(precision, 1) + ' · recall ' + fmt.pct(recall, 1) + '.</p>';
      })()) +
      panel('Confusion matrix', 'threshold ' + thr.toFixed(2) + ' · n = ' + preds.length, '<div class="dh-confusion">' +
        '<span></span><span class="dh-cm-head">Predicted default</span><span class="dh-cm-head">Predicted ok</span>' +
        '<span class="dh-cm-row">Actual default</span><span class="dh-cm-cell dh-cm-tp">TP ' + fmt.int(tp) + '</span><span class="dh-cm-cell dh-cm-fn">FN ' + fmt.int(fn) + '</span>' +
        '<span class="dh-cm-row">Actual ok</span><span class="dh-cm-cell dh-cm-fp">FP ' + fmt.int(fp) + '</span><span class="dh-cm-cell dh-cm-tn">TN ' + fmt.int(tn) + '</span>' +
        '</div><p class="dh-note">TP + FN = ' + fmt.int(tp + fn) + ' actual defaults · FP + TN = ' + fmt.int(fp + tn) + ' actual non-defaults. Cells always sum to ' + fmt.int(preds.length) + '.</p>') +
      panel('Model comparison & calibration', 'from source repo artifacts', '<div class="dh-detail-grid">' +
        '<div><dt>Model</dt><dd>Logistic Regression (class_weight=balanced)</dd></div>' +
        '<div><dt>5-fold CV ROC AUC</dt><dd>' + esc(fmt.num(meta.metrics.cv_5fold_roc_auc_mean) + ' ± ' + fmt.num(meta.metrics.cv_5fold_roc_auc_std)) + '</dd></div>' +
        '<div><dt>Dummy baseline AUC</dt><dd>' + esc(fmt.num(meta.metrics.baseline_dummy_roc_auc)) + '</dd></div>' +
        '<div><dt>Brier score</dt><dd>' + esc(fmt.num(meta.metrics.brier_score)) + '</dd></div>' +
        '<div><dt>KS</dt><dd>' + esc(fmt.num(meta.metrics.ks)) + '</dd></div>' +
        '<div><dt>Test ROC AUC</dt><dd>' + esc(fmt.num(meta.metrics.roc_auc)) + '</dd></div>' +
        '<div><dt>Train / test</dt><dd>' + esc(fmt.int(meta.metrics.n_train) + ' / ' + fmt.int(meta.metrics.n_test)) + '</dd></div>' +
        '</div><p class="dh-note">Calibration bins (predicted vs actual default rate):</p>' + DH.hBars(data.calibration.map(function (c) { return { label: c.bin + ' (n=' + c.n + ')', value: c.actual }; }), { fmt: function (v) { return fmt.pct(v, 1); } }) +
        '<p class="dh-note">Predicted vs actual: ' + esc(data.calibration.map(function (c) { return c.bin + ' ' + fmt.pct(c.pred, 1) + '→' + fmt.pct(c.actual, 1); }).join(' · ')) + '</p>') +
      panel('Predicted risk distribution', 'risk bands from source repo', tableHost('cr-bands', { id: 'cr-bands' })) +
      panel('Threshold sensitivity table', 'source repo artifacts · reference only', tableHost('cr-thr', { id: 'cr-thr' }), 'wide') +
      panel('Top risk drivers', 'standardised coefficients · positive = higher default risk', DH.hBars(data.risk_drivers.map(function (d) { return { label: d.feature.replace(/^(cat__|num__)/, ''), value: d.coef, color: PALETTE[5] }; }), { fmt: function (v) { return Number(v).toFixed(3); } })) +
      panel('Top protective drivers', 'negative coefficients', DH.hBars(data.protective_drivers.map(function (d) { return { label: d.feature.replace(/^(cat__|num__)/, ''), value: d.coef, color: PALETTE[0] }; }), { fmt: function (v) { return Number(v).toFixed(3); } })) +
      '</div>';
    ctx.tables.push(['cr-bands', { id: 'cr-bands', label: 'Risk bands', pageSize: 6, search: false, csvName: 'credit-risk-bands', columns: [{ key: 'band', label: 'Predicted risk band' }, { key: 'loans', label: 'Loans', num: true, format: fmt.int }, { key: 'bad_rate', label: 'Actual bad rate', num: true, format: function (v) { return fmt.pct(v, 2); } }, { key: 'avg_score', label: 'Avg score', num: true, format: function (v) { return fmt.num(v); } }], rows: data.risk_bands }]);
    ctx.tables.push(['cr-thr', { id: 'cr-thr', label: 'Threshold sensitivity table', pageSize: 8, csvName: 'credit-threshold-sensitivity', columns: [{ key: 'threshold', label: 'Threshold', num: true, format: function (v) { return Number(v).toFixed(2); } }, { key: 'tp', label: 'TP', num: true, format: fmt.int }, { key: 'fp', label: 'FP', num: true, format: fmt.int }, { key: 'fn', label: 'FN', num: true, format: fmt.int }, { key: 'tn', label: 'TN', num: true, format: fmt.int }, { key: 'precision', label: 'Precision', num: true, format: function (v) { return fmt.pct(v, 1); } }, { key: 'recall', label: 'Recall', num: true, format: function (v) { return fmt.pct(v, 1); } }, { key: 'f1', label: 'F1', num: true, format: function (v) { return fmt.pct(v, 1); } }, { key: 'hypothetical_cost', label: 'Cost (source assumptions)', num: true, format: fmt.int }], rows: data.threshold_sensitivity }]);
    return html;
  };

  window.__DH_VIEWS = views;
  window.__DH_DOMAINS = DOMAINS;
})();
