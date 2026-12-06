"""Phase 2 SEF Indicator, Composite Score Sensitivity, Poverty-Cluster Peer Benchmarking,
and Preliminary Empirical Findings Audit.

Strictly read-only against ICARE_REPO_PATH. Produces deterministic JSON output
in docs/data-audit/phase2/phase2_empirical_audit_raw.json.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


def norm_name(s: Any) -> str:
    if pd.isna(s):
        return ""
    txt = str(s).lower().strip()
    txt = re.sub(r"\bcity of\b", "", txt)
    txt = re.sub(r"\bmunicipality of\b", "", txt)
    txt = txt.replace("sto.", "santo").replace("sta.", "santa")
    txt = re.sub(r"[^a-z0-9 ]", " ", txt)
    return re.sub(r"\s+", " ", txt).strip()


def norm_region(s: Any) -> str:
    if pd.isna(s):
        return ""
    txt = str(s).strip()
    mapping = {
        "MIMAROPA Region": "Region IV-B",
        "MIMAROPA": "Region IV-B",
        "Region IV-B": "Region IV-B",
        "ARMM": "BARMM",
        "BARMM": "BARMM",
    }
    return mapping.get(txt, txt)


def norm_lgutype(s: Any) -> str:
    if pd.isna(s):
        return ""
    txt = str(s).strip().lower()
    if txt.startswith("mun"):
        return "Municipality"
    if txt.startswith("cit"):
        return "City"
    if txt.startswith("prov"):
        return "Province"
    return txt.title()


def admin_score(overhead_pct: pd.Series) -> pd.Series:
    # 100 at <=10%, linear decline 10-30%, 0 at >=30%
    s = 100.0 * (30.0 - overhead_pct) / 20.0
    return s.clip(lower=0.0, upper=100.0)


def summarize_series(s: pd.Series) -> dict[str, Any]:
    v = s.dropna()
    if len(v) == 0:
        return {"n": 0}
    return {
        "n": int(len(v)),
        "mean": round(float(v.mean()), 2),
        "median": round(float(v.median()), 2),
        "p25": round(float(v.quantile(0.25)), 2),
        "p75": round(float(v.quantile(0.75)), 2),
        "iqr": round(float(v.quantile(0.75) - v.quantile(0.25)), 2),
        "min": round(float(v.min()), 2),
        "max": round(float(v.max()), 2),
    }


def main() -> None:
    icare_root = Path(os.environ.get("ICARE_REPO_PATH", "")).expanduser()
    if not icare_root.exists():
        print(f"ERROR: ICARE_REPO_PATH invalid: {icare_root}", file=sys.stderr)
        sys.exit(1)

    sef_raw = pd.read_parquet(icare_root / "data/LGF/SEF/lgu_sef_2009_2025.parquet")
    pov_typ = pd.read_parquet(icare_root / "data/PSA/Poverty/Poverty_Typology_UrbanRural_Macro/prov_poverty_typology_urban_rural_2018_2023.parquet")
    reg_ed = pd.read_parquet(icare_root / "data/PSA/Education/Region_Basic_Ed/region_basic_ed_2004_2023.parquet")
    reg_ll = pd.read_parquet(icare_root / "data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.parquet")

    # Build clean tidy SEF
    inc = sef_raw[sef_raw["source_sheet"] == "Income"].copy()
    exp = sef_raw[sef_raw["source_sheet"] == "Expenditures"].copy()
    tot_col = [c for c in exp.columns if c.endswith("| Total Expenditures")][0]
    comp_cols = [c for c in exp.columns if c.startswith("Expenditures | Expenditures") and c != tot_col]

    for d in (inc, exp):
        d["region_std"] = d["Region"].map(norm_region)
        d["province_norm"] = d["Province"].map(norm_name)
        d["lgu_norm"] = d["LGU Name"].map(norm_name)
        d["lgutype_std"] = d["LGU Type"].map(norm_lgutype)
        d["lgu_key_typed"] = d["province_norm"] + "::" + d["lgu_norm"] + "::" + d["lgutype_std"]

    inc_sub = inc[
        ["fiscal_year", "Region", "region_std", "Province", "province_norm", "LGU Name", "lgu_norm", "lgutype_std", "lgu_key_typed", "Income | RPT Collections (SEF)"]
    ].rename(columns={"Income | RPT Collections (SEF)": "rpt_sef"})

    exp_rename = {tot_col: "total_sef_exp"}
    for c in comp_cols:
        exp_rename[c] = c.split(" | ")[-1]
    exp_sub = exp[["fiscal_year", "lgu_key_typed", tot_col] + comp_cols].rename(columns=exp_rename)

    tidy = inc_sub.merge(exp_sub, on=["fiscal_year", "lgu_key_typed"], how="inner")

    # Core indicators
    tidy["unspent_proxy"] = tidy["rpt_sef"] - tidy["total_sef_exp"]
    tidy["direct_school_exp"] = (
        tidy["Elementary School"].fillna(0)
        + tidy["Secondary School"].fillna(0)
        + tidy["Education Subsidiary Services"].fillna(0)
    )
    tidy["gen_admin_exp"] = tidy["General Administration"].fillna(0)

    # Valid ratios (strictly guarding zero/negative denominators and negative numerators)
    tidy["has_neg_component"] = (
        (tidy["General Administration"] < 0)
        | (tidy["Elementary School"] < 0)
        | (tidy["Secondary School"] < 0)
        | (tidy["Education Subsidiary Services"] < 0)
        | (tidy["total_sef_exp"] < 0)
    )
    tidy["utilization_pct"] = np.where(
        (tidy["rpt_sef"] > 0) & (~tidy["has_neg_component"]),
        tidy["total_sef_exp"] / tidy["rpt_sef"] * 100.0,
        np.nan,
    )
    tidy["direct_school_share_pct"] = np.where(
        (tidy["total_sef_exp"] > 0) & (~tidy["has_neg_component"]),
        tidy["direct_school_exp"] / tidy["total_sef_exp"] * 100.0,
        np.nan,
    )
    tidy["admin_overhead_pct"] = np.where(
        (tidy["total_sef_exp"] > 0) & (~tidy["has_neg_component"]),
        tidy["gen_admin_exp"] / tidy["total_sef_exp"] * 100.0,
        np.nan,
    )
    tidy["util_comp"] = np.minimum(tidy["utilization_pct"], 100.0)
    tidy["admin_comp"] = admin_score(tidy["admin_overhead_pct"])
    tidy["sef_score"] = (
        0.40 * tidy["util_comp"]
        + 0.35 * tidy["direct_school_share_pct"].clip(0, 100)
        + 0.25 * tidy["admin_comp"]
    )

    # Multi-year national SEF totals (2018-2025)
    yearly_totals = {}
    for yr in range(2018, 2026):
        sub = tidy[tidy["fiscal_year"] == yr]
        coll = float(sub["rpt_sef"].sum())
        spent = float(sub["total_sef_exp"].sum())
        pos_unspent = float(sub.loc[sub["unspent_proxy"] > 0, "unspent_proxy"].sum())
        yearly_totals[str(yr)] = {
            "reporting_lgus": int(len(sub)),
            "total_rpt_sef_php": round(coll, 2),
            "total_sef_exp_php": round(spent, 2),
            "net_unspent_proxy_php": round(coll - spent, 2),
            "sum_positive_unspent_php": round(pos_unspent, 2),
            "aggregate_utilization_pct": round(spent / coll * 100.0, 2) if coll > 0 else None,
            "median_lgu_utilization_pct": round(float(sub["utilization_pct"].median()), 2),
        }

    # FY2023 Deep Dive (primary benchmark year aligned with 2023 PSA Poverty)
    s23 = tidy[tidy["fiscal_year"] == 2023].copy()
    comp_shares_23 = {}
    tot_exp_23 = float(s23["total_sef_exp"].sum())
    for c in [c.split(" | ")[-1] for c in comp_cols]:
        val = float(s23[c].sum())
        comp_shares_23[c] = {
            "total_php": round(val, 2),
            "share_of_total_exp_pct": round(val / tot_exp_23 * 100.0, 2) if tot_exp_23 > 0 else 0.0,
            "nonzero_lgus": int((s23[c] > 0).sum()),
            "neg_lgus": int((s23[c] < 0).sum()),
        }

    # Sensitivity analysis on SEF-Score weights (FY2023 computable LGUs)
    comp23 = s23.dropna(subset=["sef_score"]).copy()
    alt_equal = (comp23["util_comp"] + comp23["direct_school_share_pct"].clip(0, 100) + comp23["admin_comp"]) / 3.0
    alt_util_heavy = 0.50 * comp23["util_comp"] + 0.30 * comp23["direct_school_share_pct"].clip(0, 100) + 0.20 * comp23["admin_comp"]
    alt_direct_heavy = 0.30 * comp23["util_comp"] + 0.45 * comp23["direct_school_share_pct"].clip(0, 100) + 0.25 * comp23["admin_comp"]
    sensitivity = {
        "computable_lgus_fy2023": int(len(comp23)),
        "excluded_zero_or_null_exp_or_coll": int(len(s23) - len(comp23)),
        "spearman_vs_equal_weights": round(float(comp23["sef_score"].rank().corr(alt_equal.rank())), 4),
        "spearman_vs_util_heavy_50_30_20": round(float(comp23["sef_score"].rank().corr(alt_util_heavy.rank())), 4),
        "spearman_vs_direct_heavy_30_45_25": round(float(comp23["sef_score"].rank().corr(alt_direct_heavy.rank())), 4),
    }

    # Six-cluster poverty peer benchmarking (FY2023)
    typ23 = pov_typ[(pov_typ["fiscal_year"] == 2023) & (pov_typ["poverty_cluster_group"].notna())].copy()
    typ23["prov_norm"] = typ23["geo_name"].map(norm_name)
    s23_c = s23.merge(
        typ23[["prov_norm", "poverty_cluster_group", "cluster_fam_pov_pct", "cv_2023_reliability_bracket"]].drop_duplicates(subset=["prov_norm"]),
        left_on="province_norm",
        right_on="prov_norm",
        how="left",
    )

    cluster_bench = {}
    for g in sorted(s23_c["poverty_cluster_group"].dropna().unique()):
        sub = s23_c[s23_c["poverty_cluster_group"] == g]
        cluster_bench[f"cluster_{int(g)}"] = {
            "lgus_total": int(len(sub)),
            "lgus_with_valid_util": int(sub["utilization_pct"].notna().sum()),
            "lgus_with_sef_score": int(sub["sef_score"].notna().sum()),
            "total_rpt_sef_php": round(float(sub["rpt_sef"].sum()), 2),
            "total_sef_exp_php": round(float(sub["total_sef_exp"].sum()), 2),
            "utilization_pct": summarize_series(sub["utilization_pct"]),
            "direct_school_share_pct": summarize_series(sub["direct_school_share_pct"]),
            "admin_overhead_pct": summarize_series(sub["admin_overhead_pct"]),
            "sef_score": summarize_series(sub["sef_score"]),
            "cv_brackets": {str(k): int(v) for k, v in sub["cv_2023_reliability_bracket"].value_counts(dropna=False).items()},
        }
    # Also summarize unmatched (NCR + HUCs / special cities)
    unm = s23_c[s23_c["poverty_cluster_group"].isna()]
    cluster_bench["unmatched_ncr_or_special"] = {
        "lgus_total": int(len(unm)),
        "total_rpt_sef_php": round(float(unm["rpt_sef"].sum()), 2),
        "total_sef_exp_php": round(float(unm["total_sef_exp"].sum()), 2),
        "utilization_pct": summarize_series(unm["utilization_pct"]),
        "direct_school_share_pct": summarize_series(unm["direct_school_share_pct"]),
        "admin_overhead_pct": summarize_series(unm["admin_overhead_pct"]),
        "sef_score": summarize_series(unm["sef_score"]),
    }

    # Regional education & learning context + Regional FY2023 SEF rollup (17 standard regions)
    reg_sef23 = s23.groupby("region_std").agg(
        reporting_lgus=("lgu_key_typed", "count"),
        total_rpt_sef_php=("rpt_sef", "sum"),
        total_sef_exp_php=("total_sef_exp", "sum"),
        median_util_pct=("utilization_pct", "median"),
        median_sef_score=("sef_score", "median"),
    ).reset_index()
    reg_sef23["agg_util_pct"] = (reg_sef23["total_sef_exp_php"] / reg_sef23["total_rpt_sef_php"] * 100.0).round(2)

    ed22 = reg_ed[(reg_ed["is_national_total"] == 0) & (reg_ed["region"] != "NIR") & (reg_ed["fiscal_year"] == 2022)][
        ["region", "ner_elem_total", "ner_jhs_total", "ner_shs_total", "csr_elem_total", "csr_jhs_total", "schools_elem_public", "teachers_public_elem"]
    ].copy()
    ll21 = reg_ll[(reg_ll["is_national_total"] == 0) & (reg_ll["region"] != "NIR") & (reg_ll["fiscal_year"] == 2021)][
        ["region", "nat_g6_overall", "nat_g6_math", "nat_g6_english"]
    ].copy()
    ll22 = reg_ll[(reg_ll["is_national_total"] == 0) & (reg_ll["region"] != "NIR") & (reg_ll["fiscal_year"] == 2022)][
        ["region", "nat_g10_overall", "nat_g12_overall"]
    ].copy()
    ll24 = reg_ll[(reg_ll["is_national_total"] == 0) & (reg_ll["region"] != "NIR") & (reg_ll["fiscal_year"] == 2024)][
        ["region", "basic_lit_pct_total", "func_lit_pct_total", "func_lit_pct_male", "func_lit_pct_female"]
    ].copy()
    ll19 = reg_ll[(reg_ll["is_national_total"] == 0) & (reg_ll["region"] != "NIR") & (reg_ll["fiscal_year"] == 2019)][
        ["region", "func_lit_pct_total"]
    ].rename(columns={"func_lit_pct_total": "func_lit_2019_total"})

    reg_panel = (
        reg_sef23.merge(ed22, left_on="region_std", right_on="region", how="left")
        .merge(ll21, on="region", how="left")
        .merge(ll22, on="region", how="left")
        .merge(ll24, on="region", how="left")
        .merge(ll19, on="region", how="left")
    )

    out = {
        "yearly_sef_totals_2018_2025": yearly_totals,
        "fy2023_overview": {
            "reporting_lgus": int(len(s23)),
            "lgus_by_type": {str(k): int(v) for k, v in s23["lgutype_std"].value_counts().items()},
            "total_rpt_sef_php": round(float(s23["rpt_sef"].sum()), 2),
            "total_sef_exp_php": round(float(s23["total_sef_exp"].sum()), 2),
            "net_unspent_proxy_php": round(float(s23["unspent_proxy"].sum()), 2),
            "sum_positive_unspent_php": round(float(s23.loc[s23["unspent_proxy"] > 0, "unspent_proxy"].sum()), 2),
            "lgus_with_zero_rpt_sef": int((s23["rpt_sef"] == 0).sum()),
            "lgus_with_zero_exp": int((s23["total_sef_exp"] == 0).sum()),
            "lgus_with_rpt_gt0_and_exp_eq0": int(((s23["rpt_sef"] > 0) & (s23["total_sef_exp"] == 0)).sum()),
            "lgus_with_neg_component": int(s23["has_neg_component"].sum()),
            "lgus_util_lt_50pct": int((s23["utilization_pct"] < 50.0).sum()),
            "lgus_util_lt_70pct": int((s23["utilization_pct"] < 70.0).sum()),
            "lgus_util_gt_100pct": int((s23["utilization_pct"] > 100.0).sum()),
            "lgus_admin_gt_20pct": int((s23["admin_overhead_pct"] > 20.0).sum()),
            "lgus_admin_ge_30pct": int((s23["admin_overhead_pct"] >= 30.0).sum()),
            "lgus_admin_le_10pct": int((s23["admin_overhead_pct"] <= 10.0).sum()),
            "utilization_pct": summarize_series(s23["utilization_pct"]),
            "direct_school_share_pct": summarize_series(s23["direct_school_share_pct"]),
            "admin_overhead_pct": summarize_series(s23["admin_overhead_pct"]),
            "sef_score": summarize_series(s23["sef_score"]),
            "expenditure_composition_12_categories": comp_shares_23,
        },
        "sef_score_sensitivity_fy2023": sensitivity,
        "six_cluster_benchmarking_fy2023": cluster_bench,
        "regional_context_panel": json.loads(reg_panel.round(2).to_json(orient="records")),
    }

    out_path = Path("docs/data-audit/phase2/phase2_empirical_audit_raw.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
