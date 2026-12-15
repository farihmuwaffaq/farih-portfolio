export type DashboardDef = {
  id: string; category: string; title: string; blurb: string;
  capabilities: string[]; stack: string[]; source: string; caseStudy: string; dataset: string;
  dataKey?: string; view: 'maleo' | 'nexus' | 'shopee' | 'powerbi' | 'credit';
  accent: string; preview: string;
  definitions: { label: string; text: string }[];
};

export const dashboards: DashboardDef[] = [
  {
    id: 'maleo', category: 'Social Commerce', title: 'Maleo · Social Commerce Analytics',
    blurb: 'Explore GMV, conversion, and creative performance across brands, platforms, and creators.',
    capabilities: ['Executive KPIs', 'Product & creator performance', 'Creative matrix', 'Aggregate funnel', 'Pipeline snapshot'],
    stack: ['DuckDB', 'Python', 'Pandas', 'Synthetic generator'],
    source: 'https://github.com/farihmuwaffaq/maleo-data-analytics',
    caseStudy: '/work/analytics-automation',
    dataset: 'Synthetic · seed 42 · 666 content-day fact rows',
    dataKey: 'maleo.json', view: 'maleo', accent: '#0d6b48', preview: '/images/projects/maleo-dashboard-blueband.png',
    definitions: [
      { label: 'GMV', text: 'Sum of gross merchandise value across filtered fact rows.' },
      { label: 'CTR', text: 'product_clicks ÷ product_impressions, ratio of sums.' },
      { label: 'GPM', text: 'GMV per 1,000 views (gmv ÷ views × 1,000).' },
      { label: 'Conversion rate', text: 'orders ÷ product_clicks.' },
      { label: 'Funnel', text: 'Aggregate funnel only; buyers are not unique users.' },
    ],
  },
  {
    id: 'nexus', category: 'Business Intelligence', title: 'NEXUS · Governed BI Platform',
    blurb: 'Test role-scoped views, governed metric selection, scope preview, and audit events.',
    capabilities: ['Role-scoped views', 'Sales trend & pacing', 'Channel/product performance', 'Scope preview', 'Audit examples'],
    stack: ['Google Apps Script', 'BigQuery (concept)', 'RBAC / RLS rules', 'Synthetic demo'],
    source: 'https://github.com/farihmuwaffaq/nexus-bi-platform',
    caseStudy: '/work/nexus-bi-platform',
    dataset: 'Synthetic · 10 order rows · 4 demo roles',
    dataKey: 'nexus.json', view: 'nexus', accent: '#0d6b48', preview: '/images/projects/nexus-bi-platform.png',
    definitions: [
      { label: 'Net revenue', text: 'Sum of net_revenue (gross minus discount) within the role scope.' },
      { label: 'Gross revenue', text: 'Sum of gross_revenue within the role scope.' },
      { label: 'Units sold', text: 'Sum of qty within the role scope.' },
      { label: 'Role scope', text: 'Client-side simulation of RBAC/RLS; not backend authentication.' },
    ],
  },
  {
    id: 'shopee', category: 'Pricing Intelligence', title: 'Shopee · Commercial Pricing Intelligence',
    blurb: 'Compare prices across five channels, inspect gaps vs Shopee, and drill into SKU anomalies.',
    capabilities: ['Price matrix', 'Gap vs Shopee', 'SRP deviation', 'Anomaly rules', 'SKU detail'],
    stack: ['Google Apps Script', 'Python', 'Pandas', 'Streamlit (repo)'],
    source: 'https://github.com/farihmuwaffaq/shopee-pricing-tracker',
    caseStudy: '/work/shopee-pricing-tracker',
    dataset: 'Synthetic · 24 SKUs × 5 channels × 60 days',
    dataKey: 'shopee.json', view: 'shopee', accent: '#0d6b48', preview: '/images/projects/shopee-pricing-tracker.webp',
    definitions: [
      { label: 'Price gap', text: 'Channel price minus Shopee price, relative to Shopee.' },
      { label: 'SRP deviation', text: 'Price vs suggested retail price, using the source tolerance.' },
      { label: 'Anomaly rules', text: 'Low-price, extreme-low, and missing/zero rules from pricing_analytics.py.' },
    ],
  },
  {
    id: 'powerbi', category: 'Inventory Intelligence', title: 'Stock Health · Inventory & WOI',
    blurb: 'Inspect weeks-of-inventory, alert bands, and stock risk across warehouse and store domains.',
    capabilities: ['WOI & alert bands', 'Risk flags', 'Channel stock', 'SKU drill-down', 'Zero-velocity handling'],
    stack: ['BigQuery SQL', 'DuckDB', 'Python', 'Power BI (design)'],
    source: 'https://github.com/farihmuwaffaq/powerbi-stock-model',
    caseStudy: '/work/stock-health-data-model',
    dataset: 'Synthetic · 40 SKUs · snapshot master',
    dataKey: 'powerbi.json', view: 'powerbi', accent: '#0d6b48', preview: '/images/projects/stock-health/stock-health-detail.png',
    definitions: [
      { label: 'WOI', text: 'Weeks of inventory = stock ÷ average weekly sales; null when velocity is zero.' },
      { label: 'Alert bands', text: 'OOS Risk < 4 weeks; Healthy 4–8; Watch Out 8–12; Critical > 12; No Sales Data for zero velocity.' },
      { label: 'Snapshot', text: 'Static snapshot evidence from the source master, not live monitoring.' },
    ],
  },
  {
    id: 'credit', category: 'Credit Risk', title: 'Credit Risk · Loan Default Analysis',
    blurb: 'Explore model metrics, ROC/PR curves, calibration, and a threshold cost simulator.',
    capabilities: ['Model metrics', 'ROC / PR curves', 'Threshold simulator', 'Calibration', 'Risk drivers'],
    stack: ['scikit-learn', 'Python', 'Synthetic generator', 'Logistic Regression'],
    source: 'https://github.com/farihmuwaffaq/credit-risk-loan-default-analysis',
    caseStudy: '/work/loan-default-model',
    dataset: 'Synthetic · 1,600 test observations',
    dataKey: 'credit.json', view: 'credit', accent: '#0d6b48', preview: '/images/projects/loan-default/model-evaluation.webp',
    definitions: [
      { label: 'ROC AUC', text: 'Ranking performance of predicted default probability (0.5 = chance).' },
      { label: 'Threshold', text: 'Probability cutoff; loans at or above are predicted default.' },
      { label: 'Hypothetical cost', text: 'FP × cost_false_positive + FN × cost_false_negative; source assumptions 1 and 5.' },
      { label: 'Educational demo', text: 'Synthetic data only; not real borrower data or lending advice.' },
    ],
  },
];
