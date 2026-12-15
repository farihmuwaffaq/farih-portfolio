---
title: Stock Health & Inventory WOI Data Model
slug: stock-health-data-model
summary: Designed a governed BigQuery reporting layer that consolidates warehouse, distributor, and modern-trade stock across channels, then computes weeks-of-inventory, alert bands, and action plans for a commercial stock-health dashboard.
evidenceType: Professional Experience
organization: Skintific
industry: Beauty and personal care (e-commerce)
role: Data Analyst
timeline: 2026—present
tools: [Google BigQuery, SQL, Power BI, Looker Studio, Google Sheets]
categories: [Business Intelligence, Commercial & Operations]
featured: false
coverImage: /images/projects/stock-health/stock-health.webp
coverAlt: Stock health dashboard showing WOI distribution by brand and warehouse alert status mix on synthetic demo data
confidential: true
confidentialityNote: The company and channel names are shown with permission. GCP project IDs, dataset references, and operating figures are replaced with placeholders; the dashboard views use synthetic demo data.
evidenceStatus: SYNTHETIC DATA
evidenceNote: The production model is BigQuery SQL and documentation; the bundled dashboard views use synthetic demo data and placeholders.
assumptionsConstraints:
  - Stock is reported per SKU and stock domain (warehouse, GT distributor, MT store, GT store).
  - Weeks-of-inventory uses a 4.33-week month and L3M movement as the demand rate.
  - Modern-trade store stock is aligned across the three core accounts (Watsons, Guardian, Sociolla) before WOI is computed.
decisionLog:
  - decision: Pre-aggregate each stock domain before joining to the product master.
    why: Joining raw movement rows to stock rows multiplies rows (M×N) and overstates stock.
  - decision: Align MT store stock and in-transit quantities across the three core accounts.
    why: Mixed account sets make WOI and alert status inconsistent across channels.
  - decision: Encode alert bands and action plans in the reporting view, not in the dashboard.
    why: Every consumer of the model gets the same status thresholds and action wording.
dictionary:
  - term: WOI (Weeks of Inventory)
    definition: Stock quantity divided by average weekly movement (L3M quantity / 4.33).
  - term: Alert band
    definition: Status bucket derived from WOI — OOS Risk, Healthy, Watch Out, or Critical.
  - term: L3M
    definition: Last three months of sell-in, sell-through, or sell-out quantity.
  - term: MT / GT
    definition: Modern Trade (retail chains) and General Trade (distributor / traditional retail).
outcomes: [Replaced manual stock checks with a governed reporting layer, Made WOI and alert status consistent across stock domains, Added action plans so each alert maps to a next step]
keyContributions:
  - Built BigQuery views for summary, latest, reconciled, historical, and warehouse L3M stock layers.
  - Ported the WOI and alert logic to a local DuckDB model with synthetic data and tests.
  - Documented the pipeline, dashboard setup, and visual blueprint for Power BI and Looker Studio.
relatedAssets:
  - { label: Repository (sanitized SQL and docs), type: repository, href: https://github.com/farihmuwaffaq/powerbi-stock-model, available: true }
  - { label: WOI distribution by brand (synthetic demo), type: image, href: /images/projects/stock-health/stock-health.webp, available: true, note: Local DuckDB port rendered in a Streamlit dashboard using synthetic data }
  - { label: SKU alert detail (synthetic demo), type: image, href: /images/projects/stock-health/stock-health-detail.webp, available: true, note: Local DuckDB port rendered in a Streamlit dashboard using synthetic data }
---
## Snapshot

Stock health was tracked across four separate domains — warehouse, GT distributor, modern-trade store, and GT store — each with its own feed. I built a governed reporting layer in BigQuery that brings them into one SKU-level view, computes weeks-of-inventory, and turns that into alert bands and action plans for the commercial team.

## The situation

The business needed one answer to a recurring question: which SKUs are at risk of going out of stock, and which are overstocked? Stock lived in different places and moved through warehouse, distributor, and store channels at different speeds.

## The problem

- Stock feeds arrived at different grains; joining raw movement to stock rows multiplied rows and overstated stock.
- Modern-trade store stock was only consistent when the three core accounts (Watsons, Guardian, Sociolla) were aligned.
- Alert thresholds and action wording lived in spreadsheets, so different reports disagreed.

## My responsibility

- Designed the layered view structure: raw → latest → reconciled → summary.
- Wrote the WOI, alert-band, and action-plan logic in SQL.
- Documented the pipeline and the Power BI / Looker Studio dashboard setup.

## Approach

- Pre-aggregated each stock domain to SKU level before joining to the product master, avoiding row multiplication.
- Split MT stock into offline, online, and in-transit quantities, then summed the three core accounts for WOI.
- Encoded alert bands per domain in the reporting view (WHS: OOS Risk < 4 weeks, Healthy ≤ 8, Watch Out ≤ 12, Critical > 12; GT DB and MT use their own thresholds).
- Added a stock-exchange status when warehouse stock is OOS Risk while distributor stock is Critical.

## Technical patterns

- **Layered marts.** Each layer is independently auditable and can be materialized on a schedule.
- **View-level business rules.** Alert bands and action plans live in SQL, so every consumer gets the same logic.
- **Local verification.** The WOI and alert logic is ported to DuckDB over synthetic data with pytest checks and a Streamlit dashboard.

## Outcome

The reporting layer gave the commercial team a single SKU-level stock view with consistent WOI, alert status, and action plans. The sanitized SQL, documentation, and a local DuckDB verification port are published in the linked repository.

## What I learned

A stock dashboard is only as good as its grain. The hardest part was not the WOI formula — it was making sure each domain was aggregated to the same grain before it was joined, and that every alert mapped to a concrete next step.
