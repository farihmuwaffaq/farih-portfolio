# -*- coding: utf-8 -*-
"""Export precomputed website dashboard assets from released GitHub analytics projects.

Outputs JSON datasets into farih-portfolio/public/dashboard-data.
Uses synthetic data only. Re-runnable: python scripts/export_dashboard_data.py
"""
from __future__ import annotations
import json, math, os, pathlib, sys
import numpy as np
import pandas as pd

BASE = pathlib.Path(os.environ.get("DASHBOARD_SOURCE_ROOT", r"C:\Users\User\AppData\Local\Temp\opencode\audit-clones"))
OUT = pathlib.Path(__file__).resolve().parents[1] / "public" / "dashboard-data"
OUT.mkdir(parents=True, exist_ok=True)
NOW = "2026-12-15T06:44:20+00:00"

# ------------------------ maleo social commerce -----------------------------
M = BASE / "maleo-data-analytics"
fact = pd.read_csv(M / "data/synthetic/small/fact_content_performance.csv")
fact["date"] = pd.to_datetime(fact["date"])
content = pd.read_csv(M / "data/synthetic/small/dim_content.csv")
product = pd.read_csv(M / "data/synthetic/small/dim_product.csv")
cat = pd.read_csv(M / "data/synthetic/small/dim_product_category.csv")
brand = pd.read_csv(M / "data/synthetic/small/dim_brand.csv")
platform = pd.read_csv(M / "data/synthetic/small/dim_platform.csv")
creator = pd.read_csv(M / "data/synthetic/small/dim_creator.csv")
campaign = pd.read_csv(M / "data/synthetic/small/dim_campaign.csv")

fact = fact.merge(content[["content_id", "content_pillar", "content_type", "content_objective",
                           "template", "caption_tonality", "footage_category", "is_paid"]], on="content_id", how="left")
fact = fact.merge(product[["product_id", "product_name", "category_id"]], on="product_id", how="left")
fact = fact.merge(cat.rename(columns={"category_name": "product_category"}), on="category_id", how="left")
fact = fact.merge(brand.rename(columns={"brand_name": "brand"}), on="brand_id", how="left")
fact = fact.merge(platform.rename(columns={"platform": "platform_name"}), on="platform_id", how="left")
fact = fact.merge(creator.rename(columns={"creator_name": "creator"}), on="creator_id", how="left")
fact = fact.merge(campaign.rename(columns={"campaign_name": "campaign"}), on="campaign_id", how="left")
fact["is_paid_label"] = fact["is_paid"].map({False: "Organic", True: "Paid"})

pipeline = json.loads((M / "docs/benchmarks/pipeline_small.json").read_text(encoding="utf-8"))
quality = json.loads((M / "docs/benchmarks/quality_small.json").read_text(encoding="utf-8"))
orchestrator = json.loads((M / "docs/benchmarks/orchestrator_small.json").read_text(encoding="utf-8"))
bench = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (M / "docs/benchmarks").glob("pipeline_*.json")}

cols = ["content_id", "date", "brand", "platform_name", "creator", "product_id", "product_name", "campaign",
        "content_pillar", "content_type", "content_objective", "product_category", "template",
        "caption_tonality", "footage_category", "is_paid_label", "views", "product_impressions",
        "product_clicks", "orders", "buyers", "units_sold", "gmv", "revenue", "refunds",
        "engagement_total", "completed_views", "video_duration_sec", "watch_time_sec"]
mf = fact[[c for c in cols if c in fact.columns]].copy()
mf["date"] = mf["date"].dt.strftime("%Y-%m-%d")
for c in mf.select_dtypes(include=["float64"]).columns:
    mf[c] = mf[c].round(2)

maleo = {
    "meta": {
        "source_repo": "https://github.com/farihmuwaffaq/maleo-data-analytics",
        "commit_sha": "25081ae87a10059044a4cadb843db20198c0b6b0",
        "dataset": "data/synthetic/small",
        "scale": "small",
        "rows_fact": int(len(fact)),
        "rows_content": int(fact["content_id"].nunique()),
        "seed": 42,
        "synthetic": True,
        "generated_at": NOW,
        "quality_status": "PASS" if all(c.get("passed") for c in quality) else "FAIL",
        "quality_checks": quality,
        "pipeline": pipeline,
        "orchestrator": orchestrator,
        "benchmarks": bench,
    },
    "filters": {
        "date_min": fact["date"].min().strftime("%Y-%m-%d"),
        "date_max": fact["date"].max().strftime("%Y-%m-%d"),
        "brands": sorted(fact["brand"].dropna().unique().tolist()),
        "platforms": sorted(fact["platform_name"].dropna().unique().tolist()),
        "categories": sorted(fact["product_category"].dropna().unique().tolist()),
        "pillars": sorted(fact["content_pillar"].dropna().unique().tolist()),
        "content_types": sorted(fact["content_type"].dropna().unique().tolist()),
        "campaigns": sorted(fact["campaign"].dropna().unique().tolist()),
        "creators": sorted(fact["creator"].dropna().unique().tolist()),
        "paid_options": ["All", "Organic", "Paid"],
    },
    "records": mf.to_dict(orient="records"),
}
(OUT / "maleo.json").write_text(json.dumps(maleo, separators=(",", ":")), encoding="utf-8")

# ------------------------ nexus governed bi ---------------------------------
N = BASE / "nexus-bi-platform"
sales = pd.read_csv(N / "sample_data/fact_sales.csv")
sales["order_date"] = pd.to_datetime(sales["order_date"])
dq = pd.read_csv(N / "sample_data/dq_scorecard.csv")
nexus = {
    "meta": {
        "source_repo": "https://github.com/farihmuwaffaq/nexus-bi-platform",
        "commit_sha": "4b6ecc619d35f47280d282eb2ad33f44cd916bf9",
        "synthetic": True,
        "generated_at": NOW,
        "disclaimer": "Role selector is a client-side simulation. The original NEXUS backend enforces RBAC/RLS server-side; this static demo only demonstrates the expected visible scope.",
    },
    "roles": [
        {"email": "admin@example.com", "label": "Administrator", "desc": "ALL scope, full permissions", "permissions": ["explore", "sql", "auditlog", "usermgmt"]},
        {"email": "analyst@example.com", "label": "Business Analyst", "desc": "Brand A + Shopee scope", "permissions": ["explore", "sql"]},
        {"email": "manager@example.com", "label": "Regional Manager", "desc": "Brand A,B regional scope", "permissions": ["explore"]},
        {"email": "viewer@example.com", "label": "Read-only Viewer", "desc": "Brand B, no explore", "permissions": []},
    ],
    "scope_map": {
        "admin@example.com": {"brand": ["Brand A", "Brand B"], "channel": ["Shopee", "TikTok Shop", "Tokopedia", "Lazada"]},
        "analyst@example.com": {"brand": ["Brand A"], "channel": ["Shopee"]},
        "manager@example.com": {"brand": ["Brand A", "Brand B"], "channel": ["Shopee", "TikTok Shop", "Tokopedia", "Lazada"]},
        "viewer@example.com": {"brand": ["Brand B"], "channel": []},
    },
    "metrics": [
        {"id": "net_revenue", "label": "Net Revenue", "definition": "Gross revenue minus discount (governed metric: off_si_value proxy)."},
        {"id": "gross_revenue", "label": "Gross Revenue", "definition": "Sum of gross_revenue before discount."},
        {"id": "qty", "label": "Units Sold", "definition": "Sum of order quantity."},
    ],
    "dq_scorecard": dq.to_dict(orient="records"),
    "audit_examples": [
        {"time": "2026-12-15T08:00:00Z", "email": "analyst@example.com", "action": "QUERY category_offline_performance", "object": "Shopee", "result": "2 rows, 12ms"},
        {"time": "2026-12-15T08:01:00Z", "email": "manager@example.com", "action": "QUERY category_offline_performance", "object": "ALL", "result": "4 rows, 14ms"},
        {"time": "2026-12-15T08:02:00Z", "email": "viewer@example.com", "action": "QUERY category_offline_performance", "object": "Brand B", "result": "PERMISSION_DENIED"},
        {"time": "2026-12-15T08:03:00Z", "email": "admin@example.com", "action": "PROBE unauthorized_metric SECRET_REVENUE", "object": "ALL", "result": "FIELD_NOT_ALLOWED"},
    ],
    "records": sales.rename(columns={"order_date": "date"}).assign(date=sales["order_date"].dt.strftime("%Y-%m-%d")).to_dict(orient="records"),
}
(OUT / "nexus.json").write_text(json.dumps(nexus, separators=(",", ":")), encoding="utf-8")

# ------------------------ shopee pricing ------------------------------------
S = BASE / "shopee-pricing-tracker"
sys.path.insert(0, str(S / "analytics"))
import pricing_analytics as pa
npd = pa.load_npd_daily(S / "data/npd_daily_demo.csv")
track = pa.load_tracking(S / "data/tracking_product_demo.csv")
latest = pa.latest_prices(npd)
gaps = pa.price_gap_vs_shopee(latest)
srp = pa.srp_compliance(track)
anomalies = pa.price_anomalies(gaps)

dates = sorted(npd["date"].dt.strftime("%Y-%m-%d").unique().tolist())
channels = sorted(npd["Channel"].dropna().unique().tolist())
skus = sorted(npd["SKU"].dropna().unique().tolist())
di = {d: i for i, d in enumerate(dates)}
ci = {c: i for i, c in enumerate(channels)}
si = {s: i for i, s in enumerate(skus)}
cells = [[di[r.date.strftime("%Y-%m-%d")], ci[r.Channel], si[r.SKU], int(round(r.price))] for r in npd.itertuples()]

def recs(df):
    out = df.copy()
    if "date" in out.columns:
        out["date"] = pd.to_datetime(out["date"]).dt.strftime("%Y-%m-%d")
    for c in out.select_dtypes(include=["float64"]).columns:
        out[c] = out[c].round(4)
    return out.to_dict(orient="records")

shopee = {
    "meta": {
        "source_repo": "https://github.com/farihmuwaffaq/shopee-pricing-tracker",
        "commit_sha": "ec30e3a440670e021f618ad3bfc8367cc090fadc",
        "synthetic": True,
        "generated_at": NOW,
        "freshness_date": dates[-1],
        "date_min": dates[0],
        "date_max": dates[-1],
        "rules": pa.ANOMALY_RULES,
        "srp_tolerance": 0.02,
    },
    "products": track[["SKU", "Product Name", "Brand", "Category", "Target SRP", "Shopee Price", "Watsons Price", "Guardian Price", "Sociolla Price", "Status"]].to_dict(orient="records"),
    "latest": recs(latest),
    "gaps": recs(gaps),
    "srp": recs(srp),
    "anomalies": recs(anomalies),
    "daily": {"dates": dates, "channels": channels, "skus": skus, "cells": cells},
}
(OUT / "shopee.json").write_text(json.dumps(shopee, separators=(",", ":")), encoding="utf-8")

# ------------------------ powerbi stock health ------------------------------
P = BASE / "powerbi-stock-model"
stock = pd.read_parquet(P / "data/stock_health_master.parquet")
sj = stock.copy()
for c in sj.columns:
    if sj[c].dtype == "bool":
        sj[c] = sj[c].astype(int)
    elif "woi" in c or "velocity" in c:
        sj[c] = sj[c].round(2)
    elif sj[c].dtype in ("float64", "int64"):
        sj[c] = sj[c].fillna(0).round(0).astype(int)
sj = sj.replace({np.nan: None})
powerbi = {
    "meta": {
        "source_repo": "https://github.com/farihmuwaffaq/powerbi-stock-model",
        "commit_sha": "dcf24e66e6c0feb6b4b7cf03cd12b9a41584f545",
        "synthetic": True,
        "generated_at": NOW,
        "snapshot_only": True,
        "woi_note": "WOI = stock / (L3M_qty / 4.33). Zero velocity yields NULL WOI and No Sales Data flag, not a floored denominator.",
        "bands": {"OOS Risk": "< 4 weeks", "Healthy": "4 to 8 weeks", "Watch Out": "8 to 12 weeks", "Critical": "> 12 weeks", "No Sales Data": "zero velocity"},
    },
    "records": sj.to_dict(orient="records"),
}
(OUT / "powerbi.json").write_text(json.dumps(powerbi, separators=(",", ":")), encoding="utf-8")

# ------------------------ credit risk ---------------------------------------
X = BASE / "ID-X-Partners-Data-Scientist-Project-Based-Internship"
metrics = json.loads((X / "artifacts/metrics.json").read_text(encoding="utf-8"))
preds = pd.read_csv(X / "artifacts/test_predictions.csv")
thr = pd.read_csv(X / "artifacts/threshold_sensitivity.csv")
rb = pd.read_csv(X / "artifacts/risk_bands.csv")


def curve_points(y, s, kind="roc"):
    order = np.argsort(-s)
    y = y[order]; s = s[order]
    tp = np.cumsum(y); fp = np.cumsum(1 - y)
    P = y.sum(); N = len(y) - P
    if kind == "roc":
        tpr = np.concatenate([[0], tp / P]); fpr = np.concatenate([[0], fp / N])
        idx = np.linspace(0, len(tpr) - 1, 120).astype(int)
        return [[round(float(fpr[i]), 4), round(float(tpr[i]), 4)] for i in idx]
    precision = tp / np.maximum(tp + fp, 1)
    recall = tp / P
    idx = np.linspace(0, len(recall) - 1, 120).astype(int)
    return [[round(float(recall[i]), 4), round(float(precision[i]), 4)] for i in idx]


y = preds["y_true"].to_numpy()
p = preds["y_proba"].to_numpy()
# calibration bins (deciles of predicted probability)
bins = np.linspace(0, 1, 11)
cal = []
for i in range(10):
    m = (p >= bins[i]) & (p < bins[i + 1] if i < 9 else p <= bins[i + 1])
    if m.sum() > 0:
        cal.append({"bin": f"{int(bins[i]*100)}-{int(bins[i+1]*100)}%", "pred": round(float(p[m].mean()), 4),
                    "actual": round(float(y[m].mean()), 4), "n": int(m.sum())})

credit = {
    "meta": {
        "source_repo": "https://github.com/farihmuwaffaq/credit-risk-loan-default-analysis",
        "commit_sha": "2b3b7e122e4593402cf999e03b1229d9926f5be8",
        "synthetic": True,
        "generated_at": NOW,
        "disclaimer": "Synthetic demonstration only; not a real lending decision system.",
        "cost_false_negative": metrics["cost_assumptions"]["cost_false_negative"],
        "cost_false_positive": metrics["cost_assumptions"]["cost_false_positive"],
        "metrics": {k: v for k, v in metrics.items() if k not in ["top_risk_drivers", "top_protective_drivers", "risk_bands"]},
    },
    "predictions": preds[["y_true", "y_proba"]].round(4).to_dict(orient="records"),
    "threshold_sensitivity": thr.round(4).to_dict(orient="records"),
    "risk_bands": rb.round(4).to_dict(orient="records"),
    "roc": curve_points(y, p, "roc"),
    "pr": curve_points(y, p, "pr"),
    "calibration": cal,
    "risk_drivers": metrics.get("top_risk_drivers", []),
    "protective_drivers": metrics.get("top_protective_drivers", []),
}
(OUT / "credit.json").write_text(json.dumps(credit, separators=(",", ":")), encoding="utf-8")

for f in OUT.glob("*.json"):
    print(f.name, f.stat().st_size)
print("done")

