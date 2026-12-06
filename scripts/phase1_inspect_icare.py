"""Phase 1 read-only deep inspection of ICARE 2026 datasets for SEF-Guard.

Reads external ICARE datasets strictly in read-only mode via ICARE_REPO_PATH
(never modifying any source file) and outputs a structured JSON audit report.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
from pathlib import Path
from typing import Any

import duckdb
import pandas as pd
import pyarrow.parquet as pq


CORE_DATASETS = {
    "lgu_sef_2009_2025": "data/LGF/SEF/lgu_sef_2009_2025.parquet",
    "lgu_finance_1992_2025": "data/LGF/SRE/lgu_finance_1992_2025.parquet",
    "region_basic_ed_2004_2023": "data/PSA/Education/Region_Basic_Ed/region_basic_ed_2004_2023.parquet",
    "region_learning_literacy_2013_2024": "data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.parquet",
    "subnational_poverty_incidence_2018_2023": "data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.parquet",
    "prov_poverty_typology_urban_rural_2018_2023": "data/PSA/Poverty/Poverty_Typology_UrbanRural_Macro/prov_poverty_typology_urban_rural_2018_2023.parquet",
}

SUPPLEMENTARY_ICARE_DATASETS = {
    "lgu_ari_2009_2025": "data/LGF/ARI/lgu_ari_2009_2025.parquet",
    "national_edu_finance_2000_2024": "data/PSA/Education/National_Edu_Finance/national_edu_finance_2000_2024.parquet",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def safe_json(val: Any) -> Any:
    if pd.isna(val):
        return None
    if hasattr(val, "item"):
        return val.item()
    return str(val) if not isinstance(val, (int, float, str, bool, list, dict)) else val


def inspect_parquet(name: str, full_path: Path, rel_path: str) -> dict[str, Any]:
    if not full_path.exists():
        return {"name": name, "rel_path": rel_path, "exists": False}

    pf = pq.ParquetFile(full_path)
    meta = pf.metadata
    schema = pf.schema_arrow

    con = duckdb.connect(database=":memory:")
    p_str = str(full_path).replace("'", "''")
    row_count = con.execute(f"SELECT COUNT(*) FROM read_parquet('{p_str}')").fetchone()[0]
    con.close()

    df = pd.read_parquet(full_path)

    columns_info = []
    for col in df.columns:
        s = df[col]
        null_cnt = int(s.isna().sum())
        null_pct = round(null_cnt / len(df) * 100, 2) if len(df) else 0.0
        nunique = int(s.nunique(dropna=True))
        arrow_type = str(schema.field(col).type)
        col_entry: dict[str, Any] = {
            "name": col,
            "arrow_type": arrow_type,
            "pandas_dtype": str(s.dtype),
            "null_count": null_cnt,
            "null_pct": null_pct,
            "nunique": nunique,
        }
        if pd.api.types.is_numeric_dtype(s) and s.notna().any():
            col_entry["min"] = safe_json(s.min())
            col_entry["max"] = safe_json(s.max())
            col_entry["zero_count"] = int((s == 0).sum())
            col_entry["neg_count"] = int((s < 0).sum())
        elif s.notna().any():
            sample_vals = [safe_json(v) for v in s.dropna().unique()[:8]]
            col_entry["sample_unique"] = sample_vals
        columns_info.append(col_entry)

    exact_dupes = int(df.duplicated().sum())

    # Time & geographic summaries
    summary: dict[str, Any] = {
        "name": name,
        "rel_path": rel_path,
        "exists": True,
        "size_bytes": full_path.stat().st_size,
        "size_kb": round(full_path.stat().st_size / 1024, 2),
        "sha256": sha256_file(full_path),
        "row_count_duckdb": int(row_count),
        "row_count_pandas": int(len(df)),
        "row_groups": int(meta.num_row_groups),
        "column_count": int(len(df.columns)),
        "exact_duplicate_rows": exact_dupes,
        "columns": columns_info,
        "sample_rows": [
            {k: safe_json(v) for k, v in row.items()}
            for row in df.head(3).to_dict(orient="records")
        ],
    }

    if "fiscal_year" in df.columns:
        fy = df["fiscal_year"].dropna()
        summary["fiscal_years"] = sorted([int(x) for x in fy.unique()])
        summary["rows_per_year"] = {
            str(int(k)): int(v)
            for k, v in df["fiscal_year"].value_counts(dropna=False).sort_index().items()
            if pd.notna(k)
        }

    if "source_units" in df.columns:
        summary["source_units_counts"] = {
            str(k): int(v) for k, v in df["source_units"].value_counts(dropna=False).items()
        }
        if "fiscal_year" in df.columns:
            by_yr = (
                df.groupby("fiscal_year")["source_units"]
                .agg(lambda s: sorted([str(x) for x in s.dropna().unique()]))
                .to_dict()
            )
            summary["source_units_by_year"] = {str(int(k)): v for k, v in by_yr.items()}

    if "source_sheet" in df.columns:
        summary["source_sheet_counts"] = {
            str(k): int(v) for k, v in df["source_sheet"].value_counts(dropna=False).items()
        }

    if "geo_level" in df.columns:
        summary["geo_level_counts"] = {
            str(k): int(v) for k, v in df["geo_level"].value_counts(dropna=False).items()
        }

    if "is_national_total" in df.columns:
        summary["is_national_total_counts"] = {
            str(k): int(v) for k, v in df["is_national_total"].value_counts(dropna=False).items()
        }

    # Dataset-specific checks
    if name == "lgu_sef_2009_2025":
        inc = df[df["source_sheet"] == "Income"]
        exp = df[df["source_sheet"] == "Expenditures"]
        exp_cols = [c for c in df.columns if str(c).startswith("Expenditures |")]
        inc_cols = [c for c in df.columns if str(c).startswith("Income |")]
        # Check for TOTAL / aggregate rows
        lgu_col = "LGU Name" if "LGU Name" in df.columns else None
        total_rows = (
            int(df[lgu_col].astype(str).str.contains("TOTAL|GRAND", case=False, na=False).sum())
            if lgu_col
            else 0
        )
        summary["sef_checks"] = {
            "income_rows": int(len(inc)),
            "expenditure_rows": int(len(exp)),
            "income_columns": inc_cols,
            "expenditure_columns": exp_cols,
            "lgu_types": {
                str(k): int(v)
                for k, v in df["LGU Type"].value_counts(dropna=False).items()
            }
            if "LGU Type" in df.columns
            else {},
            "regions": sorted([str(x) for x in df["Region"].dropna().unique()])
            if "Region" in df.columns
            else [],
            "total_or_grand_lgu_rows": total_rows,
            "income_dup_on_geo_year": int(
                inc.duplicated(subset=["fiscal_year", "Region", "Province", "LGU Name", "LGU Type"]).sum()
            ),
            "exp_dup_on_geo_year": int(
                exp.duplicated(subset=["fiscal_year", "Region", "Province", "LGU Name", "LGU Type"]).sum()
            ),
        }

    if name == "lgu_finance_1992_2025":
        lgu_col = "LGU NAME" if "LGU NAME" in df.columns else None
        total_rows = (
            df[df[lgu_col].astype(str).str.contains("TOTAL|GRAND", case=False, na=False)][
                ["fiscal_year", "REGION", "PROVINCE", "LGU NAME"]
            ]
            .head(10)
            .to_dict(orient="records")
            if lgu_col
            else []
        )
        summary["sre_checks"] = {
            "total_or_grand_rows_count": int(
                df[lgu_col].astype(str).str.contains("TOTAL|GRAND", case=False, na=False).sum()
            )
            if lgu_col
            else 0,
            "total_or_grand_sample": [
                {k: safe_json(v) for k, v in r.items()} for r in total_rows
            ],
            "lgu_types": {
                str(k): int(v)
                for k, v in df["LGU TYPE"].value_counts(dropna=False).items()
            }
            if "LGU TYPE" in df.columns
            else {},
            "education_related_columns": [
                c for c in df.columns if any(k in c.lower() for k in ["educ", "sef", "school", "admin", "total"])
            ],
        }

    if name == "prov_poverty_typology_urban_rural_2018_2023":
        summary["typology_checks"] = {
            "poverty_cluster_group_counts": {
                str(k): int(v)
                for k, v in df["poverty_cluster_group"].value_counts(dropna=False).items()
            },
            "cv_2023_reliability_bracket_counts": {
                str(k): int(v)
                for k, v in df["cv_2023_reliability_bracket"].value_counts(dropna=False).items()
            },
            "huc_rows": [
                {k: safe_json(v) for k, v in r.items()}
                for r in df[df["geo_level"] == "HUC"][
                    ["fiscal_year", "region", "geo_name", "poverty_cluster_group", "cv_2023_reliability_bracket"]
                ].to_dict(orient="records")
            ],
        }

    return summary


def main() -> None:
    icare_root = Path(os.environ.get("ICARE_REPO_PATH", "")).expanduser()
    if not icare_root.exists():
        print(f"ERROR: ICARE_REPO_PATH does not exist: {icare_root}", file=sys.stderr)
        sys.exit(1)

    report: dict[str, Any] = {
        "core_datasets": {},
        "supplementary_icare_datasets": {},
    }

    for name, rel in CORE_DATASETS.items():
        print(f"Inspecting core dataset: {name} ...")
        report["core_datasets"][name] = inspect_parquet(name, icare_root / rel, rel)

    for name, rel in SUPPLEMENTARY_ICARE_DATASETS.items():
        print(f"Inspecting supplementary ICARE dataset: {name} ...")
        report["supplementary_icare_datasets"][name] = inspect_parquet(name, icare_root / rel, rel)

    out_path = Path("docs/data-audit/phase1_icare_inspection_raw.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved inspection JSON to {out_path}")


if __name__ == "__main__":
    main()
