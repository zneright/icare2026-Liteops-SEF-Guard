"""Print concise human-readable summary of Phase 1 ICARE inspection JSON."""
import json
from pathlib import Path

d = json.loads(Path("docs/data-audit/phase1_icare_inspection_raw.json").read_text(encoding="utf-8"))

for grp in ["core_datasets", "supplementary_icare_datasets"]:
    print(f"\n================ {grp.upper()} ================")
    for name, v in d[grp].items():
        yrs = v.get("fiscal_years", [])
        yr_str = f"{yrs[0]}..{yrs[-1]} ({len(yrs)} yrs)" if yrs else "N/A"
        print(
            f"\n[{name}] rows={v['row_count_duckdb']} cols={v['column_count']} "
            f"size={v['size_kb']}KB dupes={v['exact_duplicate_rows']} years={yr_str} "
            f"sha256={v['sha256'][:12]}..."
        )
        if "source_units_counts" in v:
            print("  source_units:", v["source_units_counts"])
        if "source_units_by_year" in v and len(v.get("source_units_counts", {})) > 1:
            print("  source_units_by_year:", v["source_units_by_year"])
        if "source_sheet_counts" in v:
            print("  source_sheet:", v["source_sheet_counts"])
        if "geo_level_counts" in v:
            print("  geo_level:", v["geo_level_counts"])
        if "is_national_total_counts" in v:
            print("  is_national_total:", v["is_national_total_counts"])
        if "sef_checks" in v:
            sc = v["sef_checks"]
            print("  sef_checks:", {k: val for k, val in sc.items() if k != "regions"})
            print("  sef_regions:", sc["regions"])
        if "sre_checks" in v:
            sr = v["sre_checks"]
            print("  sre_total_rows:", sr["total_or_grand_rows_count"], sr["total_or_grand_sample"][:5])
            print("  sre_lgu_types:", sr["lgu_types"])
            print("  sre_educ_related_cols_count:", len(sr["education_related_columns"]))
        if "typology_checks" in v:
            tc = v["typology_checks"]
            print("  typology_clusters:", tc["poverty_cluster_group_counts"])
            print("  typology_cv_brackets:", tc["cv_2023_reliability_bracket_counts"])
            print("  typology_huc_rows:", tc["huc_rows"])
        # Print column names & null rates for smaller tables or key cols
        if v["column_count"] <= 36:
            print("  columns:")
            for c in v["columns"]:
                rng = ""
                if "min" in c:
                    rng = f" min={c['min']} max={c['max']} zeros={c['zero_count']} neg={c['neg_count']}"
                print(f"    - {c['name']} ({c['arrow_type']}) nulls={c['null_count']} ({c['null_pct']}%) nunique={c['nunique']}{rng}")
