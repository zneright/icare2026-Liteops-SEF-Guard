"""Deterministic Phase 4 Data Pipeline for SEF-Guard (Stage 1).

Reads external ICARE 2026 Parquet files strictly in read-only mode via ICARE_REPO_PATH,
enforces all locked Phase 3 methodology and data-integrity guards, and writes
deterministic, sorted JSON artifacts to data/processed/.

Analytical artifact files intentionally exclude volatile run timestamps so identical
inputs + identical configuration always yield byte-identical analytical hashes.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from backend.config import get_settings


SOURCE_REL_PATHS = {
    "lgu_sef_2009_2025": "data/LGF/SEF/lgu_sef_2009_2025.parquet",
    "lgu_finance_1992_2025": "data/LGF/SRE/lgu_finance_1992_2025.parquet",
    "prov_poverty_typology_urban_rural_2018_2023": "data/PSA/Poverty/Poverty_Typology_UrbanRural_Macro/prov_poverty_typology_urban_rural_2018_2023.parquet",
    "region_basic_ed_2004_2023": "data/PSA/Education/Region_Basic_Ed/region_basic_ed_2004_2023.parquet",
    "region_learning_literacy_2013_2024": "data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.parquet",
    "subnational_poverty_incidence_2018_2023": "data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.parquet",
}

# Verified Phase 3 province aliases (strictly limited to these 2 evidence-backed mappings)
VERIFIED_PROVINCE_ALIASES = {
    "mountain province": "mt province",
    "north cotabato": "cotabato",
}

OFFICIAL_CLUSTER_LABELS = {
    1: "Cluster 1 (>= 50.0% family poverty; poorest tier)",
    2: "Cluster 2 (40.0% - 49.9% family poverty)",
    3: "Cluster 3 (30.0% - 39.9% family poverty)",
    4: "Cluster 4 (20.0% - 29.9% family poverty)",
    5: "Cluster 5 (10.0% - 19.9% family poverty)",
    6: "Cluster 6 (< 10.0% family poverty; least poor tier)",
}

STANDARD_17_REGIONS = [
    "BARMM",
    "CAR",
    "NCR",
    "Region I",
    "Region II",
    "Region III",
    "Region IV-A",
    "Region IV-B",
    "Region IX",
    "Region V",
    "Region VI",
    "Region VII",
    "Region VIII",
    "Region X",
    "Region XI",
    "Region XII",
    "Region XIII",
]

NET_UNSPENT_WARNING = (
    "Current-year net difference proxy. Does not fully account for opening balances, "
    "carryovers, or timing differences. Not an audited closing cash balance."
)
PROVINCIAL_CONTEXT_WARNING = (
    "Provincial poverty context — not municipality-specific poverty measurement."
)
REGIONAL_GRAIN_WARNING = (
    "Strictly regional grain (17 standard regions). Do not infer municipality or LGU-level "
    "outcomes from regional statistics. Association does not establish causation."
)
FLEMMS_2024_WARNING = (
    "2024 FLEMMS functional literacy uses revised PSA comprehension criteria and is presented "
    "cross-sectionally only; do not compare raw 2019-to-2024 level differences."
)
GA_CONCENTRATION_WARNING = (
    "Exploratory reporting-granularity flag (>=95% booked under General Administration). "
    "Likely reflects lump-sum BLGF LIFT reporting rather than proven administrative overhead; "
    "verify disaggregated DILG FDP Form 11 records before administrative action."
)
CARRYOVER_WARNING = (
    "Values above 100% are retained because BLGF SEF sheets omit opening balances and LGUs "
    "legally draw down prior-year SEF carryovers."
)

# Verified World Bank April 2024 v2 national contextual figures (P179209) — strictly national-only
WORLD_BANK_NATIONAL_CONTEXT = {
    "source_id": "wb_phl_learning_poverty_brief_apr2024_v2",
    "source_organization": "World Bank Group (EduAnalytics) & UNESCO Institute for Statistics (UIS)",
    "title": "Philippines Learning Poverty Brief — April 2024, Version 2",
    "document_id": "P179209",
    "official_url": (
        "https://documents1.worldbank.org/curated/en/099090524085540633/pdf/"
        "P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf"
    ),
    "geographic_grain": "National (Philippines) vs. EAP / LMC benchmarks",
    "national_context_only": True,
    "joined_to_lgu_records": False,
    "disclosure_status": "PENDING_USER_DISCORD_DISCLOSURE",
    "indicators": {
        "learning_poverty_pct": {
            "all": 91.0,
            "boys": 92.0,
            "girls": 90.0,
            "reference_period": "Pre-COVID composite (2019 SEA-PLM + 2017 UIS ANER)",
            "benchmarks": "+56 pp worse than EAP; +30 pp worse than LMC",
        },
        "learning_deprivation_pct": {
            "all_table1": 90.4,
            "all_narrative": 90.0,
            "boys": 91.7,
            "girls": 89.2,
            "reference_period": "2019 (Grade 5 SEA-PLM, GLAD harmonization)",
            "benchmarks": "+57 pp worse than EAP; +32 pp worse than LMC",
        },
        "schooling_deprivation_pct": {
            "all": 5.0,
            "boys": 5.1,
            "girls": 4.8,
            "reference_period": "2017 (UIS Primary ANER)",
            "benchmarks": "+3 pp worse than EAP; -3 pp better than LMC",
        },
        "human_capital_index": {
            "all": 0.52,
            "boys": 0.49,
            "girls": 0.54,
            "reference_period": "EdStats / WDI as of April 2024 brief",
        },
        "learning_adjusted_years_of_schooling": {
            "all": 7.5,
            "boys": 7.2,
            "girls": 7.8,
            "reference_period": "EdStats / WDI as of April 2024 brief",
        },
        "primary_expenditure_per_child_ppp_usd": {
            "all": 988,
            "unit": "constant PPP$",
            "reference_period": "2022 (UIS share-of-GDP method)",
            "benchmarks": "74% below EAP average; 19% above LMC average",
        },
    },
    "limitations": [
        "National-level context only; never assign 91% Learning Poverty to regions or LGUs.",
        "Pre-COVID learning baseline (2019 SEA-PLM + 2017 UIS ANER); does not represent 2026 conditions.",
        "Indicators span different reference years (2017, 2019, 2022) and are not a simultaneous observation.",
        "USD 988 constant PPP$ is total government primary spending per child, not LGU SEF spending.",
    ],
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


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


def apply_verified_province_alias(prov_norm: str) -> str:
    return VERIFIED_PROVINCE_ALIASES.get(prov_norm, prov_norm)


def normalize_sre_amount(raw_value: Any, fiscal_year: int) -> tuple[float | None, str]:
    """Era-specific SRE unit normalization (verified in Phase 2).

    - 1992-2008: stored in PHP Millions -> multiply by 1,000,000 to normalize to raw nominal PHP.
    - 2009-2025: empirically stored in raw nominal PHP despite 'In Php Million' label -> multiplier 1.0.
    """
    num = pd.to_numeric(raw_value, errors="coerce")
    if pd.isna(num):
        return None, "missing"
    val = float(num)
    if fiscal_year <= 2008:
        return round(val * 1_000_000.0, 2), "era_1992_2008_php_millions_to_php"
    return round(val, 2), "era_2009_2025_already_raw_php"


def round_opt(val: Any, digits: int = 2) -> float | None:
    if val is None or pd.isna(val):
        return None
    f = float(val)
    if not np.isfinite(f):
        return None
    return round(f, digits)


def summarize_peer_series(s: pd.Series, min_peers: int = 10) -> dict[str, Any]:
    v = s.dropna()
    n = int(len(v))
    if n == 0:
        return {
            "n": 0,
            "sufficient_sample": False,
            "median": None,
            "p25": None,
            "p75": None,
            "iqr": None,
            "mean": None,
            "note": "No valid observations in this group.",
        }
    if n < min_peers:
        return {
            "n": n,
            "sufficient_sample": False,
            "median": None,
            "p25": None,
            "p75": None,
            "iqr": None,
            "mean": None,
            "note": f"Insufficient peer sample (n={n} < {min_peers}) — compare at full cluster level.",
        }
    p25 = float(v.quantile(0.25))
    p75 = float(v.quantile(0.75))
    return {
        "n": n,
        "sufficient_sample": True,
        "median": round(float(v.median()), 2),
        "p25": round(p25, 2),
        "p75": round(p75, 2),
        "iqr": round(p75 - p25, 2),
        "mean": round(float(v.mean()), 2),
        "note": None,
    }


def build_sef_tidy(sef_raw: pd.DataFrame) -> tuple[pd.DataFrame, list[str], dict[str, Any]]:
    required = {"fiscal_year", "source_sheet", "Region", "Province", "LGU Name", "LGU Type", "Income | RPT Collections (SEF)"}
    missing = required - set(sef_raw.columns)
    if missing:
        raise ValueError(f"SEF dataset missing required columns: {sorted(missing)}")

    inc = sef_raw[sef_raw["source_sheet"] == "Income"].copy()
    exp = sef_raw[sef_raw["source_sheet"] == "Expenditures"].copy()

    tot_cols = [c for c in exp.columns if c.endswith("| Total Expenditures")]
    if len(tot_cols) != 1:
        raise ValueError(f"Expected exactly 1 Total Expenditures column, found {tot_cols}")
    tot_col = tot_cols[0]
    comp_cols = [c for c in exp.columns if c.startswith("Expenditures | Expenditures") and c != tot_col]

    # Guard 1: Verify Total Expenditures equals sum of 12 components (prevents 2x double-counting)
    comp_sum = exp[comp_cols].sum(axis=1, skipna=True)
    max_abs_diff = float((exp[tot_col] - comp_sum).abs().max())
    if max_abs_diff > 1e-3:
        raise ValueError(f"SEF Total Expenditures mismatch vs component sum: max_abs_diff={max_abs_diff}")

    for d in (inc, exp):
        d["region_std"] = d["Region"].map(norm_region)
        d["province_norm"] = d["Province"].map(norm_name)
        d["lgu_norm"] = d["LGU Name"].map(norm_name)
        d["lgutype_std"] = d["LGU Type"].map(norm_lgutype)
        d["lgu_key_typed"] = d["province_norm"] + "::" + d["lgu_norm"] + "::" + d["lgutype_std"]

    if int(inc.duplicated(subset=["fiscal_year", "lgu_key_typed"]).sum()) != 0:
        raise ValueError("Duplicate (fiscal_year, lgu_key_typed) detected in SEF Income sheet")
    if int(exp.duplicated(subset=["fiscal_year", "lgu_key_typed"]).sum()) != 0:
        raise ValueError("Duplicate (fiscal_year, lgu_key_typed) detected in SEF Expenditures sheet")

    inc_sub = inc[
        [
            "fiscal_year", "Region", "region_std", "Province", "province_norm",
            "LGU Name", "lgu_norm", "LGU Type", "lgutype_std", "lgu_key_typed",
            "Income | RPT Collections (SEF)",
        ]
    ].rename(columns={"Income | RPT Collections (SEF)": "rpt_sef"})

    leaf_names: list[str] = []
    exp_rename = {tot_col: "total_sef_exp"}
    for c in comp_cols:
        leaf = c.split(" | ")[-1]
        exp_rename[c] = leaf
        leaf_names.append(leaf)

    exp_sub = exp[["fiscal_year", "lgu_key_typed", tot_col] + comp_cols].rename(columns=exp_rename)
    tidy = inc_sub.merge(exp_sub, on=["fiscal_year", "lgu_key_typed"], how="inner")

    if len(tidy) != len(inc) or len(tidy) != len(exp):
        raise ValueError(f"SEF Income/Expenditures 1:1 merge mismatch: inc={len(inc)} exp={len(exp)} tidy={len(tidy)}")

    # Compute locked indicators
    tidy["net_unspent_proxy_php"] = tidy["rpt_sef"] - tidy["total_sef_exp"]
    tidy["direct_school_exp_php"] = (
        tidy["Elementary School"].fillna(0.0)
        + tidy["Secondary School"].fillna(0.0)
        + tidy["Education Subsidiary Services"].fillna(0.0)
    )
    tidy["gen_admin_exp_php"] = tidy["General Administration"].fillna(0.0)
    tidy["has_neg_component"] = (
        (tidy["General Administration"] < 0)
        | (tidy["Elementary School"] < 0)
        | (tidy["Secondary School"] < 0)
        | (tidy["Education Subsidiary Services"] < 0)
        | (tidy["total_sef_exp"] < 0)
    )

    tidy["cash_execution_ratio_pct"] = np.where(
        (tidy["rpt_sef"].notna()) & (tidy["rpt_sef"] > 0) & (~tidy["has_neg_component"]),
        tidy["total_sef_exp"] / tidy["rpt_sef"] * 100.0,
        np.nan,
    )
    tidy["direct_school_share_pct"] = np.where(
        (tidy["total_sef_exp"].notna()) & (tidy["total_sef_exp"] > 0) & (~tidy["has_neg_component"]),
        tidy["direct_school_exp_php"] / tidy["total_sef_exp"] * 100.0,
        np.nan,
    )
    tidy["gen_admin_share_pct"] = np.where(
        (tidy["total_sef_exp"].notna()) & (tidy["total_sef_exp"] > 0) & (~tidy["has_neg_component"]),
        tidy["gen_admin_exp_php"] / tidy["total_sef_exp"] * 100.0,
        np.nan,
    )

    guard_meta = {
        "sef_raw_rows": int(len(sef_raw)),
        "sef_tidy_rows": int(len(tidy)),
        "total_vs_12comp_max_abs_diff_php": round(max_abs_diff, 6),
        "component_columns_count": len(leaf_names),
        "component_columns": leaf_names,
    }
    return tidy, leaf_names, guard_meta


def prepare_sre_fy2023(sre_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    # Verified Guard: exclude strictly the 1995 Sultan Kudarat PROVINCIAL TOTAL aggregate row
    lgu_str = sre_raw["LGU NAME"].astype(str)
    is_total = lgu_str.str.contains(r"\bTOTAL\b", case=False, na=False)
    excluded_total_rows = int(is_total.sum())

    sre_clean = sre_raw[~is_total].copy()
    sre_23 = sre_clean[sre_clean["fiscal_year"] == 2023].copy()

    sre_23["province_norm"] = sre_23["PROVINCE"].map(norm_name)
    sre_23["lgu_norm"] = sre_23["LGU NAME"].map(norm_name)
    sre_23["lgutype_std"] = sre_23["LGU TYPE"].map(norm_lgutype)
    sre_23["lgu_key_typed"] = sre_23["province_norm"] + "::" + sre_23["lgu_norm"] + "::" + sre_23["lgutype_std"]

    col_tcoi = "CURRENT OPERATING INCOME | TOTAL CURRENT OPERATING INCOME | TOTAL EXTERNAL SOURCES | Total Non-Tax Revenue | Total"
    col_sef_rpt = "CURRENT OPERATING INCOME | LOCAL SOURCES | TAX REVENUE | Real Property Tax | Special Education Fund"

    tcoi_norm = [normalize_sre_amount(v, 2023) for v in sre_23[col_tcoi]]
    sef_norm = [normalize_sre_amount(v, 2023) for v in sre_23[col_sef_rpt]]

    sre_23["sre_tcoi_raw_str"] = sre_23[col_tcoi].astype(str)
    sre_23["sre_source_units_declared"] = sre_23["source_units"].astype(str)
    sre_23["sre_tcoi_php"] = [x[0] for x in tcoi_norm]
    sre_23["sre_tcoi_norm_rule"] = [x[1] for x in tcoi_norm]
    sre_23["sre_sef_rpt_php"] = [x[0] for x in sef_norm]

    meta = {
        "sre_raw_rows": int(len(sre_raw)),
        "sre_excluded_total_rows": excluded_total_rows,
        "sre_fy2023_rows": int(len(sre_23)),
        "sre_fy2023_norm_rule": "era_2009_2025_already_raw_php",
    }
    return (
        sre_23[
            [
                "lgu_key_typed",
                "sre_tcoi_php",
                "sre_sef_rpt_php",
                "sre_source_units_declared",
                "sre_tcoi_norm_rule",
            ]
        ].drop_duplicates(subset=["lgu_key_typed"]),
        meta,
    )


def prepare_poverty_2023(pov_typ_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    typ23 = pov_typ_raw[
        (pov_typ_raw["fiscal_year"] == 2023) & (pov_typ_raw["poverty_cluster_group"].notna())
    ].copy()

    # Verified Phase 2/4 source fix: Maguindanao del Norte & Maguindanao del Sur were tagged HUC in Parquet
    mag_mask = typ23["geo_name"].isin(["Maguindanao del Norte", "Maguindanao del Sur"]) & (typ23["geo_level"] == "HUC")
    mag_fixed = int(mag_mask.sum())
    typ23.loc[mag_mask, "geo_level"] = "Province"

    typ23["prov_norm"] = typ23["geo_name"].map(norm_name)
    typ23["cluster_int"] = typ23["poverty_cluster_group"].astype(int)

    # Active cluster counts for official 1-6 taxonomy
    cluster_unit_counts = {i: 0 for i in range(1, 7)}
    for k, v in typ23["cluster_int"].value_counts().items():
        cluster_unit_counts[int(k)] = int(v)

    meta = {
        "typ23_clustered_units": int(len(typ23)),
        "maguindanao_huc_to_province_fixed": mag_fixed,
        "cluster_unit_counts_2023": cluster_unit_counts,
        "verified_province_aliases": VERIFIED_PROVINCE_ALIASES,
    }
    return typ23, meta


def write_deterministic_json(path: Path, payload: Any) -> str:
    serialized = json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    data = serialized.encode("utf-8")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return sha256_bytes(data)


def run_pipeline(
    icare_repo_path: Path | None = None,
    processed_dir: Path | None = None,
) -> dict[str, Any]:
    settings = get_settings(
        processed_dir_override=processed_dir,
        icare_repo_override=icare_repo_path,
    )
    if settings.icare_repo_path is None or not settings.icare_repo_path.exists():
        raise FileNotFoundError(
            "ICARE_REPO_PATH is not configured or does not exist. "
            "Set ICARE_REPO_PATH in your environment or .env file pointing to your read-only "
            "ICARE-2026-Policy-Hackathon repository."
        )

    icare_root = settings.icare_repo_path
    source_checksums: dict[str, str] = {}
    for key, rel in SOURCE_REL_PATHS.items():
        fp = icare_root / rel
        if not fp.exists():
            raise FileNotFoundError(f"Required ICARE source file not found: {rel}")
        source_checksums[key] = sha256_file(fp)

    sef_raw = pd.read_parquet(icare_root / SOURCE_REL_PATHS["lgu_sef_2009_2025"])
    sre_raw = pd.read_parquet(icare_root / SOURCE_REL_PATHS["lgu_finance_1992_2025"])
    pov_typ_raw = pd.read_parquet(icare_root / SOURCE_REL_PATHS["prov_poverty_typology_urban_rural_2018_2023"])
    reg_ed_raw = pd.read_parquet(icare_root / SOURCE_REL_PATHS["region_basic_ed_2004_2023"])
    reg_ll_raw = pd.read_parquet(icare_root / SOURCE_REL_PATHS["region_learning_literacy_2013_2024"])

    sef_tidy, comp_cols, sef_meta = build_sef_tidy(sef_raw)
    sre_23, sre_meta = prepare_sre_fy2023(sre_raw)
    typ_23, pov_meta = prepare_poverty_2023(pov_typ_raw)

    # FY2023 LGU Analytical Spine
    s23 = sef_tidy[sef_tidy["fiscal_year"] == 2023].copy()
    s23 = s23.merge(sre_23, on="lgu_key_typed", how="left")

    # Apply strictly verified province aliases + keep NCR separate
    s23["prov_join_key"] = s23["province_norm"].map(apply_verified_province_alias)
    typ_lookup = typ_23[
        ["prov_norm", "geo_name", "cluster_int", "cluster_fam_pov_pct", "cv_2023_reliability_bracket"]
    ].drop_duplicates(subset=["prov_norm"])

    s23 = s23.merge(typ_lookup, left_on="prov_join_key", right_on="prov_norm", how="left")

    # Assign peer group label transparently
    def _peer_group_id(row: pd.Series) -> str:
        if row["region_std"] == "NCR":
            return "NCR_CONTEXTUAL_CLUSTER_6"
        if pd.notna(row["cluster_int"]):
            return f"CLUSTER_{int(row['cluster_int'])}"
        return "UNMATCHED"

    s23["peer_group_id"] = s23.apply(_peer_group_id, axis=1)

    # Build 2018-2025 per-LGU history lookup
    hist_by_lgu: dict[str, list[dict[str, Any]]] = {}
    sef_hist = sef_tidy[sef_tidy["fiscal_year"].between(2018, 2025)].sort_values(["lgu_key_typed", "fiscal_year"])
    for lgu_id, grp in sef_hist.groupby("lgu_key_typed", sort=True):
        hist_by_lgu[str(lgu_id)] = [
            {
                "fiscal_year": int(r["fiscal_year"]),
                "is_preliminary": int(r["fiscal_year"]) == 2025,
                "rpt_sef_php": round_opt(r["rpt_sef"], 2),
                "total_sef_exp_php": round_opt(r["total_sef_exp"], 2),
                "net_unspent_proxy_php": round_opt(r["net_unspent_proxy_php"], 2),
                "cash_execution_ratio_pct": round_opt(r["cash_execution_ratio_pct"], 2),
                "gen_admin_share_pct": round_opt(r["gen_admin_share_pct"], 2),
            }
            for _, r in grp.iterrows()
        ]

    # Peer group summaries (Official Clusters 1-6 + NCR Contextual)
    peer_groups: list[dict[str, Any]] = []
    for c_num in range(1, 7):
        gid = f"CLUSTER_{c_num}"
        sub = s23[s23["peer_group_id"] == gid]
        by_type = {}
        for lt in ["Province", "City", "Municipality"]:
            sub_t = sub[sub["lgutype_std"] == lt]
            by_type[lt] = summarize_peer_series(sub_t["cash_execution_ratio_pct"], min_peers=10)
        cv_dist = {
            str(k): int(v)
            for k, v in sub["cv_2023_reliability_bracket"].fillna("Not Reported").value_counts().sort_index().items()
        }
        peer_groups.append(
            {
                "group_id": gid,
                "cluster_number": c_num,
                "label": OFFICIAL_CLUSTER_LABELS[c_num],
                "is_ncr_contextual": False,
                "observed_provinces_2023": pov_meta["cluster_unit_counts_2023"][c_num],
                "status": "no_2023_provinces" if pov_meta["cluster_unit_counts_2023"][c_num] == 0 else "active",
                "lgu_count": int(len(sub)),
                "total_rpt_sef_php": round_opt(sub["rpt_sef"].sum(), 2) if len(sub) else 0.0,
                "total_sef_exp_php": round_opt(sub["total_sef_exp"].sum(), 2) if len(sub) else 0.0,
                "cash_execution_ratio_pct": summarize_peer_series(sub["cash_execution_ratio_pct"], min_peers=10),
                "by_lgu_type": by_type,
                "cv_2023_reliability_distribution": cv_dist,
            }
        )

    # Separate NCR Contextual group (17 LGUs)
    ncr_sub = s23[s23["peer_group_id"] == "NCR_CONTEXTUAL_CLUSTER_6"]
    ncr_by_type = {
        lt: summarize_peer_series(ncr_sub[ncr_sub["lgutype_std"] == lt]["cash_execution_ratio_pct"], min_peers=10)
        for lt in ["Province", "City", "Municipality"]
    }
    peer_groups.append(
        {
            "group_id": "NCR_CONTEXTUAL_CLUSTER_6",
            "cluster_number": 6,
            "label": "NCR District Context (All 4 NCR Districts in Cluster 6, <10% poverty)",
            "is_ncr_contextual": True,
            "observed_provinces_2023": 4,
            "status": "active_ncr_contextual",
            "lgu_count": int(len(ncr_sub)),
            "total_rpt_sef_php": round_opt(ncr_sub["rpt_sef"].sum(), 2),
            "total_sef_exp_php": round_opt(ncr_sub["total_sef_exp"].sum(), 2),
            "cash_execution_ratio_pct": summarize_peer_series(ncr_sub["cash_execution_ratio_pct"], min_peers=10),
            "by_lgu_type": ncr_by_type,
            "cv_2023_reliability_distribution": {"NCR District Context (Cluster 6)": int(len(ncr_sub))},
        }
    )

    peer_median_map = {
        g["group_id"]: {
            "label": g["label"],
            "median": g["cash_execution_ratio_pct"]["median"],
            "p25": g["cash_execution_ratio_pct"]["p25"],
            "p75": g["cash_execution_ratio_pct"]["p75"],
            "iqr": g["cash_execution_ratio_pct"]["iqr"],
            "n": g["cash_execution_ratio_pct"]["n"],
        }
        for g in peer_groups
    }

    # Build LGU FY2023 profiles (deterministically sorted by lgu_key_typed)
    lgu_records: list[dict[str, Any]] = []
    for _, r in s23.sort_values("lgu_key_typed").iterrows():
        lgu_id = str(r["lgu_key_typed"])
        rpt = round_opt(r["rpt_sef"], 2)
        exp = round_opt(r["total_sef_exp"], 2)
        exec_ratio = round_opt(r["cash_execution_ratio_pct"], 2)
        direct_share = round_opt(r["direct_school_share_pct"], 2)
        ga_share = round_opt(r["gen_admin_share_pct"], 2)
        has_neg = bool(r["has_neg_component"])
        zero_exec = bool((rpt is not None and rpt > 0) and (exp is not None and exp == 0))
        ga_conc_flag = bool(ga_share is not None and ga_share >= 95.0)
        insufficient_data = bool(has_neg or (rpt is None) or (rpt <= 0))

        # Neutral diagnostic tags (never punitive)
        if insufficient_data:
            primary_status = "Insufficient or anomalous data — Data validation required"
        elif zero_exec:
            primary_status = "Zero reported expenditure — Verify LIFT submission and LSB status"
        elif exec_ratio is not None and exec_ratio < 50.0:
            primary_status = "Below default reference threshold (<50%) — Contextual review recommended"
        elif ga_conc_flag:
            primary_status = "Reporting disaggregation review recommended (General Admin >= 95%)"
        else:
            primary_status = "Within selected reference range"

        components = {c: round_opt(r[c], 2) for c in comp_cols}
        pg_id = str(r["peer_group_id"])
        pg_stats = peer_median_map.get(pg_id, {})

        lgu_records.append(
            {
                "lgu_id": lgu_id,
                "fiscal_year": 2023,
                "region": str(r["region_std"]),
                "region_raw": str(r["Region"]),
                "province": str(r["Province"]),
                "lgu_name": str(r["LGU Name"]),
                "lgu_type": str(r["lgutype_std"]),
                "reported_sef_collections_php": rpt,
                "reported_sef_expenditures_php": exp,
                "net_unspent_sef_proxy_php": round_opt(r["net_unspent_proxy_php"], 2),
                "current_year_cash_execution_ratio_pct": exec_ratio,
                "exceeds_100pct_carryover_note": bool(exec_ratio is not None and exec_ratio > 100.0),
                "direct_school_spending_php": round_opt(r["direct_school_exp_php"], 2),
                "direct_school_spending_share_pct": direct_share,
                "general_administration_php": round_opt(r["gen_admin_exp_php"], 2),
                "general_administration_share_pct": ga_share,
                "general_administration_concentration_flag": ga_conc_flag,
                "zero_execution_flag": zero_exec,
                "has_negative_component_flag": has_neg,
                "insufficient_data_flag": insufficient_data,
                "diagnostic_status": primary_status,
                "sre_total_current_operating_income_php": round_opt(r["sre_tcoi_php"], 2),
                "sre_unit_normalization_rule": str(r["sre_tcoi_norm_rule"]) if pd.notna(r["sre_tcoi_norm_rule"]) else None,
                "poverty_peer_context": {
                    "peer_group_id": pg_id,
                    "cluster_number": 6 if pg_id == "NCR_CONTEXTUAL_CLUSTER_6" else (int(r["cluster_int"]) if pd.notna(r["cluster_int"]) else None),
                    "cluster_label": pg_stats.get("label"),
                    "is_ncr_contextual": pg_id == "NCR_CONTEXTUAL_CLUSTER_6",
                    "provincial_fam_pov_pct_2023": round_opt(r["cluster_fam_pov_pct"], 2),
                    "cv_2023_reliability_bracket": str(r["cv_2023_reliability_bracket"]) if pd.notna(r["cv_2023_reliability_bracket"]) else ("NCR District Context" if pg_id == "NCR_CONTEXTUAL_CLUSTER_6" else None),
                    "peer_median_execution_pct": pg_stats.get("median"),
                    "peer_iqr_execution_pp": pg_stats.get("iqr"),
                    "peer_count": pg_stats.get("n"),
                    "warning": PROVINCIAL_CONTEXT_WARNING,
                },
                "expenditure_components_php": components,
                "history_2018_2025": hist_by_lgu.get(lgu_id, []),
            }
        )

    # Yearly national summary (2018-2025)
    yearly_series: list[dict[str, Any]] = []
    for yr in range(2018, 2026):
        sub = sef_tidy[sef_tidy["fiscal_year"] == yr]
        coll = float(sub["rpt_sef"].sum())
        spent = float(sub["total_sef_exp"].sum())
        gross_pos = float(sub.loc[sub["net_unspent_proxy_php"] > 0, "net_unspent_proxy_php"].sum())
        yearly_series.append(
            {
                "fiscal_year": yr,
                "is_preliminary": yr == 2025,
                "reporting_lgus": int(len(sub)),
                "reported_sef_collections_php": round(coll, 2),
                "reported_sef_expenditures_php": round(spent, 2),
                "net_unspent_sef_proxy_php": round(coll - spent, 2),
                "gross_positive_unspent_proxy_php": round(gross_pos, 2),
                "aggregate_cash_execution_ratio_pct": round(spent / coll * 100.0, 2) if coll > 0 else None,
                "median_lgu_cash_execution_ratio_pct": round_opt(sub["cash_execution_ratio_pct"].median(), 2),
            }
        )

    # FY2023 Overview Payload (World Bank kept strictly separate)
    fy23_coll = float(s23["rpt_sef"].sum())
    fy23_exp = float(s23["total_sef_exp"].sum())
    fy23_gross_pos = float(s23.loc[s23["net_unspent_proxy_php"] > 0, "net_unspent_proxy_php"].sum())
    fy23_ga_total = float(s23["gen_admin_exp_php"].sum())
    fy23_direct_total = float(s23["direct_school_exp_php"].sum())
    pos_exp_23 = s23[s23["total_sef_exp"] > 0]
    ga_ge95_count = int((pos_exp_23["gen_admin_exp_php"] / pos_exp_23["total_sef_exp"] * 100.0 >= 95.0).sum())

    overview_payload = {
        "provenance": {
            "source_datasets": ["lgu_sef_2009_2025.parquet", "lgu_finance_1992_2025.parquet"],
            "source_authority": "BLGF LIFT via ICARE 2026 Open Data Repository",
            "reference_period": "FY2023 primary benchmark (2018-2025 historical series; FY2025 preliminary)",
            "geographic_grain": "National sum of reporting LGUs (with LGU median reported separately)",
            "units": "Nominal PHP (not inflation-adjusted)",
        },
        "fy2023_summary": {
            "fiscal_year": 2023,
            "reporting_lgus": int(len(s23)),
            "valid_execution_ratio_lgus": int(s23["cash_execution_ratio_pct"].notna().sum()),
            "reported_sef_collections_php": round(fy23_coll, 2),
            "reported_sef_expenditures_php": round(fy23_exp, 2),
            "aggregate_cash_execution_ratio_pct": round(fy23_exp / fy23_coll * 100.0, 2),
            "median_lgu_cash_execution_ratio_pct": round_opt(s23["cash_execution_ratio_pct"].median(), 2),
            "net_unspent_sef_proxy_php": round(fy23_coll - fy23_exp, 2),
            "gross_positive_unspent_proxy_php": round(fy23_gross_pos, 2),
            "lgus_below_50pct_execution": int((s23["cash_execution_ratio_pct"] < 50.0).sum()),
            "lgus_below_70pct_execution": int((s23["cash_execution_ratio_pct"] < 70.0).sum()),
            "lgus_above_100pct_execution": int((s23["cash_execution_ratio_pct"] > 100.0).sum()),
            "lgus_zero_execution_with_collections": int(((s23["rpt_sef"] > 0) & (s23["total_sef_exp"] == 0)).sum()),
            "lgus_zero_collections": int((s23["rpt_sef"] == 0).sum()),
            "lgus_negative_component_excluded": int(s23["has_neg_component"].sum()),
            "general_administration_total_php": round(fy23_ga_total, 2),
            "general_administration_share_of_total_exp_pct": round(fy23_ga_total / fy23_exp * 100.0, 2),
            "lgus_general_admin_ge_95pct": ga_ge95_count,
            "positive_expenditure_lgus": int(len(pos_exp_23)),
            "direct_school_spending_total_php": round(fy23_direct_total, 2),
            "direct_school_share_of_total_exp_pct": round(fy23_direct_total / fy23_exp * 100.0, 2),
        },
        "yearly_series_2018_2025": yearly_series,
        "warnings": {
            "net_unspent_proxy": NET_UNSPENT_WARNING,
            "carryover": CARRYOVER_WARNING,
            "general_administration_concentration": GA_CONCENTRATION_WARNING,
        },
        "world_bank_national_context": WORLD_BANK_NATIONAL_CONTEXT,
    }

    # Regional Context Payload (Strictly 17 standard regions — never merged into LGU rows)
    reg_sef23 = (
        s23.groupby("region_std", as_index=False)
        .agg(
            reporting_lgus=("lgu_key_typed", "count"),
            reported_sef_collections_php=("rpt_sef", "sum"),
            reported_sef_expenditures_php=("total_sef_exp", "sum"),
            median_lgu_cash_execution_ratio_pct=("cash_execution_ratio_pct", "median"),
            lgus_below_50pct=("cash_execution_ratio_pct", lambda x: int((x < 50.0).sum())),
        )
    )
    reg_sef23["net_unspent_sef_proxy_php"] = reg_sef23["reported_sef_collections_php"] - reg_sef23["reported_sef_expenditures_php"]
    reg_sef23["aggregate_cash_execution_ratio_pct"] = (
        reg_sef23["reported_sef_expenditures_php"] / reg_sef23["reported_sef_collections_php"] * 100.0
    )

    ed22 = reg_ed_raw[(reg_ed_raw["is_national_total"] == 0) & (reg_ed_raw["region"].isin(STANDARD_17_REGIONS)) & (reg_ed_raw["fiscal_year"] == 2022)][
        ["region", "ner_elem_total", "ner_jhs_total", "ner_shs_total", "csr_elem_total", "csr_jhs_total", "teachers_public_elem"]
    ].copy()
    ed23 = reg_ed_raw[(reg_ed_raw["is_national_total"] == 0) & (reg_ed_raw["region"].isin(STANDARD_17_REGIONS)) & (reg_ed_raw["fiscal_year"] == 2023)][
        ["region", "schools_elem_public", "schools_jhs_public", "schools_shs_public"]
    ].copy()
    ll21 = reg_ll_raw[(reg_ll_raw["is_national_total"] == 0) & (reg_ll_raw["region"].isin(STANDARD_17_REGIONS)) & (reg_ll_raw["fiscal_year"] == 2021)][
        ["region", "nat_g6_overall", "nat_g6_math", "nat_g6_english"]
    ].copy()
    ll22 = reg_ll_raw[(reg_ll_raw["is_national_total"] == 0) & (reg_ll_raw["region"].isin(STANDARD_17_REGIONS)) & (reg_ll_raw["fiscal_year"] == 2022)][
        ["region", "nat_g10_overall", "nat_g12_overall"]
    ].copy()
    ll24 = reg_ll_raw[(reg_ll_raw["is_national_total"] == 0) & (reg_ll_raw["region"].isin(STANDARD_17_REGIONS)) & (reg_ll_raw["fiscal_year"] == 2024)][
        ["region", "basic_lit_pct_total", "func_lit_pct_total", "func_lit_pct_male", "func_lit_pct_female"]
    ].copy()

    reg_merged = (
        reg_sef23.merge(ed22, left_on="region_std", right_on="region", how="left")
        .merge(ed23, on="region", how="left")
        .merge(ll21, on="region", how="left")
        .merge(ll22, on="region", how="left")
        .merge(ll24, on="region", how="left")
        .sort_values("region_std")
    )

    regional_records = [
        {
            "region": str(r["region_std"]),
            "geographic_grain": "Administrative Region",
            "sef_fy2023": {
                "fiscal_year": 2023,
                "reporting_lgus": int(r["reporting_lgus"]),
                "reported_sef_collections_php": round_opt(r["reported_sef_collections_php"], 2),
                "reported_sef_expenditures_php": round_opt(r["reported_sef_expenditures_php"], 2),
                "net_unspent_sef_proxy_php": round_opt(r["net_unspent_sef_proxy_php"], 2),
                "aggregate_cash_execution_ratio_pct": round_opt(r["aggregate_cash_execution_ratio_pct"], 2),
                "median_lgu_cash_execution_ratio_pct": round_opt(r["median_lgu_cash_execution_ratio_pct"], 2),
                "lgus_below_50pct": int(r["lgus_below_50pct"]),
            },
            "basic_education": {
                "enrolment_reference_period": "SY 2022-2023",
                "schools_reference_period": "SY 2023-2024",
                "ner_elem_total_pct": round_opt(r["ner_elem_total"], 2),
                "ner_jhs_total_pct": round_opt(r["ner_jhs_total"], 2),
                "ner_shs_total_pct": round_opt(r["ner_shs_total"], 2),
                "csr_elem_total_pct": round_opt(r["csr_elem_total"], 2),
                "csr_jhs_total_pct": round_opt(r["csr_jhs_total"], 2),
                "schools_elem_public_sy2023_24": int(r["schools_elem_public"]) if pd.notna(r["schools_elem_public"]) else None,
                "teachers_public_elem_sy2022_23": int(r["teachers_public_elem"]) if pd.notna(r["teachers_public_elem"]) else None,
            },
            "learning_and_literacy": {
                "nat_g6_reference_period": "SY 2021-2022",
                "nat_g10_g12_reference_period": "SY 2022-2023",
                "flemms_reference_period": "2024 (Cross-Sectional Only)",
                "nat_g6_overall_mps": round_opt(r["nat_g6_overall"], 2),
                "nat_g6_math_mps": round_opt(r["nat_g6_math"], 2),
                "nat_g6_english_mps": round_opt(r["nat_g6_english"], 2),
                "nat_g10_overall_mps": round_opt(r["nat_g10_overall"], 2),
                "nat_g12_overall_mps": round_opt(r["nat_g12_overall"], 2),
                "basic_lit_2024_pct": round_opt(r["basic_lit_pct_total"], 2),
                "func_lit_2024_pct": round_opt(r["func_lit_pct_total"], 2),
                "func_lit_2024_male_pct": round_opt(r["func_lit_pct_male"], 2),
                "func_lit_2024_female_pct": round_opt(r["func_lit_pct_female"], 2),
            },
        }
        for _, r in reg_merged.iterrows()
    ]

    regional_payload = {
        "provenance": {
            "source_datasets": [
                "lgu_sef_2009_2025.parquet",
                "region_basic_ed_2004_2023.parquet",
                "region_learning_literacy_2013_2024.parquet",
            ],
            "source_authority": "BLGF LIFT & PSA Philippine Statistical Yearbook Ch. 10 (DepEd / FLEMMS) via ICARE 2026",
            "reference_period": "FY2023 SEF | SY 2022-23 / 2023-24 Basic Ed | SY 2021-22 & 2022-23 NAT | 2024 FLEMMS",
            "geographic_grain": "Administrative Region (17 standard regions; PHL national total and NIR excluded from balanced 17-region comparison)",
        },
        "warnings": {
            "regional_grain": REGIONAL_GRAIN_WARNING,
            "flemms_2024_break": FLEMMS_2024_WARNING,
            "nir_treatment": "NIR is excluded from the balanced 17-region comparison because it only appears in 2016 textbooks and 2024 FLEMMS.",
        },
        "region_count": len(regional_records),
        "regions": regional_records,
    }

    poverty_peers_payload = {
        "provenance": {
            "source_datasets": [
                "lgu_sef_2009_2025.parquet",
                "prov_poverty_typology_urban_rural_2018_2023.parquet",
            ],
            "source_authority": "BLGF LIFT & PSA Full Year Official Poverty Statistics (Tables 9 & 15, 2023) via ICARE 2026",
            "reference_period": "FY2023 SEF grouped by 2023 PSA Provincial Poverty Clusters",
            "geographic_grain": "LGU financial metrics grouped by Provincial Poverty Context (NCR separated)",
        },
        "warnings": {
            "provincial_context": PROVINCIAL_CONTEXT_WARNING,
            "empty_clusters": "PSA Table 15 Clusters 1 and 2 have zero observed provinces in 2023 and are preserved as empty (no fabricated peers).",
            "minimum_peer_rule": "Peer medians and IQRs are displayed only when n >= 10 valid LGUs.",
            "huc_note": "Outside NCR, PSA provincial poverty excludes Highly Urbanized Cities; inherited provincial clusters are contextual only.",
        },
        "peer_groups": peer_groups,
    }

    diagnostic_metadata_payload = {
        "methodology_version": "phase3-locked-1.0",
        "primary_architecture": "Non-Aggregated Three-Pillar Diagnostic Profile",
        "pillars": [
            {
                "id": "pillar_1_cash_execution",
                "name": "Current-Year Cash Execution & Zero-Execution Flag",
                "default_low_execution_threshold_pct": 50.0,
                "status": "Exploratory policy parameter — not a legal standard",
            },
            {
                "id": "pillar_2_reporting_disaggregation",
                "name": "Reporting Disaggregation Status (General Administration Concentration Flag)",
                "default_ga_concentration_threshold_pct": 95.0,
                "status": "Exploratory reporting-granularity flag — not proven overhead",
            },
            {
                "id": "pillar_3_fiscal_and_regional_context",
                "name": "Fiscal Scale (SRE TCOI) & Regional Education-Need Context",
                "status": "Contextual — regional learning data never assigned to LGUs",
            },
        ],
        "exploratory_sef_score": {
            "default_enabled": False,
            "opt_in_only": True,
            "default_weights": {"utilization": 0.40, "direct_school": 0.35, "admin_efficiency": 0.25},
            "admin_breakpoints_pct": {"full_score_le": 10.0, "zero_score_ge": 30.0},
            "warning": (
                "Exploratory diagnostic simulation only — gated by General Administration Concentration Flag (>=95%). "
                "Not a legal standard, not a punitive pass/fail grade, and not a measure of corruption."
            ),
        },
        "human_review_policy": (
            "All diagnostic flags route exclusively to human review by Local School Boards, DILG, DepEd, and BLGF. "
            "No automated punitive or enforcement decisions are generated."
        ),
    }

    out_dir = settings.processed_dir
    artifact_hashes = {
        "sef_overview.json": write_deterministic_json(out_dir / "sef_overview.json", overview_payload),
        "sef_lgu_profiles.json": write_deterministic_json(
            out_dir / "sef_lgu_profiles.json",
            {
                "provenance": {
                    "source_datasets": [
                        "lgu_sef_2009_2025.parquet",
                        "lgu_finance_1992_2025.parquet",
                        "prov_poverty_typology_urban_rural_2018_2023.parquet",
                    ],
                    "reference_period": "FY2023 primary (with 2018-2025 SEF history)",
                    "geographic_grain": "LGU (Province, City, Municipality)",
                },
                "record_count": len(lgu_records),
                "records": lgu_records,
            },
        ),
        "sef_poverty_peers.json": write_deterministic_json(out_dir / "sef_poverty_peers.json", poverty_peers_payload),
        "sef_regional_context.json": write_deterministic_json(out_dir / "sef_regional_context.json", regional_payload),
        "sef_diagnostic_metadata.json": write_deterministic_json(
            out_dir / "sef_diagnostic_metadata.json", diagnostic_metadata_payload
        ),
    }

    provenance_payload = {
        "pipeline_version": "1.0.0-stage1",
        "methodology_lock": "docs/methodology/phase3/phase3_methodology_lock.md",
        "deferred_datasets": ["lgu_ari_2009_2025.parquet", "national_edu_finance_2000_2024.parquet"],
        "source_checksums_sha256": source_checksums,
        "analytical_artifact_hashes_sha256": artifact_hashes,
        "guards_verified": {
            "sef": sef_meta,
            "sre": sre_meta,
            "poverty": pov_meta,
        },
        "world_bank_disclosure_status": "PENDING_USER_DISCORD_DISCLOSURE",
    }
    prov_hash = write_deterministic_json(out_dir / "source_provenance.json", provenance_payload)
    artifact_hashes["source_provenance.json"] = prov_hash

    return {
        "artifact_hashes": artifact_hashes,
        "source_checksums": source_checksums,
        "lgu_count_fy2023": len(lgu_records),
        "region_count": len(regional_records),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Build deterministic SEF-Guard Stage 1 artifacts.")
    parser.add_argument("--icare-repo", type=Path, default=None, help="Override ICARE_REPO_PATH")
    parser.add_argument("--out-dir", type=Path, default=None, help="Override output processed directory")
    args = parser.parse_args()

    result = run_pipeline(icare_repo_path=args.icare_repo, processed_dir=args.out_dir)
    print(json.dumps(result, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
