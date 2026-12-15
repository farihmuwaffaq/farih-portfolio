
export type DashboardDef = {
  id: string; category: string; title: string; blurb: string;
  capabilities: string[]; stack: string[]; source: string; caseStudy: string; dataset: string;
  dataKey?: string; view: 'maleo' | 'nexus' | 'shopee' | 'powerbi' | 'credit';
  accent: string; preview: string;
};

export const dashboards: DashboardDef[] = [
  {
    id: 'maleo', category: 'Social Commerce', title: 'Maleo · Social Commerce Analytics',
    blurb: 'Executive, performance, creative, funnel, and pipeline views over a synthetic social-commerce warehouse.',
    capabilities: ['Executive KPIs', 'Product & creator performance', 'Creative matrix', 'Aggregate funnel', 'Pipeline snapshot'],
    stack: ['DuckDB', 'Python', 'Pandas', 'Synthetic generator'],
    source: 'https://github.com/farihmuwaffaq/maleo-data-analytics',
    caseStudy: '/work/analytics-automation',
    dataset: 'Synthetic · seed 42 · 666 content-day fact rows',
    dataKey: 'maleo.json', view: 'maleo', accent: '#0d6b48', preview: '/images/projects/maleo-dashboard-blueband.png',
  },
  {
    id: 'nexus', category: 'Business Intelligence', title: 'NEXUS · Governed BI Platform',
    blurb: 'Role-scoped sales analytics demonstrating governed metric selection, scope preview, and audit events.',
    capabilities: ['Role-scoped views', 'Sales trend & pacing', 'Channel/product performance', 'Scope preview', 'Audit examples'],
    stack: ['Google Apps Script', 'BigQuery (concept)', 'RBAC / RLS rules', 'Synthetic demo'],
    source: 'https://github.com/farihmuwaffaq/nexus-bi-platform',
    caseStudy: '/work/nexus-bi-platform',
    dataset: 'Synthetic · 10 order rows · 4 demo roles',
    dataKey: 'nexus.json', view: 'nexus', accent: '#0d6b48', preview: '/images/projects/nexus-bi-platform.png',
  },
  {
    id: 'shopee', category: 'Pricing Intelligence', title: 'Shopee · Commercial Pricing Intelligence',
    blurb: 'NPD price tracking across five channels with price gap, SRP deviation, anomalies, and SKU drill-down.',
    capabilities: ['Price matrix', 'Gap vs Shopee', 'SRP deviation', 'Anomaly rules', 'SKU detail'],
    stack: ['Google Apps Script', 'Python', 'Pandas', 'Streamlit (repo)'],
    source: 'https://github.com/farihmuwaffaq/shopee-pricing-tracker',
    caseStudy: '/work/shopee-pricing-tracker',
    dataset: 'Synthetic · 24 SKUs × 5 channels × 60 days',
    dataKey: 'shopee.json', view: 'shopee', accent: '#0d6b48', preview: '/images/projects/shopee-pricing-tracker.webp',
  },
  {
    id: 'powerbi', category: 'Inventory Intelligence', title: 'Stock Health · Inventory & WOI',
    blurb: 'Weeks-of-Inventory, alert bands, and explicit risk flags across warehouse, distributor, and MT store domains.',
    capabilities: ['WOI & alert bands', 'Risk flags', 'Channel stock', 'SKU drill-down', 'Zero-velocity handling'],
    stack: ['BigQuery SQL', 'DuckDB', 'Python', 'Power BI (design)'],
    source: 'https://github.com/farihmuwaffaq/powerbi-stock-model',
    caseStudy: '/work/stock-health-data-model',
    dataset: 'Synthetic · 40 SKUs · snapshot master',
    dataKey: 'powerbi.json', view: 'powerbi', accent: '#0d6b48', preview: '/images/projects/stock-health/stock-health-detail.png',
  },
  {
    id: 'credit', category: 'Credit Risk', title: 'Credit Risk · Loan Default Analysis',
    blurb: 'Synthetic credit-risk model evaluation with ROC/PR curves, calibration, and an interactive threshold cost simulator.',
    capabilities: ['Model metrics', 'ROC / PR curves', 'Threshold simulator', 'Calibration', 'Risk drivers'],
    stack: ['scikit-learn', 'Python', 'Synthetic generator', 'Logistic Regression'],
    source: 'https://github.com/farihmuwaffaq/credit-risk-loan-default-analysis',
    caseStudy: '/work/loan-default-model',
    dataset: 'Synthetic · 1,600 test observations',
    dataKey: 'credit.json', view: 'credit', accent: '#0d6b48', preview: '/images/projects/loan-default/model-evaluation.webp',
  },
];
