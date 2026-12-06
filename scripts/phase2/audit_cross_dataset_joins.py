"""Phase 2 Cross-Dataset Join, Integrity Revalidation, and ARI Evaluation Audit.

Strictly read-only against ICARE_REPO_PATH. Produces deterministic JSON output
in docs/data-audit/phase2/phase2_join_audit_raw.json.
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


def build_sef_tidy(sef_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    inc = sef_raw[sef_raw["source_sheet"] == "Income"].copy()
    exp = sef_raw[sef_raw["source_sheet"] == "Expenditures"].copy()

    tot_col = [c for c in exp.columns if c.endswith("| Total Expenditures")][0]
    comp_cols = [c for c in exp.columns if c.startswith("Expenditures | Expenditures") and c != tot_col]

    # Revalidate double-counting
    comp_sum = exp[comp_cols].sum(axis=1, skipna=True)
    blind_sum = exp[[c for c in exp.columns if c.startswith("Expenditures |")]].apply(
        pd.to_numeric, errors="coerce"
    ).sum(axis=1, skipna=True)
    max_diff = float((exp[tot_col] - comp_sum).abs().max())
    blind_ratio_median = float((blind_sum[exp[tot_col] > 0] / exp.loc[exp[tot_col] > 0, tot_col]).median())

    for d in (inc, exp):
        d["region_std"] = d["Region"].map(norm_region)
        d["province_norm"] = d["Province"].map(norm_name)
        d["lgu_norm"] = d["LGU Name"].map(norm_name)
        d["lgutype_std"] = d["LGU Type"].map(norm_lgutype)
        d["lgu_key"] = d["province_norm"] + "::" + d["lgu_norm"]
        d["lgu_key_typed"] = d["province_norm"] + "::" + d["lgu_norm"] + "::" + d["lgutype_std"]

    inc_dupes_key = int(inc.duplicated(subset=["fiscal_year", "lgu_key"]).sum())
    inc_dupes_typed = int(inc.duplicated(subset=["fiscal_year", "lgu_key_typed"]).sum())
    exp_dupes_key = int(exp.duplicated(subset=["fiscal_year", "lgu_key"]).sum())
    exp_dupes_typed = int(exp.duplicated(subset=["fiscal_year", "lgu_key_typed"]).sum())

    inc_sub = inc[
        [
            "fiscal_year", "Region", "region_std", "Province", "province_norm",
            "LGU Name", "lgu_norm", "LGU Type", "lgutype_std", "lgu_key", "lgu_key_typed",
            "Income | RPT Collections (SEF)",
        ]
    ].rename(columns={"Income | RPT Collections (SEF)": "rpt_sef"})

    exp_rename = {tot_col: "total_sef_exp"}
    for c in comp_cols:
        leaf = c.split(" | ")[-1]
        exp_rename[c] = leaf

    exp_sub = exp[["fiscal_year", "lgu_key_typed", tot_col] + comp_cols].rename(columns=exp_rename)

    tidy = inc_sub.merge(exp_sub, on=["fiscal_year", "lgu_key_typed"], how="outer", indicator=True)
    merge_counts = {str(k): int(v) for k, v in tidy["_merge"].value_counts().items()}
    tidy = tidy.drop(columns=["_merge"])

    info = {
        "raw_rows": int(len(sef_raw)),
        "income_rows": int(len(inc)),
        "expenditure_rows": int(len(exp)),
        "total_vs_12comp_max_abs_diff_php": max_diff,
        "blind_sum_to_true_total_median_ratio": round(blind_ratio_median, 4),
        "inc_dupes_on_year_lgu_key": inc_dupes_key,
        "inc_dupes_on_year_lgu_key_typed": inc_dupes_typed,
        "exp_dupes_on_year_lgu_key": exp_dupes_key,
        "exp_dupes_on_year_lgu_key_typed": exp_dupes_typed,
        "income_expenditure_merge_counts": merge_counts,
        "tidy_rows": int(len(tidy)),
        "unique_lgu_key_typed": int(tidy["lgu_key_typed"].nunique()),
        "unique_lgu_key": int(tidy["lgu_key"].nunique()),
    }
    return tidy, info


def audit_sre(sre_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    # Identify TOTAL/GRAND rows properly (excluding legitimate Bacolod-Kalawi (Bacolod Grande))
    lgu_str = sre_raw["LGU NAME"].astype(str)
    is_total_row = (
        lgu_str.str.strip().str.upper().isin(["TOTAL", "GRAND TOTAL", "SUB-TOTAL", "SUBTOTAL"])
        | lgu_str.str.contains(r"\bTOTAL\b", case=False, na=False)
    )
    total_rows_sample = sre_raw[is_total_row][["fiscal_year", "REGION", "PROVINCE", "LGU NAME"]].to_dict(orient="records")

    # Unit scaling check across all 3 eras (1992-1999, 2000-2008, 2009-2025)
    era_checks = {}
    for label, y0, y1 in [("1992_1999", 1992, 1999), ("2000_2008", 2000, 2008), ("2009_2025", 2009, 2025)]:
        sub = sre_raw[(sre_raw["fiscal_year"] >= y0) & (sre_raw["fiscal_year"] <= y1) & (~is_total_row)]
        # find most populated numeric-looking income column
        best_col, best_cnt, best_med = None, 0, None
        for c in sub.columns:
            if c in ("fiscal_year", "source_file", "source_units", "REGION", "PROVINCE", "LGU NAME", "LGU TYPE"):
                continue
            if any(k in c.lower() for k in ["total", "income", "receipt", "tax", "ira", "allotment"]):
                s_num = pd.to_numeric(sub[c], errors="coerce")
                cnt = int(s_num.notna().sum())
                if cnt > best_cnt:
                    best_cnt = cnt
                    best_col = c
                    best_med = float(s_num.median()) if cnt > 0 else None
        era_checks[label] = {
            "rows": int(len(sub)),
            "declared_source_units": sorted(sub["source_units"].dropna().unique().tolist()),
            "sample_col": best_col,
            "nonnull_count": best_cnt,
            "median_raw_value": round(best_med, 2) if best_med is not None else None,
        }

    sre_09 = sre_raw[(sre_raw["fiscal_year"] >= 2009) & (~is_total_row)].copy()
    sre_09["region_std"] = sre_09["REGION"].map(norm_region)
    sre_09["province_norm"] = sre_09["PROVINCE"].map(norm_name)
    sre_09["lgu_norm"] = sre_09["LGU NAME"].map(norm_name)
    sre_09["lgutype_std"] = sre_09["LGU TYPE"].map(norm_lgutype)
    sre_09["lgu_key"] = sre_09["province_norm"] + "::" + sre_09["lgu_norm"]
    sre_09["lgu_key_typed"] = sre_09["province_norm"] + "::" + sre_09["lgu_norm"] + "::" + sre_09["lgutype_std"]

    # Extract key numeric columns for 2009-2025
    col_sef_rpt = "CURRENT OPERATING INCOME | LOCAL SOURCES | TAX REVENUE | Real Property Tax | Special Education Fund"
    col_gf_rpt = "CURRENT OPERATING INCOME | LOCAL SOURCES | TAX REVENUE | Real Property Tax | General Fund"
    col_tcoi = "CURRENT OPERATING INCOME | TOTAL CURRENT OPERATING INCOME | TOTAL EXTERNAL SOURCES | Total Non-Tax Revenue | Total"
    sre_09["sre_sef_rpt"] = pd.to_numeric(sre_09[col_sef_rpt], errors="coerce") if col_sef_rpt in sre_09.columns else np.nan
    sre_09["sre_gf_rpt"] = pd.to_numeric(sre_09[col_gf_rpt], errors="coerce") if col_gf_rpt in sre_09.columns else np.nan
    sre_09["sre_tcoi"] = pd.to_numeric(sre_09[col_tcoi], errors="coerce") if col_tcoi in sre_09.columns else np.nan

    info = {
        "raw_rows": int(len(sre_raw)),
        "total_or_subtotal_rows_dropped": int(is_total_row.sum()),
        "total_rows_sample": total_rows_sample[:10],
        "era_unit_checks": era_checks,
        "rows_2009_2025": int(len(sre_09)),
        "dupes_2009_2025_on_year_lgu_key": int(sre_09.duplicated(subset=["fiscal_year", "lgu_key"]).sum()),
        "dupes_2009_2025_on_year_lgu_key_typed": int(sre_09.duplicated(subset=["fiscal_year", "lgu_key_typed"]).sum()),
        "unique_lgu_key_typed_2009_2025": int(sre_09["lgu_key_typed"].nunique()),
    }
    return sre_09, info


def audit_ari(ari_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    # Check exact dupes and units by year
    exact_dupes = int(ari_raw.duplicated().sum())
    ari = ari_raw.drop_duplicates().copy()
    ari["region_std"] = ari["REGION"].map(norm_region)
    ari["province_norm"] = ari["PROVINCE"].map(norm_name)
    ari["lgu_norm"] = ari["LGU NAME"].map(norm_name)
    ari["lgutype_std"] = ari["LGU TYPE"].map(norm_lgutype)
    ari["lgu_key"] = ari["province_norm"] + "::" + ari["lgu_norm"]
    ari["lgu_key_typed"] = ari["province_norm"] + "::" + ari["lgu_norm"] + "::" + ari["lgutype_std"]

    # Identify key ARI columns
    ari_col = [c for c in ari.columns if "annual regular income" in c.lower() or c.strip().upper() == "ARI"]
    lsr_col = [c for c in ari.columns if "total locally sourced" in c.lower() or c.lower().endswith("| total locally sourced revenue")]
    nta_col = [c for c in ari.columns if "national tax allotment" in c.lower() or "internal revenue allotment" in c.lower()]
    rpt_col = [c for c in ari.columns if "real property tax" in c.lower()]
    inc_class_col = [c for c in ari.columns if "income class" in c.lower()]

    # Check actual scale of ARI by year (using first matching ARI/LSR/RPT column)
    scale_col = ari_col[0] if ari_col else (rpt_col[0] if rpt_col else None)
    medians_by_year = {}
    if scale_col:
        s_num = pd.to_numeric(ari[scale_col], errors="coerce")
        medians_by_year = {
            str(int(k)): round(float(v), 2)
            for k, v in s_num.groupby(ari["fiscal_year"]).median().dropna().items()
        }
        ari["ari_main"] = s_num
    if rpt_col:
        ari["ari_gf_rpt"] = pd.to_numeric(ari[rpt_col[0]], errors="coerce")
    if lsr_col:
        ari["ari_lsr"] = pd.to_numeric(ari[lsr_col[0]], errors="coerce")

    inc_class_cov = {}
    if inc_class_col:
        c = inc_class_col[0]
        inc_class_cov = {
            str(int(k)): int(v)
            for k, v in ari.groupby("fiscal_year")[c].apply(lambda s: s.notna().sum()).items()
        }

    info = {
        "raw_rows": int(len(ari_raw)),
        "exact_duplicate_rows": exact_dupes,
        "dedup_rows": int(len(ari)),
        "dupes_on_year_lgu_key": int(ari.duplicated(subset=["fiscal_year", "lgu_key"]).sum()),
        "dupes_on_year_lgu_key_typed": int(ari.duplicated(subset=["fiscal_year", "lgu_key_typed"]).sum()),
        "unique_lgu_key_typed": int(ari["lgu_key_typed"].nunique()),
        "matched_cols": {
            "ari": ari_col[:3],
            "lsr": lsr_col[:3],
            "nta": nta_col[:3],
            "rpt": rpt_col[:3],
            "income_class": inc_class_col[:3],
        },
        "scale_check_col": scale_col,
        "scale_medians_by_year": medians_by_year,
        "income_class_nonnull_by_year": inc_class_cov,
    }
    return ari, info


def join_stats(left: pd.DataFrame, right: pd.DataFrame, key_cols: list[str], label: str) -> dict[str, Any]:
    l_dedup = left.drop_duplicates(subset=key_cols)
    r_dedup = right.drop_duplicates(subset=key_cols)
    m = l_dedup[key_cols].merge(r_dedup[key_cols], on=key_cols, how="outer", indicator=True)
    counts = {str(k): int(v) for k, v in m["_merge"].value_counts().items()}
    both = counts.get("both", 0)
    left_only = counts.get("left_only", 0)
    right_only = counts.get("right_only", 0)
    return {
        "pair": label,
        "key_cols": key_cols,
        "left_rows_raw": int(len(left)),
        "right_rows_raw": int(len(right)),
        "left_unique_keys": int(len(l_dedup)),
        "right_unique_keys": int(len(r_dedup)),
        "matched_both": both,
        "left_only_unmatched": left_only,
        "right_only_unmatched": right_only,
        "left_match_rate_pct": round(both / len(l_dedup) * 100, 2) if len(l_dedup) else 0.0,
        "right_match_rate_pct": round(both / len(r_dedup) * 100, 2) if len(r_dedup) else 0.0,
    }


def main() -> None:
    icare_root = Path(os.environ.get("ICARE_REPO_PATH", "")).expanduser()
    if not icare_root.exists():
        print(f"ERROR: ICARE_REPO_PATH missing or invalid: {icare_root}", file=sys.stderr)
        sys.exit(1)

    sef_raw = pd.read_parquet(icare_root / "data/LGF/SEF/lgu_sef_2009_2025.parquet")
    sre_raw = pd.read_parquet(icare_root / "data/LGF/SRE/lgu_finance_1992_2025.parquet")
    ari_raw = pd.read_parquet(icare_root / "data/LGF/ARI/lgu_ari_2009_2025.parquet")
    pov_inc = pd.read_parquet(icare_root / "data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.parquet")
    pov_typ = pd.read_parquet(icare_root / "data/PSA/Poverty/Poverty_Typology_UrbanRural_Macro/prov_poverty_typology_urban_rural_2018_2023.parquet")
    reg_ed = pd.read_parquet(icare_root / "data/PSA/Education/Region_Basic_Ed/region_basic_ed_2004_2023.parquet")
    reg_ll = pd.read_parquet(icare_root / "data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.parquet")

    sef_tidy, sef_info = build_sef_tidy(sef_raw)
    sre_09, sre_info = audit_sre(sre_raw)
    ari, ari_info = audit_ari(ari_raw)

    # Cross-dataset joins (2009-2025 and FY2023)
    joins = {
        "sef_vs_sre_2009_2025": join_stats(sef_tidy, sre_09, ["fiscal_year", "lgu_key_typed"], "SEF <-> SRE (2009-2025)"),
        "sef_vs_sre_2023": join_stats(sef_tidy[sef_tidy["fiscal_year"] == 2023], sre_09[sre_09["fiscal_year"] == 2023], ["fiscal_year", "lgu_key_typed"], "SEF <-> SRE (FY2023)"),
        "sef_vs_ari_2009_2025": join_stats(sef_tidy, ari, ["fiscal_year", "lgu_key_typed"], "SEF <-> ARI (2009-2025)"),
        "sef_vs_ari_2023": join_stats(sef_tidy[sef_tidy["fiscal_year"] == 2023], ari[ari["fiscal_year"] == 2023], ["fiscal_year", "lgu_key_typed"], "SEF <-> ARI (FY2023)"),
        "ari_vs_sre_2009_2025": join_stats(ari, sre_09, ["fiscal_year", "lgu_key_typed"], "ARI <-> SRE (2009-2025)"),
        "ari_vs_sre_2023": join_stats(ari[ari["fiscal_year"] == 2023], sre_09[sre_09["fiscal_year"] == 2023], ["fiscal_year", "lgu_key_typed"], "ARI <-> SRE (FY2023)"),
    }

    # Value cross-validation: SEF rpt_sef vs SRE sre_sef_rpt (FY2023)
    m_sef_sre_23 = sef_tidy[sef_tidy["fiscal_year"] == 2023].merge(
        sre_09[sre_09["fiscal_year"] == 2023][["lgu_key_typed", "sre_sef_rpt", "sre_gf_rpt", "sre_tcoi"]],
        on="lgu_key_typed",
        how="inner",
    )
    both_valid = m_sef_sre_23.dropna(subset=["rpt_sef", "sre_sef_rpt"])
    pct_diff = ((both_valid["rpt_sef"] - both_valid["sre_sef_rpt"]).abs() / both_valid["rpt_sef"].replace(0, np.nan)) * 100
    sef_sre_val_check = {
        "matched_fy2023_rows": int(len(m_sef_sre_23)),
        "both_nonnull_sef_rpt": int(len(both_valid)),
        "exact_match_within_1php": int(((both_valid["rpt_sef"] - both_valid["sre_sef_rpt"]).abs() <= 1.0).sum()),
        "within_1pct_count": int((pct_diff <= 1.0).sum()),
        "median_abs_pct_diff": round(float(pct_diff.median()), 4) if pct_diff.notna().any() else None,
        "corr_pearson": round(float(both_valid["rpt_sef"].corr(both_valid["sre_sef_rpt"])), 6),
    }

    # Value cross-validation: ARI GF RPT vs SRE GF RPT (FY2023)
    m_ari_sre_23 = ari[ari["fiscal_year"] == 2023].merge(
        sre_09[sre_09["fiscal_year"] == 2023][["lgu_key_typed", "sre_gf_rpt", "sre_tcoi"]],
        on="lgu_key_typed",
        how="inner",
    )
    ari_sre_val_check = {}
    if "ari_gf_rpt" in m_ari_sre_23.columns:
        v = m_ari_sre_23.dropna(subset=["ari_gf_rpt", "sre_gf_rpt"])
        ratio = (v["ari_gf_rpt"] / v["sre_gf_rpt"].replace(0, np.nan)).dropna()
        ari_sre_val_check = {
            "matched_fy2023_rows": int(len(m_ari_sre_23)),
            "both_nonnull_gf_rpt": int(len(v)),
            "median_ratio_ari_over_sre": round(float(ratio.median()), 6) if len(ratio) else None,
            "corr_pearson": round(float(v["ari_gf_rpt"].corr(v["sre_gf_rpt"])), 6) if len(v) else None,
        }

    # Poverty typology 2023 province-to-SEF FY2023 mapping
    typ23 = pov_typ[
        (pov_typ["fiscal_year"] == 2023) & (pov_typ["poverty_cluster_group"].notna())
    ].copy()
    typ23["prov_norm"] = typ23["geo_name"].map(norm_name)

    sef23 = sef_tidy[sef_tidy["fiscal_year"] == 2023].copy()
    sef23_prov_match = sef23.merge(
        typ23[["prov_norm", "geo_name", "geo_level", "poverty_cluster_group", "cluster_fam_pov_pct", "cv_2023_reliability_bracket"]].drop_duplicates(subset=["prov_norm"]),
        left_on="province_norm",
        right_on="prov_norm",
        how="left",
    )
    unmatched_sef23_provs = (
        sef23_prov_match[sef23_prov_match["poverty_cluster_group"].isna()]
        .groupby(["Region", "Province", "lgutype_std"])
        .size()
        .reset_index(name="lgu_count")
        .to_dict(orient="records")
    )

    # Check 6-cluster definitions in typ23
    cluster_defs = {}
    for g, grp in typ23.groupby("poverty_cluster_group"):
        cluster_defs[str(int(g))] = {
            "unit_count_2023": int(len(grp)),
            "min_fam_pov_pct": round(float(grp["cluster_fam_pov_pct"].min()), 2),
            "max_fam_pov_pct": round(float(grp["cluster_fam_pov_pct"].max()), 2),
            "sample_provinces": sorted(grp["geo_name"].tolist())[:6],
        }

    # Regional crosswalk check across SEF, Basic Ed, Learning Literacy, Poverty Incidence
    sef_regs = sorted(sef_tidy["region_std"].unique().tolist())
    ed_regs = sorted(reg_ed[reg_ed["is_national_total"] == 0]["region"].map(norm_region).unique().tolist())
    ll_regs = sorted(reg_ll[reg_ll["is_national_total"] == 0]["region"].map(norm_region).unique().tolist())
    pov_regs = sorted(pov_inc[pov_inc["geo_level"] == "Region"]["region"].map(norm_region).unique().tolist())

    out = {
        "sef_revalidation": sef_info,
        "sre_revalidation": sre_info,
        "ari_revalidation": ari_info,
        "cross_dataset_joins": joins,
        "value_cross_validation": {
            "sef_vs_sre_fy2023_rpt_sef": sef_sre_val_check,
            "ari_vs_sre_fy2023_gf_rpt": ari_sre_val_check,
        },
        "poverty_typology_2023_audit": {
            "typ23_clustered_units": int(len(typ23)),
            "cluster_definitions_2023": cluster_defs,
            "sef23_total_lgus": int(len(sef23)),
            "sef23_matched_to_cluster": int(sef23_prov_match["poverty_cluster_group"].notna().sum()),
            "sef23_unmatched_to_cluster": int(sef23_prov_match["poverty_cluster_group"].isna().sum()),
            "sef23_match_rate_pct": round(float(sef23_prov_match["poverty_cluster_group"].notna().mean() * 100), 2),
            "unmatched_breakdown": unmatched_sef23_provs,
        },
        "regional_crosswalk": {
            "sef_regions_std": sef_regs,
            "basic_ed_regions_std": ed_regs,
            "learning_literacy_regions_std": ll_regs,
            "poverty_regions_std": pov_regs,
            "common_17_regions": sorted(list(set(sef_regs) & set(ed_regs) & set(ll_regs) & set(pov_regs))),
        },
    }

    out_path = Path("docs/data-audit/phase2/phase2_join_audit_raw.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
