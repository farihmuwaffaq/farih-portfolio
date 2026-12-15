import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const [hub, workPage, app, views, dataFiles] = await Promise.all([
  readFile(new URL('../src/components/DashboardHub.astro', import.meta.url), 'utf8'),
  readFile(new URL('../src/pages/work/index.astro', import.meta.url), 'utf8'),
  readFile(new URL('../public/js/dashboard-app.js', import.meta.url), 'utf8'),
  readFile(new URL('../public/js/dashboard-views.js', import.meta.url), 'utf8'),
  Promise.all(['maleo', 'nexus', 'shopee', 'powerbi', 'credit'].map(async (n) => {
    const p = new URL(`../public/dashboard-data/${n}.json`, import.meta.url);
    await access(p);
    return [n, JSON.parse(await readFile(p, 'utf8'))];
  })).then(Object.fromEntries),
]);

// Component contract
assert.match(hub, /data-dashboard-hub/, 'dashboard hub root must exist');
assert.match(hub, /data-dh-selector/, 'selector grid must exist');
assert.match(hub, /data-dh-workspace/, 'workspace must exist');
assert.match(hub, /data-dh-catalog/, 'catalog JSON must be injected');
assert.match(hub, /dashboard-hub\.js/, 'hub script must load');
assert.match(hub, /<dialog[^>]*data-dh-workspace/, 'workspace must be a modal dialog');
assert.match(hub, /data-dh-back/, 'back-to-dashboards control must exist');
assert.match(hub, /data-dh-close/, 'close control must exist');
assert.match(hub, /data-dh-expand/, 'expand/fullscreen control must exist');
assert.match(hub, /data-dh-defs/, 'metric definitions area must exist');
assert.match(hub, /Synthetic demo/, 'launcher cards must show synthetic demo indicator');
assert.doesNotMatch(hub, /<script[^>]+src="\/js\/dashboard-/, 'dashboard scripts must not be statically loaded');
assert.match(hub, /createElement\('script'\)/, 'dashboard scripts must be lazy-loaded');
assert.match(app, /showModal\(\)/, 'workspace must open as modal');
assert.match(app, /savedScroll/, 'scroll position must be saved/restored');
assert.match(app, /closeDialog/, 'workspace must support closing');
assert.match(workPage, /<DashboardHub \/>/, 'hub must render inside existing work page');
assert.match(workPage, /id="dashboard-lab"/, 'existing Dashboard Lab anchor preserved');
assert.doesNotMatch(workPage, /import .*DashboardHub.*from '\.\.\/\.\.\/layouts/, 'hub must not alter layout');
assert.match(app, /popstate/, 'browser back/forward must be handled');
assert.match(app, /history\.pushState/, 'deep-link state must push history');
assert.match(app, /data-dh-filter/, 'filters must be wired');
assert.match(views, /nexus-role/, 'NEXUS role selector must exist');
assert.match(views, /credit-threshold/, 'credit threshold slider must exist');
assert.match(views, /Aggregate funnel only/, 'funnel must not claim unique-user funnel');
assert.match(views, /client-side simulation/i, 'NEXUS must be labelled simulation');
assert.match(views, /Educational synthetic demonstration/, 'credit risk must be labelled educational');
assert.match(views, /Snapshot evidence only/, 'powerbi snapshot must be labelled snapshot');
assert.doesNotMatch(hub, /https?:\/\/(?!github\.com|www\.farihmuwaffaq\.my\.id)/, 'no unexpected external hosts');

// Data metadata contract
for (const [name, data] of Object.entries(dataFiles)) {
  assert.equal(data.meta.synthetic, true, `${name} must be flagged synthetic`);
  assert.ok(data.meta.source_repo.includes('github.com/farihmuwaffaq/'), `${name} must carry source repo`);
  assert.match(data.meta.commit_sha, /^[0-9a-f]{40}$/, `${name} must carry source commit SHA`);
  assert.ok(data.meta.generated_at, `${name} must carry generation timestamp`);
}

// Maleo reconciliation vs source CSV sums (from repo: 5945397711 GMV / 5516607206 revenue / 28549 orders)
const maleo = dataFiles.maleo.records;
const sum = (k) => maleo.reduce((s, r) => s + (Number(r[k]) || 0), 0);
assert.equal(sum('gmv'), 5945397711, 'maleo GMV must reconcile with source fact table');
assert.equal(sum('revenue'), 5516607206, 'maleo revenue must reconcile');
assert.equal(sum('orders'), 28549, 'maleo orders must reconcile');
assert.equal(sum('product_clicks'), 411704, 'maleo clicks must reconcile');
assert.equal(sum('product_impressions'), 6158452, 'maleo impressions must reconcile');
const ctr = sum('product_clicks') / sum('product_impressions');
assert.ok(Math.abs(ctr - 0.06685) < 0.0001, 'CTR must be ratio-of-sums');
assert.ok(maleo.every((r) => r.is_paid_label === 'Organic' || r.is_paid_label === 'Paid'), 'paid/organic labels must be populated');

// Shopee reconciliation
const shopee = dataFiles.shopee;
assert.equal(shopee.daily.cells.length, 7200, 'shopee daily cells = 24 SKUs x 5 channels x 60 days');
assert.equal(shopee.products.length, 24, 'shopee product registry size');
assert.ok(shopee.anomalies.length >= 1, 'shopee anomalies exported');
assert.equal(shopee.latest.length, 120, 'shopee latest snapshot rows');

// PowerBI reconciliation
const pbi = dataFiles.powerbi.records;
assert.equal(pbi.length, 40, 'powerbi 40 SKUs');
assert.ok(pbi.some((r) => r.whs_alert_status === 'OOS Risk'), 'powerbi alert statuses present');
assert.ok(pbi.every((r) => r.whs_woi == null || Number.isFinite(Number(r.whs_woi))), 'WOI numeric or null');

// Credit risk reconciliation
const credit = dataFiles.credit;
assert.equal(credit.predictions.length, 1600, 'credit 1600 test predictions');
let tp = 0, tn = 0, fp = 0, fn = 0;
for (const p of credit.predictions) {
  const pred = p.y_proba >= 0.5 ? 1 : 0;
  if (pred === 1 && p.y_true === 1) tp++;
  else if (pred === 0 && p.y_true === 0) tn++;
  else if (pred === 1 && p.y_true === 0) fp++;
  else fn++;
}
assert.deepEqual({ tn, fp, fn, tp }, credit.meta.metrics.confusion_matrix, 'confusion matrix must match metrics.json at 0.5');
assert.equal(credit.roc.length, 120, 'ROC curve exported');

// NEXUS reconciliation
assert.equal(dataFiles.nexus.records.length, 10, 'nexus 10 order rows');
assert.equal(dataFiles.nexus.roles.length, 4, 'nexus 4 roles');

console.log('Dashboard hub contract + data reconciliation passed.');
